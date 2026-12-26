import Foundation
import Darwin
import XiaobuCore

/// Local Unix Domain Socket server mirroring Windows Bridge.cs NamedPipeServerStream.
final class AgentServer {
    private let socketPath: String
    private var serverFD: Int32 = -1
    private var stopped = false
    private let stateLock = NSLock()
    private var workerThread: Thread?

    private var activeToken: String?
    private var pendingSemaphore: DispatchSemaphore?
    private var pendingReply: String?

    var keepAliveUntil: Date = Date().addingTimeInterval(25)
    let isAgentLaunch: Bool

    var onDispatchRequest: ((_ token: String, _ requestJSON: String) -> Void)?
    var onCommitState: ((_ payloadJSON: String) -> Bool)?
    var onPostToWeb: ((_ message: String) -> Void)?
    var onOpenMainWindow: (() -> Void)?

    init(isAgentLaunch: Bool, socketPath: String = XiaobuPaths.socketPath) {
        self.isAgentLaunch = isAgentLaunch
        self.socketPath = socketPath
    }

    var hasActiveRequest: Bool {
        stateLock.lock()
        defer { stateLock.unlock() }
        return activeToken != nil
    }

    func shouldHoldBackground() -> Bool {
        if hasActiveRequest { return true }
        if isAgentLaunch && Date() < keepAliveUntil { return true }
        return false
    }

    func start() {
        stateLock.lock()
        if workerThread != nil || stopped {
            stateLock.unlock()
            return
        }
        let thread = Thread { [weak self] in
            self?.serveLoop()
        }
        thread.name = "Xiaobu Clear local agent socket"
        workerThread = thread
        stateLock.unlock()
        thread.start()
    }

    func stop() {
        stateLock.lock()
        stopped = true
        let fd = serverFD
        serverFD = -1
        let sem = pendingSemaphore
        pendingReply = XiaobuWire.errorJSON(code: "closed", message: "小步正在退出")
        pendingSemaphore = nil
        activeToken = nil
        stateLock.unlock()

        sem?.signal()
        if fd >= 0 {
            Darwin.shutdown(fd, SHUT_RDWR)
            Darwin.close(fd)
        }
        Darwin.unlink(socketPath)
    }

    /// Handle `agentReady`, `agentOpen`, `commit:<token>:<json>`, `reply:<token>:<json>`.
    func handleBridgeMessage(_ msg: String) -> Bool {
        if msg == "agentReady" {
            start()
            return true
        }
        if msg == "agentOpen" {
            onOpenMainWindow?()
            return true
        }
        let isCommit = msg.hasPrefix("commit:")
        let isReply = msg.hasPrefix("reply:")
        guard isCommit || isReply else { return false }

        let parts = msg.split(separator: ":", maxSplits: 2, omittingEmptySubsequences: false)
        guard parts.count == 3 else { return true }
        let token = String(parts[1])
        let payload = String(parts[2])

        stateLock.lock()
        let matches = (activeToken == token && pendingSemaphore != nil)
        stateLock.unlock()

        if !matches {
            if isCommit {
                onPostToWeb?("committed:\(token):error")
            }
            return true
        }

        if isCommit {
            let ok = onCommitState?(payload) ?? false
            onPostToWeb?("committed:\(token):\(ok ? "ok" : "error")")
        } else {
            stateLock.lock()
            let sem = pendingSemaphore
            if activeToken == token {
                pendingReply = payload
                pendingSemaphore = nil
                activeToken = nil
                keepAliveUntil = Date().addingTimeInterval(10)
            }
            stateLock.unlock()
            sem?.signal()
        }
        return true
    }

    private func serveLoop() {
        Darwin.unlink(socketPath)
        let fd = Darwin.socket(AF_UNIX, SOCK_STREAM, 0)
        guard fd >= 0 else { return }
        XiaobuWire.disableSigPipe(fd: fd)

        guard var addr = try? XiaobuWire.makeUnixAddress(path: socketPath) else {
            Darwin.close(fd)
            return
        }
        let addrLen = socklen_t(MemoryLayout<sockaddr_un>.size)
        let bound = withUnsafePointer(to: &addr) { ptr in
            ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { sa in
                Darwin.bind(fd, sa, addrLen)
            }
        }
        guard bound == 0 else {
            Darwin.close(fd)
            return
        }
        // Restrict socket strictly to current user (equivalent to Windows PipeSecurity ACL)
        Darwin.chmod(socketPath, 0o600)

        guard Darwin.listen(fd, 8) == 0 else {
            Darwin.close(fd)
            Darwin.unlink(socketPath)
            return
        }

        stateLock.lock()
        serverFD = fd
        stateLock.unlock()

        while true {
            stateLock.lock()
            let isDone = stopped
            stateLock.unlock()
            if isDone { break }

            var clientAddr = sockaddr_un()
            var clientLen = socklen_t(MemoryLayout<sockaddr_un>.size)
            let clientFD = withUnsafeMutablePointer(to: &clientAddr) { ptr in
                ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { sa in
                    Darwin.accept(fd, sa, &clientLen)
                }
            }
            if clientFD < 0 {
                if errno == EINTR { continue }
                stateLock.lock()
                let isDoneNow = stopped
                stateLock.unlock()
                if isDoneNow { break }
                Thread.sleep(forTimeInterval: 0.08)
                continue
            }
            handleClient(clientFD)
        }
    }

    private func handleClient(_ clientFD: Int32) {
        defer { Darwin.close(clientFD) }
        XiaobuWire.disableSigPipe(fd: clientFD)
        let flags = fcntl(clientFD, F_GETFL, 0)
        _ = fcntl(clientFD, F_SETFL, flags | O_NONBLOCK)

        let request: String
        do {
            request = try XiaobuWire.readFrame(fd: clientFD, maxBytes: XiaobuWire.requestLimit, timeoutSeconds: 6.0)
        } catch {
            return
        }

        let token = UUID().uuidString.replacingOccurrences(of: "-", with: "").lowercased()
        let sem = DispatchSemaphore(value: 0)

        stateLock.lock()
        if activeToken != nil {
            stateLock.unlock()
            let busy = XiaobuWire.errorJSON(code: "busy", message: "小步正在处理上一条命令")
            try? XiaobuWire.writeFrame(fd: clientFD, text: busy)
            return
        }
        activeToken = token
        pendingSemaphore = sem
        pendingReply = nil
        keepAliveUntil = Date().addingTimeInterval(16)
        stateLock.unlock()

        DispatchQueue.main.async { [weak self] in
            self?.onDispatchRequest?(token, request)
        }

        let waited = sem.wait(timeout: .now() + 16.0)
        let reply: String
        stateLock.lock()
        if waited == .success, let resolved = pendingReply {
            reply = resolved
        } else {
            if activeToken == token {
                activeToken = nil
                pendingSemaphore = nil
            }
            reply = XiaobuWire.errorJSON(code: "timeout", message: "暂未获得确认，请先查询已保存的任务")
        }
        stateLock.unlock()

        try? XiaobuWire.writeFrame(fd: clientFD, text: reply)
    }
}
