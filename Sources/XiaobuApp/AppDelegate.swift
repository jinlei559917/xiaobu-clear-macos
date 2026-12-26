import AppKit
import Foundation
import XiaobuCore

final class AppDelegate: NSObject, NSApplicationDelegate {
    private let args: [String]
    private var mainController: MainWindowController!
    private var reminders: ReminderManager!
    private var agentServer: AgentServer!
    private var statusItem: NSStatusItem?
    private var pollTimer: Timer?
    private var bgActivity: NSObjectProtocol?
    private var wakeStamp: TimeInterval = 0

    init(arguments: [String]) {
        self.args = arguments
        super.init()
    }

    private var isAgentLaunch: Bool { args.contains("--agent") }
    private var isResumeLaunch: Bool { args.contains(ReminderManager.loginArg) }
    private var isSilentLaunch: Bool { isAgentLaunch || isResumeLaunch }

    func applicationDidFinishLaunching(_ notification: Notification) {
        // Keep background timers and local CLI socket responsive (prevent App Nap throttling)
        bgActivity = ProcessInfo.processInfo.beginActivity(
            options: [.userInitiatedAllowingIdleSystemSleep],
            reason: "Xiaobu Clear local reminders and CLI bridge"
        )

        NSApp.applicationIconImage = DesktopPalette.duckTileImage(size: 512, skin: "skylight")
        buildMainMenu()

        reminders = ReminderManager()
        agentServer = AgentServer(isAgentLaunch: isAgentLaunch)
        mainController = MainWindowController(
            reminders: reminders,
            agentServer: agentServer,
            startingSilent: isSilentLaunch
        )

        mainController.onTrayStateChanged = { [weak self] in
            self?.syncStatusBarAndPolicy()
        }
        mainController.onRequestQuit = {
            NSApp.terminate(nil)
        }

        setupStatusBar()
        observeSystemEvents()
        recordInitialWakeStamp()

        if isSilentLaunch {
            NSApp.setActivationPolicy(.accessory)
        } else {
            NSApp.setActivationPolicy(.regular)
            mainController.showMain()
        }

        pollTimer = Timer.scheduledTimer(withTimeInterval: 0.4, repeats: true) { [weak self] _ in
            self?.tick()
        }
        RunLoop.main.add(pollTimer!, forMode: .common)
    }

