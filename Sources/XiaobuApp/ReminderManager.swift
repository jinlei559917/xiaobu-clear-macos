import AppKit
import Foundation
import UserNotifications
import XiaobuCore

enum LaunchMode: String {
    case off = "off"
    case pendingOnly = "on"
    case everyLogin = "always"
    case unavailable = "blocked"
}

/// Manages local due-time reminders, LaunchAgent login items, DeskNote lifecycle, and dual-mode macOS notifications.
final class ReminderManager: NSObject, UNUserNotificationCenterDelegate {
    static let loginArg = "--resume-day-plan"
    static let openArg = "--open-on-login"
    private static let notificationCategoryId = "XIAOBU_DUE_REMINDER"

    private var alarms: [DayAlarm] = []
    private var acknowledged: Set<String> = []
    private var lastShownKey: String = ""
    private var lastDayNumber: Int = Calendar.current.ordinality(of: .day, in: .year, for: Date()) ?? 0
    private var skinName: String = "skylight"
    private var notificationsAuthorized = false
    private var notificationsReady = false

    private(set) var seenSchedule: Bool = false
    private(set) var launchMode: LaunchMode = .off
    private(set) var screenLocked: Bool = false

    private var deskNote: DeskNotePanel?
    private var nudge: NudgePanel?

    var onPostToWeb: ((String) -> Void)?
    var onShowMainWindow: (() -> Void)?
    var onTrayStateChanged: (() -> Void)?
    var onShouldExitBackground: (() -> Void)?

    var hasDeskNote: Bool { deskNote != nil }
    var hasPendingTodayOrFutureAlarms: Bool {
        let startOfToday = Calendar.current.startOfDay(for: Date())
        return alarms.contains { $0.start >= startOfToday }
    }
    var hasActiveAlarms: Bool { !alarms.isEmpty }

    override init() {
        super.init()
        launchMode = readLaunchMode()
        setupSystemNotificationsIfBundled()
    }

    // MARK: - Dual-Mode System Notification Center (Safe only inside .app bundle)

    private func setupSystemNotificationsIfBundled() {
        guard Bundle.main.bundleURL.pathExtension == "app",
              Bundle.main.bundleIdentifier != nil else {
            return
        }
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        let startAction = UNNotificationAction(identifier: "start", title: "去做", options: [.foreground])
        let laterAction = UNNotificationAction(identifier: "later", title: "10 分钟后", options: [])
        let skipAction = UNNotificationAction(identifier: "skip", title: "跳过", options: [])
        let category = UNNotificationCategory(
            identifier: Self.notificationCategoryId,
            actions: [startAction, laterAction, skipAction],
            intentIdentifiers: [],
            options: []
        )
        center.setNotificationCategories([category])
        notificationsReady = true

        center.getNotificationSettings { [weak self] settings in
            DispatchQueue.main.async {
                guard let self else { return }
                switch settings.authorizationStatus {
                case .authorized, .provisional:
                    self.notificationsAuthorized = true
                case .notDetermined:
                    center.requestAuthorization(options: [.alert, .sound]) { granted, _ in
                        DispatchQueue.main.async {
                            self.notificationsAuthorized = granted
                        }
                    }
                default:
                    self.notificationsAuthorized = false
                }
            }
        }
    }

    private func deliverSystemNotification(for alarm: DayAlarm, dueCount: Int) {
        guard notificationsReady, notificationsAuthorized else { return }
        let content = UNMutableNotificationContent()
        let df = DateFormatter()
        df.locale = Locale(identifier: "en_US_POSIX")
        df.dateFormat = "HH:mm"
        content.title = "小步 · \(alarm.name)"
        let extra = dueCount > 1 ? "（还有 \(dueCount - 1) 件）" : ""
        content.subtitle = "\(df.string(from: alarm.start)) – \(df.string(from: alarm.end))\(extra)"
        content.body = "这一步：\(alarm.step)"
        content.sound = .default
        content.categoryIdentifier = Self.notificationCategoryId
        content.userInfo = ["alarmId": alarm.id, "alarmKey": alarm.key]

        let req = UNNotificationRequest(identifier: "xiaobu-\(alarm.key)", content: content, trigger: nil)
        UNUserNotificationCenter.current().add(req, withCompletionHandler: nil)
    }

