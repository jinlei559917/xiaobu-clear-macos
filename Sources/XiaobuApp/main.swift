import AppKit
import Darwin
import Foundation
import XiaobuCore

// Ignore SIGPIPE so abrupt local CLI disconnects never kill the host process.
Darwin.signal(SIGPIPE, SIG_IGN)

/// Advisory file lock ensuring only one Xiaobu Clear instance owns steps.json & agent.sock.
final class SingleInstanceLock {
    private var fd: Int32 = -1

    func acquire() -> Bool {
        let lockPath = XiaobuPaths.instanceLockFile.path
        let file = Darwin.open(lockPath, O_CREAT | O_RDWR, 0o600)
        guard file >= 0 else { return true }
        if Darwin.flock(file, LOCK_EX | LOCK_NB) == 0 {
            fd = file
            return true
        }
        Darwin.close(file)
        return false
    }

    deinit {
        if fd >= 0 {
            Darwin.flock(fd, LOCK_UN)
            Darwin.close(fd)
        }
    }
}

let arguments = CommandLine.arguments
let instanceLock = SingleInstanceLock()

if !instanceLock.acquire() {
    let silentSecond = arguments.contains("--agent") || arguments.contains(ReminderManager.loginArg)
    if !silentSecond {
        // Touch wake signal so the running instance immediately raises its main window
        let stamp = "\(Date().timeIntervalSince1970)\n"
        try? Data(stamp.utf8).write(to: XiaobuPaths.wakeSignalFile, options: .atomic)
    }
    Darwin.exit(0)
}

let app = NSApplication.shared
let delegate = AppDelegate(arguments: arguments)
app.delegate = delegate
app.run()
