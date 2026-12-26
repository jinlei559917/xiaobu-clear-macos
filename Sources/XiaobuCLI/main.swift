import Darwin
import Foundation
import MachO
import XiaobuCore

// Ignore SIGPIPE for clean socket error handling
Darwin.signal(SIGPIPE, SIG_IGN)

private enum CliUsageError: Error {
    case message(String)
}

private func need(_ ok: Bool, _ msg: String) throws {
    if !ok { throw CliUsageError.message(msg) }
}

private func serializeJSON(_ object: Any) -> String {
    guard let data = try? JSONSerialization.data(withJSONObject: object, options: []),
          let str = String(data: data, encoding: .utf8) else {
        return XiaobuWire.errorJSON(code: "internal", message: "JSON 序列化失败")
    }
    return str
}

private func todayString() -> String {
    let df = DateFormatter()
    df.locale = Locale(identifier: "en_US_POSIX")
    df.dateFormat = "yyyy-MM-dd"
    return df.string(from: Date())
}

private func localTimeString() -> String {
    let df = DateFormatter()
    df.locale = Locale(identifier: "en_US_POSIX")
    df.dateFormat = "yyyy-MM-dd HH:mm XXX"
    return df.string(from: Date())
}

private func helpOutput() -> String {
    let payload: [String: Any] = [
        "ok": true,
        "tool": "xiaobu",
        "version": "2.0.0-clear-macos",
        "today": todayString(),
        "localTime": localTimeString(),
        "commands": [
            "check PLAN.json|- [--update] [--allow-overlap]    整批检查，不写入",
            "apply PLAN.json|- [--update] [--allow-overlap]    整批保存，重复 id 不新增",
            "list [today|tomorrow|YYYY-MM-DD|all] [--project ID]    查询步骤与进度",
            "projects    长期项目及分天进度",
            "next    当前或下一步",
            "move ID DATE HH:mm [HH:mm] [--allow-overlap]    改期并恢复提醒，保留进度",
            "done ID STEP    仅当用户明确做完时提交，STEP 为查询得到的当前序号，从 1 开始",
            "skip ID    跳过一件待办，不记入完成",
            "note show|hide|status    管理桌面便签",
            "open    打开主窗口"
        ],
        "format": "UTF-8 JSON。用本机日期和 HH:mm，优先使用固定日期。短期任务 repeat 表示连续自然日，项目 days 默认从 startDate 起每天一项，可覆盖 date 和 start。duration 单位分钟，可用 end 代替。每个 id 固定且唯一，重复任务和项目日自动生成 id.1、id.2。步骤可用字符串或含 name、hint、tiny、seconds 的对象。",
        "categories": ["home", "mug", "pen", "work", "people", "leaf"],
        "example": [
            "tasks": [[
                "id": "desk",
                "title": "收拾书桌",
                "date": "tomorrow",
                "start": "09:00",
                "duration": 10,
                "repeat": 2,
                "steps": ["把杯子放回厨房", "擦一小块桌面"]
            ]],
            "projects": [[
                "id": "site",
                "title": "开发作品集",
                "startDate": "tomorrow",
                "start": "14:00",
                "duration": 30,
                "days": [
                    ["title": "确定范围", "steps": ["打开文档", "列出三个栏目"]],
                    ["title": "搭建首页", "steps": ["建立页面", "放入一件作品"]]
                ]
            ]]
        ]
    ]
    return serializeJSON(payload)
}

private func stripBOM(_ text: String) -> String {
    text.hasPrefix("\u{FEFF}") ? String(text.dropFirst()) : text
}

private func readPlan(from path: String) throws -> String {
    if path != "-" {
        let url = URL(fileURLWithPath: path)
        let attrs = try FileManager.default.attributesOfItem(atPath: url.path)
        let size = (attrs[.size] as? NSNumber)?.intValue ?? 0
        try need(size <= XiaobuWire.requestLimit, "计划文件过大")
        let data = try Data(contentsOf: url)
        guard let text = String(data: data, encoding: .utf8) else {
            throw CliUsageError.message("计划文件必须为 UTF-8 编码")
        }
        return stripBOM(text)
    }
    try need(isatty(STDIN_FILENO) == 0, "请传入 JSON 路径，或将 UTF-8 JSON 送入标准输入")
    let data = FileHandle.standardInput.readData(ofLength: XiaobuWire.requestLimit + 1)
    try need(data.count <= XiaobuWire.requestLimit, "计划过大")
    guard let text = String(data: data, encoding: .utf8) else {
        throw CliUsageError.message("标准输入必须为 UTF-8 JSON")
    }
    return stripBOM(text)
}

private func resolvedSelfURL() -> URL {
    var size: UInt32 = 0
    _NSGetExecutablePath(nil, &size)
    if size > 0 {
        var buffer = [CChar](repeating: 0, count: Int(size))
        if _NSGetExecutablePath(&buffer, &size) == 0 {
            let raw = String(cString: buffer)
            return URL(fileURLWithPath: raw).resolvingSymlinksInPath()
        }
    }
    return URL(fileURLWithPath: CommandLine.arguments[0]).resolvingSymlinksInPath()
}