    func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
        mainController.showMain()
        return true
    }

    func applicationWillTerminate(_ notification: Notification) {
        pollTimer?.invalidate()
        pollTimer = nil
        mainController?.prepareForQuit()
        if let bgActivity {
            ProcessInfo.processInfo.endActivity(bgActivity)
        }
    }

    // MARK: - macOS Standard Menu Bar (Enables ⌘C/⌘V/⌘A/⌘Z inside WKWebView)

    private func buildMainMenu() {
        let mainMenu = NSMenu()

        // App Menu
        let appItem = NSMenuItem()
        mainMenu.addItem(appItem)
        let appMenu = NSMenu()
        appMenu.addItem(withTitle: "关于小步 · 清透版", action: #selector(showAbout), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "隐藏小步", action: #selector(NSApplication.hide(_:)), keyEquivalent: "h")
        let hideOthers = appMenu.addItem(withTitle: "隐藏其他", action: #selector(NSApplication.hideOtherApplications(_:)), keyEquivalent: "h")
        hideOthers.keyEquivalentModifierMask = [.command, .option]
        appMenu.addItem(withTitle: "显示全部", action: #selector(NSApplication.unhideAllApplications(_:)), keyEquivalent: "")
        appMenu.addItem(.separator())
        appMenu.addItem(withTitle: "完全退出小步", action: #selector(quitCompletely), keyEquivalent: "q")
        appItem.submenu = appMenu

        // Edit Menu (critical for WKWebView clipboard & undo shortcuts)
        let editItem = NSMenuItem()
        mainMenu.addItem(editItem)
        let editMenu = NSMenu(title: "编辑")
        editMenu.addItem(withTitle: "撤销", action: Selector(("undo:")), keyEquivalent: "z")
        editMenu.addItem(withTitle: "重做", action: Selector(("redo:")), keyEquivalent: "Z")
        editMenu.addItem(.separator())
        editMenu.addItem(withTitle: "剪切", action: #selector(NSText.cut(_:)), keyEquivalent: "x")
        editMenu.addItem(withTitle: "拷贝", action: #selector(NSText.copy(_:)), keyEquivalent: "c")
        editMenu.addItem(withTitle: "粘贴", action: #selector(NSText.paste(_:)), keyEquivalent: "v")
        editMenu.addItem(withTitle: "全选", action: #selector(NSText.selectAll(_:)), keyEquivalent: "a")
        editItem.submenu = editMenu

        // Window Menu
        let winItem = NSMenuItem()
        mainMenu.addItem(winItem)
        let winMenu = NSMenu(title: "窗口")
        winMenu.addItem(withTitle: "关闭窗口", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
        winMenu.addItem(withTitle: "最小化", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
        winMenu.addItem(withTitle: "打开主窗口", action: #selector(menuOpenMain), keyEquivalent: "0")
        winMenu.addItem(withTitle: "查看今日日程", action: #selector(menuOpenSchedule), keyEquivalent: "")
        winMenu.addItem(withTitle: "显示桌面便签", action: #selector(menuShowNote), keyEquivalent: "")
        winItem.submenu = winMenu

        NSApp.mainMenu = mainMenu
    }

    // MARK: - Top Menu Bar Icon (NSStatusItem)

    private func setupStatusBar() {
        let item = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
        if let btn = item.button {
            btn.image = DesktopPalette.statusBarTemplateImage()
            btn.toolTip = "小步 · 一次只做一件小事"
        }
        let menu = NSMenu()
        menu.addItem(withTitle: "打开小步", action: #selector(menuOpenMain), keyEquivalent: "")
        menu.addItem(withTitle: "查看今日日程", action: #selector(menuOpenSchedule), keyEquivalent: "")
        menu.addItem(withTitle: "显示桌面便签", action: #selector(menuShowNote), keyEquivalent: "")
        menu.addItem(.separator())
        menu.addItem(withTitle: "完全退出，停止本次提醒", action: #selector(quitCompletely), keyEquivalent: "")
        for m in menu.items { m.target = self }
        item.menu = menu
        statusItem = item
        syncStatusBarAndPolicy()
    }

    private func syncStatusBarAndPolicy() {
        // Keep menu bar icon always visible while running for quick access on macOS
        statusItem?.isVisible = true
        let mainVisible = mainController?.window?.isVisible == true
        if !mainVisible && (reminders.hasDeskNote || reminders.hasPendingTodayOrFutureAlarms) {
            if NSApp.activationPolicy() != .accessory {
                NSApp.setActivationPolicy(.accessory)
            }
        }
    }

    // MARK: - System Wake, Screen Lock & Single-Instance Wake Polling

    private func observeSystemEvents() {
        let ws = NSWorkspace.shared.notificationCenter
        ws.addObserver(self, selector: #selector(didWake), name: NSWorkspace.didWakeNotification, object: nil)
        ws.addObserver(self, selector: #selector(didLockScreen), name: NSWorkspace.sessionDidResignActiveNotification, object: nil)
        ws.addObserver(self, selector: #selector(didUnlockScreen), name: NSWorkspace.sessionDidBecomeActiveNotification, object: nil)

        let dnc = DistributedNotificationCenter.default()
        dnc.addObserver(self, selector: #selector(didLockScreen), name: NSNotification.Name("com.apple.screenIsLocked"), object: nil)
        dnc.addObserver(self, selector: #selector(didUnlockScreen), name: NSNotification.Name("com.apple.screenIsUnlocked"), object: nil)
    }

    @objc private func didWake() {
        DispatchQueue.main.async { [weak self] in
            self?.reminders.handleSystemWake()
        }
    }

    @objc private func didLockScreen() {
        DispatchQueue.main.async { [weak self] in
            self?.mainController.setScreenLocked(true)
        }
    }

    @objc private func didUnlockScreen() {
        DispatchQueue.main.async { [weak self] in
            self?.mainController.setScreenLocked(false)
        }
    }

    private func recordInitialWakeStamp() {
        if let attrs = try? FileManager.default.attributesOfItem(atPath: XiaobuPaths.wakeSignalFile.path),
           let mod = attrs[.modificationDate] as? Date {
            wakeStamp = mod.timeIntervalSince1970
        }
    }

    private func checkExternalWakeSignal() {
        guard let attrs = try? FileManager.default.attributesOfItem(atPath: XiaobuPaths.wakeSignalFile.path),
              let mod = attrs[.modificationDate] as? Date else { return }
        let ts = mod.timeIntervalSince1970
        if ts > wakeStamp {
            wakeStamp = ts
            mainController.showMain()
        }
    }

    private func tick() {
        checkExternalWakeSignal()
        reminders.tick()
        mainController.checkBackgroundExit()
    }

    // MARK: - Menu Actions

    @objc private func menuOpenMain() { mainController.showMain() }
    @objc private func menuOpenSchedule() { mainController.openTodaySchedule() }
    @objc private func menuShowNote() { mainController.toggleOrShowDeskNote() }
    @objc private func quitCompletely() { NSApp.terminate(nil) }

    @objc private func showAbout() {
        let alert = NSAlert()
        alert.messageText = "小步 · 清透版 (v\(XiaobuPaths.appVersion))"
        alert.informativeText = "一次只做一件小事。完全离线运行，与 Windows 清透版共享 100% 互通的 JSON 备份格式。\n\n数据目录：\(XiaobuPaths.dataDirectory.path)"
        alert.icon = DesktopPalette.duckTileImage(size: 128, skin: "skylight")
        alert.addButton(withTitle: "好的")
        alert.runModal()
    }
}
