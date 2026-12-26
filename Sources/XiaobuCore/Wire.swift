import Foundation
import Darwin

public enum WireError: Error, LocalizedError {
    case messageTooLarge
    case invalidLength
    case timeout
    case eof
    case socketFailed(Int32, String)

    public var errorDescription: String? {
        switch self {
        case .messageTooLarge: return "消息长度超出限制"
        case .invalidLength: return "消息格式无效"
        case .timeout: return "通信超时"
        case .eof: return "连接已关闭"
        case .socketFailed(let code, let op): return "\(op) 失败 (errno=\(code))"
        }
    }
}

/// Binary length-prefixed UTF-8 JSON framing over Unix Domain Socket (1:1 protocol parity with Windows Wire.cs).
public enum XiaobuWire {
    public static let requestLimit = 1024 * 1024          // 1 MiB
    public static let responseLimit = 32 * 1024 * 1024    // 32 MiB

    public static func errorJSON(code: String, message: String) -> String {
        let obj: [String: Any] = ["ok": false, "code": code, "error": message]
        guard let data = try? JSONSerialization.data(withJSONObject: obj, options: []),
              let str = String(data: data, encoding: .utf8) else {
            return "{\"ok\":false,\"code\":\"internal\",\"error\":\"unknown\"}"
        }
        return str
    }

    public static func makeUnixAddress(path: String) throws -> sockaddr_un {
        var addr = sockaddr_un()
        addr.sun_family = sa_family_t(AF_UNIX)
        let bytes = Array(path.utf8)
        let capacity = MemoryLayout.size(ofValue: addr.sun_path)
        guard bytes.count < capacity else {
            throw WireError.socketFailed(ENAMETOOLONG, "socket 路径过长")
        }
        withUnsafeMutablePointer(to: &addr.sun_path) { ptr in
            ptr.withMemoryRebound(to: UInt8.self, capacity: capacity) { dest in
                dest.initialize(repeating: 0, count: capacity)
                for (i, b) in bytes.enumerated() {
                    dest[i] = b
                }
            }
        }
        return addr
    }

    public static func disableSigPipe(fd: Int32) {
        var one: Int32 = 1
        setsockopt(fd, SOL_SOCKET, SO_NOSIGPIPE, &one, socklen_t(MemoryLayout<Int32>.size))
    }

    private static func waitReady(fd: Int32, events: Int16, deadline: Date) throws {
        while true {
            let remaining = deadline.timeIntervalSinceNow
            if remaining <= 0 { throw WireError.timeout }
            let ms = Int32(min(max(1, remaining * 1000.0), 5000.0))
            var pfd = pollfd(fd: fd, events: events, revents: 0)
            let rc = Darwin.poll(&pfd, 1, ms)
            if rc > 0 {
                if (pfd.revents & Int16(POLLERR | POLLNVAL)) != 0 {
                    throw WireError.eof
                }
                return
            }
            if rc == 0 {
                if deadline.timeIntervalSinceNow <= 0 { throw WireError.timeout }
                continue
            }
            if errno == EINTR { continue }
            throw WireError.socketFailed(errno, "poll")
        }
    }

    private static func readExact(fd: Int32, count: Int, deadline: Date) throws -> Data {
        var data = Data(count: count)
        var offset = 0
        try data.withUnsafeMutableBytes { rawBuf in
            guard let base = rawBuf.baseAddress else { return }
            while offset < count {
                try waitReady(fd: fd, events: Int16(POLLIN), deadline: deadline)
                let n = Darwin.read(fd, base.advanced(by: offset), count - offset)
                if n > 0 {
                    offset += n
                } else if n == 0 {
                    throw WireError.eof
                } else if errno == EINTR || errno == EAGAIN || errno == EWOULDBLOCK {
                    continue
                } else {
                    throw WireError.socketFailed(errno, "read")
                }
            }
        }
        return data
    }

    private static func writeExact(fd: Int32, data: Data, deadline: Date) throws {
        let total = data.count
        var offset = 0
        try data.withUnsafeBytes { rawBuf in
            guard let base = rawBuf.baseAddress else { return }
            while offset < total {
                try waitReady(fd: fd, events: Int16(POLLOUT), deadline: deadline)
                let n = Darwin.write(fd, base.advanced(by: offset), total - offset)
                if n > 0 {
                    offset += n
                } else if n < 0 && (errno == EINTR || errno == EAGAIN || errno == EWOULDBLOCK) {
                    continue
                } else {
                    throw WireError.socketFailed(errno, "write")
                }
            }
        }
    }

    public static func readFrame(fd: Int32, maxBytes: Int, timeoutSeconds: TimeInterval) throws -> String {
        let deadline = Date().addingTimeInterval(timeoutSeconds)
        let header = try readExact(fd: fd, count: 4, deadline: deadline)
        let rawLen = header.withUnsafeBytes { ptr -> UInt32 in
            UInt32(littleEndian: ptr.load(as: UInt32.self))
        }
        let length = Int(rawLen)
        guard length >= 2 && length <= maxBytes else {
            throw WireError.invalidLength
        }
        let body = try readExact(fd: fd, count: length, deadline: deadline)
        guard let str = String(data: body, encoding: .utf8) else {
            throw WireError.invalidLength
        }
        return str
    }

    public static func writeFrame(fd: Int32, text: String, timeoutSeconds: TimeInterval = 7.0) throws {
        let payload = Data(text.utf8)
        guard payload.count <= responseLimit else {
            throw WireError.messageTooLarge
        }
        var len = UInt32(payload.count).littleEndian
        var framed = Data(capacity: 4 + payload.count)
        withUnsafeBytes(of: &len) { framed.append(contentsOf: $0) }
        framed.append(payload)
        let deadline = Date().addingTimeInterval(timeoutSeconds)
        try writeExact(fd: fd, data: framed, deadline: deadline)
    }

    /// Connect to local Unix Domain Socket with timeout.
    public static func connectUnix(path: String, timeoutSeconds: TimeInterval) throws -> Int32 {
        let fd = Darwin.socket(AF_UNIX, SOCK_STREAM, 0)
        guard fd >= 0 else {
            throw WireError.socketFailed(errno, "socket")
        }
        disableSigPipe(fd: fd)
        let flags = fcntl(fd, F_GETFL, 0)
        _ = fcntl(fd, F_SETFL, flags | O_NONBLOCK)

        var addr = try makeUnixAddress(path: path)
        let addrLen = socklen_t(MemoryLayout<sockaddr_un>.size)
        let rc = withUnsafePointer(to: &addr) { ptr in
            ptr.withMemoryRebound(to: sockaddr.self, capacity: 1) { sa in
                Darwin.connect(fd, sa, addrLen)
            }
        }
        if rc == 0 {
            return fd
        }
        if errno == EINPROGRESS {
            let deadline = Date().addingTimeInterval(timeoutSeconds)
            do {
                try waitReady(fd: fd, events: Int16(POLLOUT), deadline: deadline)
                var soErr: Int32 = 0
                var len = socklen_t(MemoryLayout<Int32>.size)
                getsockopt(fd, SOL_SOCKET, SO_ERROR, &soErr, &len)
                if soErr == 0 {
                    return fd
                }
                Darwin.close(fd)
                throw WireError.socketFailed(soErr, "connect")
            } catch {
                Darwin.close(fd)
                throw error
            }
        }
        let err = errno
        Darwin.close(fd)
        throw WireError.socketFailed(err, "connect")
    }
}
