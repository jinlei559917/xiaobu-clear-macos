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
        // Use BSD atomic O_EXLOCK | O_NONBLOCK to avoid Swift's Darwin.flock struct/function name collision.
        let file = Darwin.open(lockPath, O_CREAT | O_RDWR | O_EXLOCK | O_NONBLOCK, 0o600)
        if file >= 0 {
            fd = file
            return true
        }
        return false
    }

    deinit {
        if fd >= 0 {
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