    private func clearDeliveredNotifications() {
        guard notificationsReady else { return }
        UNUserNotificationCenter.current().removeAllDeliveredNotifications()
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        // Keep in notification center list without clashing visually with our top-right NudgePanel
        completionHandler([.list, .sound])
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let userInfo = response.notification.request.content.userInfo
        let alarmId = userInfo["alarmId"] as? String ?? ""
        let alarmKey = userInfo["alarmKey"] as? String ?? ""
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            if !alarmKey.isEmpty { self.acknowledged.insert(alarmKey) }
            self.hideNudge()
            switch response.actionIdentifier {
            case "start", UNNotificationDefaultActionIdentifier:
                self.onShowMainWindow?()
                if !alarmId.isEmpty { self.onPostToWeb?("alarm:start:\(alarmId)") }
            case "later":
                if !alarmId.isEmpty { self.onPostToWeb?("alarm:later:\(alarmId)") }
            case "skip":
                if !alarmId.isEmpty { self.onPostToWeb?("alarm:skip:\(alarmId)") }
            default:
                break
            }
        }
        completionHandler()
    }

    // MARK: - LaunchAgent Login Items (1:1 parity with Windows Startup .lnk)

    func readLaunchMode() -> LaunchMode {
        let url = XiaobuPaths.launchAgentPlist
        let dir = url.deletingLastPathComponent()
        let fm = FileManager.default
        if !fm.fileExists(atPath: dir.path) {
            do { try fm.createDirectory(at: dir, withIntermediateDirectories: true) }
            catch { return .unavailable }
        }
        guard fm.fileExists(atPath: url.path) else {
            return .off
        }
        guard let dict = NSDictionary(contentsOf: url) as? [String: Any],
              let args = dict["ProgramArguments"] as? [String] else {
            return .unavailable
        }
        if args.contains(Self.openArg) { return .everyLogin }
        if args.contains(Self.loginArg) { return .pendingOnly }
        return .unavailable
    }

    func reportLaunchMode() {
        launchMode = readLaunchMode()
        onPostToWeb?("login:\(launchMode.rawValue)")
    }

    private func changeLaunchMode(_ requested: LaunchMode, fromSettings: Bool = false) {
        launchMode = readLaunchMode()
        if launchMode == .unavailable {
            reportLaunchMode()
            onPostToWeb?("login:error")
            return
        }
        if !fromSettings && launchMode == .everyLogin {
            reportLaunchMode()
            return
        }
        if requested == .pendingOnly && !hasPendingTodayOrFutureAlarms {
            reportLaunchMode()
            onPostToWeb?("login:error")
            return
        }
        let plistURL = XiaobuPaths.launchAgentPlist
        let fm = FileManager.default
        do {
            if requested == .off {
                if fm.fileExists(atPath: plistURL.path) {
                    try fm.removeItem(at: plistURL)
                }
            } else {
                try fm.createDirectory(at: plistURL.deletingLastPathComponent(), withIntermediateDirectories: true)
                let execPath = Bundle.main.executablePath ?? ProcessInfo.processInfo.arguments[0]
                let flag = (requested == .everyLogin) ? Self.openArg : Self.loginArg
                let plist: [String: Any] = [
                    "Label": XiaobuPaths.launchAgentLabel,
                    "ProgramArguments": [execPath, flag],
                    "RunAtLoad": true,
                    "KeepAlive": false,
                    "ProcessType": "Interactive"
                ]
                let data = try PropertyListSerialization.data(fromPropertyList: plist, format: .xml, options: 0)
                try data.write(to: plistURL, options: .atomic)
            }
            reportLaunchMode()
            if launchMode != requested {
                onPostToWeb?("login:error")
            }
        } catch {
            reportLaunchMode()
            onPostToWeb?("login:error")
        }
    }

    // MARK: - Skin & DeskNote

    func applySkin(_ skin: String) {
        skinName = skin
        nudge?.applySkin(skin)
    }

    func updateNote(rawJSON: String) {
        if rawJSON.isEmpty {
            disposeDeskNote()
        } else if let data = rawJSON.data(using: .utf8),
                  let content = try? JSONDecoder().decode(NoteContent.self, from: data) {
            if deskNote == nil {
                let panel = DeskNotePanel()
                panel.onCommand = { [weak self] cmd in
                    guard let self else { return }
                    if cmd.hasPrefix("list:") || cmd.hasPrefix("open:") {
                        self.onShowMainWindow?()
                    }
                    self.onPostToWeb?("desk:\(cmd)")
                }
                deskNote = panel
            }
            deskNote?.refreshContent(content)
            if !screenLocked, deskNote?.isVisible != true {
                deskNote?.orderFrontRegardless()
            }
        }
        onTrayStateChanged?()
    }

    func cheerDeskNote(variant: Int) {
        guard !screenLocked, let deskNote, deskNote.isVisible else { return }
        deskNote.cheer(variant: variant)
    }

    func disposeDeskNote() {
        deskNote?.orderOut(nil)
        deskNote?.close()
        deskNote = nil
        onTrayStateChanged?()
    }

    // MARK: - Screen Lock / Wake

    func setScreenLocked(_ locked: Bool) {
        screenLocked = locked
        if locked {
            hideNudge()
            deskNote?.orderOut(nil)
        } else {
            hideNudge()
            if let deskNote { deskNote.orderFrontRegardless() }
            tick()
        }
    }

    func handleSystemWake() {
        hideNudge()
        tick()
    }

    // MARK: - Web Messages

    func handleMessage(_ msg: String) -> Bool {
        if msg.hasPrefix("schedule:") {
            receiveSchedule(String(msg.dropFirst(9)))
            return true
        }
        if msg == "login:query" {
            reportLaunchMode()
            return true
        }
        if msg == "startup:on" || msg == "startup:off" {
            changeLaunchMode(msg == "startup:on" ? .everyLogin : .off, fromSettings: true)
            return true
        }
        if msg == "login:on" || msg == "login:off" {
            changeLaunchMode(msg == "login:on" ? .pendingOnly : .off, fromSettings: false)
            return true
        }
        if msg == "preview" {
            if nudge == nil {
                let now = Date()
                let sample = DayAlarm(id: "", name: "收拾房间", step: "拿起一件衣服", start: now, end: now.addingTimeInterval(20 * 60))
                showNudge(due: [sample], example: true)
            }
            return true
        }
        return false
    }

    private func receiveSchedule(_ raw: String) {
        let startOfToday = Calendar.current.startOfDay(for: Date())
        var parsed: [DayAlarm] = []
        for line in raw.split(separator: "\n", omittingEmptySubsequences: true) {
            let cells = line.split(separator: "|", omittingEmptySubsequences: false)
            guard cells.count == 5,
                  let ms = Int64(cells[1]),
                  let finish = Int64(cells[2]),
                  ms > 0, finish > ms, finish < 200_000_000_000_000 else { continue }
            let id = String(cells[0])
            guard id.count <= 48, id.unicodeScalars.allSatisfy({ CharacterSet.alphanumerics.contains($0) }) else { continue }
            let startDate = Date(timeIntervalSince1970: Double(ms) / 1000.0)
            let endDate = Date(timeIntervalSince1970: Double(finish) / 1000.0)
            let name = String(cells[3]).removingPercentEncoding ?? String(cells[3])
            let step = String(cells[4]).removingPercentEncoding ?? String(cells[4])
            if startDate >= startOfToday {
                parsed.append(DayAlarm(id: id, name: name, step: step, start: startDate, end: endDate))
            }
        }
        alarms = parsed
        let activeKeys = Set(alarms.map(\.key))
        acknowledged = acknowledged.intersection(activeKeys)
        if alarms.isEmpty && launchMode == .pendingOnly {
            changeLaunchMode(.off)
        }
        seenSchedule = true
        onTrayStateChanged?()
        tick()
    }

    // MARK: - Periodic Polling Tick

    func tick() {
        let now = Date()
        let cal = Calendar.current
        let todayDay = cal.ordinality(of: .day, in: .year, for: now) ?? 0
        if todayDay != lastDayNumber {
            lastDayNumber = todayDay
            let startOfToday = cal.startOfDay(for: now)
            alarms.removeAll { $0.start < startOfToday }
            if alarms.isEmpty && launchMode == .pendingOnly {
                changeLaunchMode(.off)
            }
            onTrayStateChanged?()
            if alarms.isEmpty && seenSchedule {
                onShouldExitBackground?()
            }
        }

        guard !screenLocked, seenSchedule else { return }
        if alarms.isEmpty && nudge == nil { return }

        let due = alarms
            .filter { $0.start <= now && cal.isDateInToday($0.start) && !acknowledged.contains($0.key) }
            .sorted { $0.start > $1.start }

        if let existing = nudge, existing.isExample, due.isEmpty {
            return
        }
        let signature = due.map { "\($0.key)#\($0.name)\($0.step)" }.joined(separator: ",")
        if signature == lastShownKey { return }

        hideNudge()
        if !due.isEmpty {
            lastShownKey = signature
            showNudge(due: due, example: false)
            deliverSystemNotification(for: due[0], dueCount: due.count)
        }
    }

    private func showNudge(due: [DayAlarm], example: Bool) {
        let first = due[0]
        let panel = NudgePanel(alarm: first, dueCount: due.count, isExample: example, skin: skinName)
        panel.onAnswer = { [weak self] action in
            guard let self else { return }
            if !example {
                if action == "skip" {
                    self.acknowledged.insert(first.key)
                } else {
                    for entry in due { self.acknowledged.insert(entry.key) }
                }
                self.clearDeliveredNotifications()
            }
            self.hideNudge()
            if example || action == "dismiss" { return }
            if action == "start" || action == "list" {
                self.onShowMainWindow?()
            }
            self.onPostToWeb?("alarm:\(action):\(first.id)")
        }
        nudge = panel
        panel.orderFrontRegardless()
    }

    func hideNudge() {
        lastShownKey = ""
        nudge?.orderOut(nil)
        nudge?.close()
        nudge = nil
    }

    func shutdown() {
        hideNudge()
        disposeDeskNote()
    }
}
