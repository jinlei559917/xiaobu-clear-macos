import AppKit
import Foundation
import UniformTypeIdentifiers
import WebKit
import XiaobuCore

/// Weak trampoline to avoid WKUserContentController retain cycle.
private final class WeakScriptMessageHandler: NSObject, WKScriptMessageHandler {
    weak var delegate: WKScriptMessageHandler?
    init(_ delegate: WKScriptMessageHandler) {
        self.delegate = delegate
    }
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        delegate?.userContentController(userContentController, didReceive: message)
    }
}

/// Integrated macOS traffic-light NSWindow + offline WKWebView host (1:1 contract with Windows Xiaobu.cs).
final class MainWindowController: NSWindowController, NSWindowDelegate, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandler, WKURLSchemeHandler {
    static let homeURLString = "xiaobu://app/"
    static let homeURL = URL(string: homeURLString)!

    let reminders: ReminderManager
    let agentServer: AgentServer
    private let startingSilent: Bool

    private var webView: WKWebView!
    private var isCompact = false
    private var savedNormalFrame: NSRect?
    private var stageSleeping: Bool?
    private var quitting = false
    private var currentSkin = "skylight"
    private var mouseDownMonitor: Any?
    private var lastMouseDownEvent: NSEvent?

    var onTrayStateChanged: (() -> Void)?
    var onRequestQuit: (() -> Void)?

    var isWindowVisible: Bool {
        window?.isVisible == true && window?.isMiniaturized == false
    }

    init(reminders: ReminderManager, agentServer: AgentServer, startingSilent: Bool) {
        self.reminders = reminders
        self.agentServer = agentServer
        self.startingSilent = startingSilent

        let screenArea = (NSScreen.main ?? NSScreen.screens.first)?.visibleFrame
            ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        let w = min(1200.0, screenArea.width * 0.92)
        let h = min(780.0, screenArea.height * 0.88)
        let rect = NSRect(
            x: screenArea.midX - w / 2.0,
            y: screenArea.midY - h / 2.0,
            width: w,
            height: h
        )

        let style: NSWindow.StyleMask = [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView]
        let win = NSWindow(contentRect: rect, styleMask: style, backing: .buffered, defer: false)
        win.title = XiaobuPaths.appDisplayName
        win.titleVisibility = .hidden
        win.titlebarAppearsTransparent = true
        win.isMovableByWindowBackground = false
        win.minSize = NSSize(width: 340, height: 372)
        win.backgroundColor = DesktopPalette.hex(0xE6ECF2)
        win.isReleasedWhenClosed = false
        win.tabbingMode = .disallowed

        super.init(window: win)
        win.delegate = self

        setupWebView(in: win)
        wireCallbacks()
        installMouseMonitor()
        loadOfflineApp()
    }

    deinit {
        if let mouseDownMonitor {
            NSEvent.removeMonitor(mouseDownMonitor)
        }
    }

    private func installMouseMonitor() {
        mouseDownMonitor = NSEvent.addLocalMonitorForEvents(matching: .leftMouseDown) { [weak self] event in
            if let self, let win = self.window, event.window === win {
                self.lastMouseDownEvent = event
            }
            return event
        }
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) not supported") }

    private func setupWebView(in win: NSWindow) {
        let config = WKWebViewConfiguration()
        config.setURLSchemeHandler(self, forURLScheme: "xiaobu")
        config.websiteDataStore = .nonPersistent()
        config.preferences.javaScriptCanOpenWindowsAutomatically = false
        config.userContentController.add(WeakScriptMessageHandler(self), name: "xiaobu")

        let view = WKWebView(frame: win.contentView?.bounds ?? .zero, configuration: config)
        view.autoresizingMask = [.width, .height]
        view.navigationDelegate = self
        view.uiDelegate = self
        view.allowsBackForwardNavigationGestures = false
        view.allowsMagnification = false
        view.setValue(false, forKey: "drawsBackground")

        win.contentView?.addSubview(view)
        self.webView = view
    }

    private func wireCallbacks() {
        reminders.onPostToWeb = { [weak self] msg in
            self?.postToWeb(msg)
        }
        reminders.onShowMainWindow = { [weak self] in
            self?.showMain()
        }
        reminders.onTrayStateChanged = { [weak self] in
            self?.onTrayStateChanged?()
        }
        reminders.onShouldExitBackground = { [weak self] in
            self?.checkBackgroundExit()
        }

        agentServer.onDispatchRequest = { [weak self] token, requestJSON in
            self?.postToWeb("request:\(token):\(requestJSON)")
        }
        agentServer.onCommitState = { [weak self] payload in
            self?.writeStateAtomically(payload) ?? false
        }
        agentServer.onPostToWeb = { [weak self] msg in
            self?.postToWeb(msg)
        }
        agentServer.onOpenMainWindow = { [weak self] in
            self?.showMain()
        }
    }