private func locateAppBundle() -> String? {
    let fm = FileManager.default
    var candidates: [URL] = []

    if let envApp = ProcessInfo.processInfo.environment["XIAOBU_APP_PATH"], !envApp.isEmpty {
        candidates.append(URL(fileURLWithPath: envApp))
    }

    // 1. Resolve symlink of current xiaobu binary (e.g. /usr/local/bin/xiaobu -> /Applications/小步.app/Contents/MacOS/xiaobu)
    let selfURL = resolvedSelfURL()
    let binDir = selfURL.deletingLastPathComponent()
    let possibleBundle = binDir.deletingLastPathComponent().deletingLastPathComponent()
    if possibleBundle.pathExtension == "app" {
        candidates.append(possibleBundle)
    }
    candidates.append(binDir.appendingPathComponent(XiaobuPaths.appBundleName))
    candidates.append(URL(fileURLWithPath: "/Applications/\(XiaobuPaths.appBundleName)"))
    candidates.append(fm.homeDirectoryForCurrentUser.appendingPathComponent("Applications/\(XiaobuPaths.appBundleName)"))

    for url in candidates {
        var isDir: ObjCBool = false
        if fm.fileExists(atPath: url.path, isDirectory: &isDir), isDir.boolValue {
            return url.path
        }
    }
    return nil
}

private func launchHostSilently() throws {
    let fm = FileManager.default
    if let appPath = locateAppBundle() {
        let proc = Process()
        proc.executableURL = URL(fileURLWithPath: "/usr/bin/open")
        proc.arguments = ["-g", "-j", "-a", appPath, "--args", "--agent"]
        try proc.run()
        return
    }
    // Fallback for SwiftPM dev builds: sibling XiaobuApp binary
    let selfURL = resolvedSelfURL()
    let sibling = selfURL.deletingLastPathComponent().appendingPathComponent("XiaobuApp")
    if fm.isExecutableFile(atPath: sibling.path) {
        let proc = Process()
        proc.executableURL = sibling
        proc.arguments = ["--agent"]
        try proc.run()
        return
    }
    throw CliUsageError.message("未找到「小步.app」。请将小步拖入「应用程序」文件夹，或设置 XIAOBU_APP_PATH。")
}

private func callHost(request: String) throws -> String {
    try need(request.utf8.count <= XiaobuWire.requestLimit, "一条请求不可超过 1 MiB")
    let sockPath = XiaobuPaths.socketPath

    var fd: Int32?
    if let connected = try? XiaobuWire.connectUnix(path: sockPath, timeoutSeconds: 0.45) {
        fd = connected
    } else {
        try launchHostSilently()
        let deadline = Date().addingTimeInterval(14.0)
        while Date() < deadline {
            if let connected = try? XiaobuWire.connectUnix(path: sockPath, timeoutSeconds: 0.5) {
                fd = connected
                break
            }
            Thread.sleep(forTimeInterval: 0.15)
        }
        if fd == nil {
            return XiaobuWire.errorJSON(code: "unavailable", message: "未连接到桌面端。请先确认「小步.app」已正常安装并允许运行。")
        }
    }

    guard let socketFD = fd else {
        return XiaobuWire.errorJSON(code: "unavailable", message: "未连接到桌面端。")
    }
    defer { Darwin.close(socketFD) }

    try XiaobuWire.writeFrame(fd: socketFD, text: request, timeoutSeconds: 7.0)
    return try XiaobuWire.readFrame(fd: socketFD, maxBytes: XiaobuWire.responseLimit, timeoutSeconds: 24.0)
}

private func run(args: [String]) throws -> String {
    let command = args.isEmpty ? "help" : args[0]
    if command == "help" || command == "--help" || command == "-h" {
        return helpOutput()
    }

    var pos: [String] = []
    var update = false
    var allowOverlap = false
    var project: String? = nil
    var payload: String? = nil

    var i = 1
    while i < args.count {
        let arg = args[i]
        if arg == "--update" {
            update = true
        } else if arg == "--allow-overlap" {
            allowOverlap = true
        } else if arg == "--project" {
            i += 1
            try need(i < args.count, "请输入项目 id")
            project = args[i]
        } else {
            try need(!arg.hasPrefix("--"), "未知参数 \(arg)")
            pos.append(arg)
        }
        i += 1
    }

    try need((!update && (!allowOverlap || command == "move")) || command == "apply" || command == "check", "不支持的更新或时段重叠参数")
    try need(project == nil || command == "list", "--project 只适用于 list")

    switch command {
    case "apply", "check":
        try need(pos.count <= 1, "请传入一个 JSON 文件或 -")
        payload = try readPlan(from: pos.isEmpty ? "-" : pos[0])
        pos.removeAll()
    case "list":
        try need(pos.count <= 1, "list 只接收一个日期或 all")
    case "note":
        try need(pos.count == 1 && ["show", "hide", "status"].contains(pos[0]), "note show|hide|status")
    case "done":
        try need(pos.count == 2 && (Int(pos[1]) ?? 0) >= 1, "done ID STEP")
    case "skip":
        try need(pos.count == 1, "skip ID")
    case "move":
        try need(pos.count == 3 || pos.count == 4, "move ID DATE HH:mm [HH:mm]")
    case "next", "projects", "open":
        try need(pos.isEmpty, "多余参数")
    default:
        throw CliUsageError.message("未知命令，请运行 xiaobu help")
    }

    var options: [String: Any] = [
        "update": update,
        "allowOverlap": allowOverlap
    ]
    if let project { options["project"] = project }

    var req: [String: Any] = [
        "command": command,
        "args": pos,
        "options": options
    ]
    if let payload { req["payload"] = payload }

    return try callHost(request: serializeJSON(req))
}

let reply: String
do {
    reply = try run(args: Array(CommandLine.arguments.dropFirst()))
} catch let CliUsageError.message(msg) {
    reply = XiaobuWire.errorJSON(code: "usage", message: msg)
} catch WireError.timeout {
    reply = XiaobuWire.errorJSON(code: "timeout", message: "等待桌面端超时，请先查询进度再重试")
} catch {
    reply = XiaobuWire.errorJSON(code: "io", message: error.localizedDescription)
}

print(reply)
var isOK = false
if let data = reply.data(using: .utf8),
   let obj = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
   (obj["ok"] as? Bool) == true {
    isOK = true
}
Darwin.exit(isOK ? 0 : 1)
