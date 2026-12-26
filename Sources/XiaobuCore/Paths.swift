import Foundation
import Darwin

public enum XiaobuPaths {
    public static let bundleIdentifier = "com.xiaobu.clear"
    public static let launchAgentLabel = "com.xiaobu.clear"
    public static let appDisplayName = "小步"
    public static let appBundleName = "小步.app"
    public static let appVersion = "2.0.0"

    /// ~/Library/Application Support/XiaobuClear
    public static var dataDirectory: URL {
        let fm = FileManager.default
        if let custom = ProcessInfo.processInfo.environment["XIAOBU_DATA_DIR"], !custom.isEmpty {
            let url = URL(fileURLWithPath: custom, isDirectory: true)
            try? fm.createDirectory(at: url, withIntermediateDirectories: true)
            return url
        }
        let base = fm.urls(for: .applicationSupportDirectory, in: .userDomainMask).first
            ?? fm.homeDirectoryForCurrentUser.appendingPathComponent("Library/Application Support", isDirectory: true)
        let dir = base.appendingPathComponent("XiaobuClear", isDirectory: true)
        try? fm.createDirectory(at: dir, withIntermediateDirectories: true)
        return dir
    }

    public static var stateFile: URL {
        dataDirectory.appendingPathComponent("steps.json")
    }

    public static var noteLayoutFile: URL {
        dataDirectory.appendingPathComponent("note-layout.json")
    }

    public static var instanceLockFile: URL {
        dataDirectory.appendingPathComponent("instance.lock")
    }

    public static var wakeSignalFile: URL {
        dataDirectory.appendingPathComponent("wake.signal")
    }

    /// Unix Domain Socket path (capped cleanly below macOS 104-byte sun_path limit).
    public static var socketPath: String {
        let preferred = dataDirectory.appendingPathComponent("agent.sock").path
        if preferred.utf8.count <= 96 {
            return preferred
        }
        return "/tmp/xiaobu-clear-\(getuid()).sock"
    }

    /// ~/Library/LaunchAgents/com.xiaobu.clear.plist
    public static var launchAgentPlist: URL {
        let home = FileManager.default.homeDirectoryForCurrentUser
        return home
            .appendingPathComponent("Library/LaunchAgents", isDirectory: true)
            .appendingPathComponent("\(launchAgentLabel).plist")
    }

    /// Best CLI path to display to AI agents (prefers installed PATH symlink, falls back to bundled binary).
    public static var preferredCliPath: String {
        let fm = FileManager.default
        let candidates = [
            "/usr/local/bin/xiaobu",
            "/opt/homebrew/bin/xiaobu",
            fm.homeDirectoryForCurrentUser.appendingPathComponent(".local/bin/xiaobu").path
        ]
        for path in candidates where fm.isExecutableFile(atPath: path) {
            return path
        }
        if let execURL = Bundle.main.executableURL {
            let bundled = execURL.deletingLastPathComponent().appendingPathComponent("xiaobu").path
            if fm.isExecutableFile(atPath: bundled) {
                return bundled
            }
        }
        return "xiaobu"
    }
}