    private func loadOfflineApp() {
        webView.load(URLRequest(url: Self.homeURL, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 10))
    }

    // MARK: - Window Lifecycle & Presentation

    func showMain() {
        guard let win = window else { return }
        if win.isMiniaturized {
            win.deminiaturize(nil)
        }
        if NSApp.activationPolicy() != .regular {
            NSApp.setActivationPolicy(.regular)
        }
        win.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps: true)
        updateStageVisibility()
        onTrayStateChanged?()
    }

    func openTodaySchedule() {
        showMain()
        postToWeb("alarm:list:")
    }

    func toggleOrShowDeskNote() {
        postToWeb("desk:show")
    }

    func prepareForQuit() {
        quitting = true
        if let mouseDownMonitor {
            NSEvent.removeMonitor(mouseDownMonitor)
            self.mouseDownMonitor = nil
        }
        agentServer.stop()
        reminders.shutdown()
        webView?.configuration.userContentController.removeScriptMessageHandler(forName: "xiaobu")
    }

    func checkBackgroundExit() {
        guard !quitting else { return }
        let visible = window?.isVisible == true
        if !visible && reminders.seenSchedule && !reminders.hasActiveAlarms && !reminders.hasDeskNote && !agentServer.shouldHoldBackground() {
            onRequestQuit?()
        }
    }

    func setScreenLocked(_ locked: Bool) {
        reminders.setScreenLocked(locked)
        updateStageVisibility()
    }

    func updateStageVisibility() {
        guard !quitting, let win = window else { return }
        let hidden = !win.isVisible || win.isMiniaturized || reminders.screenLocked
        if stageSleeping == hidden { return }
        stageSleeping = hidden
        postToWeb(hidden ? "stage:sleep" : "stage:wake")
    }

    func windowShouldClose(_ sender: NSWindow) -> Bool {
        if quitting { return true }
        if reminders.hasDeskNote || reminders.hasPendingTodayOrFutureAlarms {
            if isCompact {
                setCompactMode(false, viewportWidth: 0)
                postToWeb("full")
            }
            sender.orderOut(nil)
            updateStageVisibility()
            onTrayStateChanged?()
            return false
        }
        onRequestQuit?()
        return true
    }

    func windowDidMiniaturize(_ notification: Notification) { updateStageVisibility() }
    func windowDidDeminiaturize(_ notification: Notification) { updateStageVisibility() }
    func windowDidChangeOcclusionState(_ notification: Notification) { updateStageVisibility() }

    private func applyWindowSkin(_ skin: String) {
        currentSkin = skin
        let p = DesktopPalette.forSkin(skin)
        window?.appearance = NSAppearance(named: p.isDark ? .darkAqua : .aqua)
        window?.backgroundColor = p.paper
        reminders.applySkin(skin)
    }

    private func setCompactMode(_ mini: Bool, viewportWidth: Int) {
        guard let win = window, isCompact != mini else { return }
        isCompact = mini
        if mini {
            if win.styleMask.contains(.fullScreen) {
                win.toggleFullScreen(nil)
            }
            savedNormalFrame = win.frame
            let area = (win.screen ?? NSScreen.main ?? NSScreen.screens.first)?.visibleFrame
                ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
            let w = min(412.0, area.width - 32.0)
            let h = min(392.0, area.height - 64.0)
            let target = NSRect(
                x: max(area.minX + 12, area.maxX - w - 24),
                y: max(area.minY + 12, area.maxY - h - 24),
                width: w,
                height: h
            )
            win.level = .floating
            win.collectionBehavior.insert(.canJoinAllSpaces)
            win.setFrame(target, display: true, animate: true)
        } else {
            win.level = .normal
            win.collectionBehavior.remove(.canJoinAllSpaces)
            if let old = savedNormalFrame {
                win.setFrame(old, display: true, animate: true)
            }
        }
    }

    // MARK: - Bridge Messaging (Swift <-> JS)

    func postToWeb(_ message: String) {
        guard !quitting, let webView else { return }
        guard let encoded = try? JSONEncoder().encode(message),
              let jsLiteral = String(data: encoded, encoding: .utf8) else { return }
        let script = "window.__xbReceive && window.__xbReceive(\(jsLiteral));"
        DispatchQueue.main.async {
            webView.evaluateJavaScript(script, completionHandler: nil)
        }
    }

    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "xiaobu", let msg = message.body as? String else { return }
        handleWebMessage(msg)
    }

    private func handleWebMessage(_ msg: String) {
        if handleFrameMessage(msg) { return }
        if agentServer.handleBridgeMessage(msg) { return }
        if reminders.handleMessage(msg) { return }

        if msg.hasPrefix("note:") {
            reminders.updateNote(rawJSON: String(msg.dropFirst(5)))
            return
        }
        if msg.hasPrefix("note-dance:") {
            if let variant = Int(msg.dropFirst(11)), (0..<6).contains(variant) {
                reminders.cheerDeskNote(variant: variant)
            }
            return
        }
        if msg.hasPrefix("skin:") {
            applyWindowSkin(String(msg.dropFirst(5)))
            return
        }
        if msg == "full" {
            setCompactMode(false, viewportWidth: 0)
            return
        }
        if msg.hasPrefix("compact:") {
            let width = Int(msg.dropFirst(8)) ?? 0
            setCompactMode(true, viewportWidth: width)
            return
        }

        guard let colon = msg.firstIndex(of: ":") else { return }
        let cmd = String(msg[..<colon])
        let payload = String(msg[msg.index(after: colon)...])

        if cmd == "save" || cmd == "reset" {
            let ok = writeStateAtomically(payload)
            postToWeb(ok ? "saved" : "saveError")
        } else if cmd == "export" {
            exportBackupJSON(payload)
        }
    }

    private func handleFrameMessage(_ msg: String) -> Bool {
        guard msg.hasPrefix("frame:") else { return false }
        guard let win = window else { return true }
        switch msg {
        case "frame:drag":
            guard (NSEvent.pressedMouseButtons & 1) != 0 else { break }
            if let down = lastMouseDownEvent,
               down.type == .leftMouseDown,
               down.window === win,
               (ProcessInfo.processInfo.systemUptime - down.timestamp) < 0.6 {
                win.performDrag(with: down)
            } else if let cur = NSApp.currentEvent, cur.type == .leftMouseDown {
                win.performDrag(with: cur)
            }
        case "frame:min":
            win.miniaturize(nil)
        case "frame:zoom":
            if !isCompact {
                win.zoom(nil)
            }
        case "frame:close":
            win.performClose(nil)
        default:
            break
        }
        return true
    }

    // MARK: - Storage & Native Export / Import Panels

    private func writeStateAtomically(_ payload: String) -> Bool {
        guard let data = payload.data(using: .utf8) else { return false }
        let dest = XiaobuPaths.stateFile
        let temp = dest.appendingPathExtension("writing")
        do {
            try FileManager.default.createDirectory(at: dest.deletingLastPathComponent(), withIntermediateDirectories: true)
            try data.write(to: temp, options: .atomic)
            if FileManager.default.fileExists(atPath: dest.path) {
                _ = try FileManager.default.replaceItemAt(dest, withItemAt: temp)
            } else {
                try FileManager.default.moveItem(at: temp, to: dest)
            }
            return true
        } catch {
            try? FileManager.default.removeItem(at: temp)
            return false
        }
    }

    private func exportBackupJSON(_ payload: String) {
        let panel = NSSavePanel()
        panel.title = "导出小步备份"
        let df = DateFormatter()
        df.locale = Locale(identifier: "en_US_POSIX")
        df.dateFormat = "yyyy-MM-dd"
        panel.nameFieldStringValue = "小步备份-\(df.string(from: Date())).json"
        panel.allowedContentTypes = [.json]
        panel.canCreateDirectories = true

        let finish: (NSApplication.ModalResponse) -> Void = { [weak self] response in
            guard let self else { return }
            guard response == .OK, let url = panel.url else { return }
            do {
                try Data(payload.utf8).write(to: url, options: .atomic)
                self.postToWeb("exported")
            } catch {
                self.postToWeb("exportError")
            }
        }

        if let win = window, win.isVisible {
            panel.beginSheetModal(for: win, completionHandler: finish)
        } else {
            finish(panel.runModal())
        }
    }

    // MARK: - WKURLSchemeHandler (100% Offline Single-File UI + Native Seed Injection)

    private func loadBundledUIHTML() -> String? {
        // Short-circuit lookup: avoid evaluating SwiftPM's Bundle.module accessor which calls fatalError in packaged .app bundles.
        if let url = Bundle.main.url(forResource: "ui", withExtension: "html"),
           let text = try? String(contentsOf: url, encoding: .utf8) {
            return text
        }
        if let url = Bundle.main.resourceURL?.appendingPathComponent("Resources/ui.html"),
           let text = try? String(contentsOf: url, encoding: .utf8) {
            return text
        }
        if let execDir = Bundle.main.executableURL?.deletingLastPathComponent() {
            let spmBundle = execDir.appendingPathComponent("XiaobuClear_XiaobuApp.bundle/Contents/Resources/Resources/ui.html")
            if let text = try? String(contentsOf: spmBundle, encoding: .utf8) {
                return text
            }
            let spmFlat = execDir.appendingPathComponent("XiaobuClear_XiaobuApp.bundle/Resources/ui.html")
            if let text = try? String(contentsOf: spmFlat, encoding: .utf8) {
                return text
            }
        }
        return nil
    }

    func webView(_ webView: WKWebView, start urlSchemeTask: WKURLSchemeTask) {
        guard let reqURL = urlSchemeTask.request.url else {
            urlSchemeTask.didFinish()
            return
        }
        guard reqURL.absoluteString == Self.homeURLString else {
            let denied = HTTPURLResponse(
                url: reqURL,
                statusCode: 403,
                httpVersion: "HTTP/1.1",
                headerFields: ["Cache-Control": "no-store"]
            )!
            urlSchemeTask.didReceive(denied)
            urlSchemeTask.didFinish()
            return
        }

        var seedBase64 = ""
        if FileManager.default.fileExists(atPath: XiaobuPaths.stateFile.path) {
            if let raw = try? Data(contentsOf: XiaobuPaths.stateFile) {
                seedBase64 = raw.base64EncodedString()
            } else {
                seedBase64 = "!"
            }
        }

        let hostDict: [String: Any] = [
            "platform": "macos",
            "frame": false,
            "launch": reminders.readLaunchMode().rawValue,
            "cli": XiaobuPaths.preferredCliPath.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? XiaobuPaths.preferredCliPath,
            "silent": startingSilent,
            "data": seedBase64
        ]
        let hostJSON: String
        if let jsonData = try? JSONSerialization.data(withJSONObject: hostDict, options: []),
           let str = String(data: jsonData, encoding: .utf8) {
            hostJSON = str
        } else {
            hostJSON = "{\"platform\":\"macos\",\"frame\":false,\"launch\":\"off\",\"cli\":\"xiaobu\",\"silent\":false,\"data\":\"\"}"
        }

        let template = loadBundledUIHTML() ?? "<!doctype html><meta charset=\"utf-8\"><body>小步界面资源缺失，请重新构建应用。</body>"
        let injected = template.replacingOccurrences(of: "/*NATIVE*/", with: "window.XbHost=\(hostJSON);")
        let data = Data(injected.utf8)

        let resp = HTTPURLResponse(
            url: reqURL,
            statusCode: 200,
            httpVersion: "HTTP/1.1",
            headerFields: [
                "Content-Type": "text/html; charset=utf-8",
                "Cache-Control": "no-store",
                "Content-Length": "\(data.count)"
            ]
        )!
        urlSchemeTask.didReceive(resp)
        urlSchemeTask.didReceive(data)
        urlSchemeTask.didFinish()
    }

    func webView(_ webView: WKWebView, stop urlSchemeTask: WKURLSchemeTask) {}

    // MARK: - WKNavigationDelegate & WKUIDelegate

    func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        if navigationAction.request.url?.absoluteString == Self.homeURLString {
            decisionHandler(.allow)
        } else {
            decisionHandler(.cancel)
        }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        stageSleeping = nil
        updateStageVisibility()
    }

    func webView(
        _ webView: WKWebView,
        createWebViewWith configuration: WKWebViewConfiguration,
        for navigationAction: WKNavigationAction,
        windowFeatures: WKWindowFeatures
    ) -> WKWebView? {
        nil
    }

    /// Essential on macOS WKWebView so `<input type="file">` (Import JSON backup) opens native NSOpenPanel.
    func webView(
        _ webView: WKWebView,
        runOpenPanelWith parameters: WKOpenPanelParameters,
        initiatedByFrame frame: WKFrameInfo,
        completionHandler: @escaping ([URL]?) -> Void
    ) {
        let panel = NSOpenPanel()
        panel.title = "选择小步 JSON 备份文件"
        panel.canChooseFiles = true
        panel.canChooseDirectories = false
        panel.allowsMultipleSelection = parameters.allowsMultipleSelection
        panel.allowedContentTypes = [.json]

        let done: (NSApplication.ModalResponse) -> Void = { response in
            completionHandler(response == .OK ? panel.urls : nil)
        }
        if let win = window, win.isVisible {
            panel.beginSheetModal(for: win, completionHandler: done)
        } else {
            done(panel.runModal())
        }
    }
}
