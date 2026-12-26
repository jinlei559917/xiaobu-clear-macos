import AppKit
import Foundation

struct DayAlarm {
    let id: String
    let name: String
    let step: String
    let start: Date
    let end: Date

    var key: String {
        "\(id)/\(Int64(start.timeIntervalSince1970 * 1000))"
    }
}

/// Top-right macOS non-activating clear frosted-glass reminder banner (mirrors Windows Nudge).
final class NudgePanel: NSPanel {
    let isExample: Bool
    var onAnswer: ((String) -> Void)?

    private let alarm: DayAlarm
    private let dueCount: Int
    private var skin: String

    private let effectView = NSVisualEffectView()
    private let canvasView = NudgeCanvasView()
    private var buttons: [ClearNoteButton] = []

    init(alarm: DayAlarm, dueCount: Int, isExample: Bool, skin: String) {
        self.alarm = alarm
        self.dueCount = dueCount
        self.isExample = isExample
        self.skin = skin

        let width: CGFloat = 392
        let height: CGFloat = 216
        let screenArea = (NSScreen.main ?? NSScreen.screens.first)?.visibleFrame
            ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        // Native macOS notification corner: top-right inside visible frame
        let origin = NSPoint(x: screenArea.maxX - width - 16, y: screenArea.maxY - height - 16)

        super.init(
            contentRect: NSRect(origin: origin, size: NSSize(width: width, height: height)),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )

        title = "小步 · 日程提醒"
        isFloatingPanel = true
        becomesKeyOnlyIfNeeded = true
        hidesOnDeactivate = false
        level = .floating
        isOpaque = false
        backgroundColor = .clear
        hasShadow = true
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]

        setupViews()
        applySkin(skin)
    }

    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }

    private func setupViews() {
        effectView.frame = NSRect(origin: .zero, size: frame.size)
        effectView.autoresizingMask = [.width, .height]
        effectView.material = .popover
        effectView.blendingMode = .behindWindow
        effectView.state = .active
        effectView.wantsLayer = true
        effectView.layer?.cornerRadius = 18
        effectView.layer?.masksToBounds = true
        contentView = effectView

        canvasView.frame = effectView.bounds
        canvasView.autoresizingMask = [.width, .height]
        canvasView.headerText = headerLabel()
        canvasView.titleText = alarm.name
        canvasView.stepText = "这一步   \(alarm.step)"
        effectView.addSubview(canvasView)

        if dueCount > 1 {
            addChoice("还有 \(dueCount - 1) 件", cmd: "list", rect: NSRect(x: 251, y: 13, width: 85, height: 30), primary: false)
        }
        addChoice("×", cmd: "dismiss", rect: NSRect(x: 344, y: 13, width: 31, height: 30), primary: false)

        if isExample {
            addChoice("知道了", cmd: "dismiss", rect: NSRect(x: 22, y: 157, width: 348, height: 40), primary: true)
        } else {
            addChoice("去做", cmd: "start", rect: NSRect(x: 22, y: 157, width: 102, height: 40), primary: true)
            addChoice("10 分钟后", cmd: "later", rect: NSRect(x: 134, y: 157, width: 130, height: 40), primary: false)
            addChoice("跳过", cmd: "skip", rect: NSRect(x: 274, y: 157, width: 97, height: 40), primary: false)
        }
    }

    private func headerLabel() -> String {
        if isExample { return "小步 · 这是一条提醒示例" }
        let df = DateFormatter()
        df.locale = Locale(identifier: "en_US_POSIX")
        df.dateFormat = "HH:mm"
        return "小步   \(df.string(from: alarm.start)) – \(df.string(from: alarm.end))"
    }

    private func addChoice(_ title: String, cmd: String, rect: NSRect, primary: Bool) {
        let btn = ClearNoteButton(frame: rect)
        btn.title = title
        btn.identifier = NSUserInterfaceItemIdentifier(cmd)
        btn.cornerRadius = 15
        btn.isPrimaryAction = primary
        btn.font = DesktopPalette.uiFont(size: 13.5, weight: primary ? .semibold : .medium)
        btn.target = self
        btn.action = #selector(choiceClicked(_:))
        canvasView.addSubview(btn)
        buttons.append(btn)
    }

    @objc private func choiceClicked(_ sender: NSButton) {
        let cmd = sender.identifier?.rawValue ?? "dismiss"
        onAnswer?(cmd)
    }

    func applySkin(_ newSkin: String) {
        skin = newSkin
        let p = DesktopPalette.forSkin(newSkin)
        effectView.appearance = NSAppearance(named: p.isDark ? .darkAqua : .aqua)
        effectView.material = p.isDark ? .hudWindow : .popover
        canvasView.palette = p
        canvasView.duckImage = DesktopPalette.duckTileImage(size: 60, skin: newSkin)

        for btn in buttons {
            if btn.isPrimaryAction {
                btn.fillColor = p.button
                btn.hoverFillColor = p.buttonHover
                btn.titleTextColor = .white
                btn.rimColor = NSColor.white.withAlphaComponent(p.isDark ? 0.34 : 0.50)
            } else {
                btn.fillColor = p.pill
                btn.hoverFillColor = p.pillHover
                btn.titleTextColor = p.ink
                btn.rimColor = p.rim
            }
        }
        canvasView.needsDisplay = true
    }
}

private final class NudgeCanvasView: NSView {
    override var isFlipped: Bool { true }

    var palette: DesktopPalette = DesktopPalette.forSkin("skylight")
    var duckImage: NSImage = DesktopPalette.duckTileImage(size: 60, skin: "skylight")
    var headerText: String = ""
    var titleText: String = ""
    var stepText: String = ""

    private func drawText(_ text: String, rect: NSRect, size: CGFloat, weight: NSFont.Weight = .regular, wrap: Bool = false) {
        guard !text.isEmpty else { return }
        let para = NSMutableParagraphStyle()
        para.lineBreakMode = wrap ? .byWordWrapping : .byTruncatingTail
        let attrs: [NSAttributedString.Key: Any] = [
            .font: DesktopPalette.uiFont(size: size, weight: weight),
            .foregroundColor: palette.ink,
            .paragraphStyle: para
        ]
        if wrap {
            (text as NSString).draw(with: rect, options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine], attributes: attrs)
        } else {
            let h = (text as NSString).size(withAttributes: attrs).height
            (text as NSString).draw(in: NSRect(x: rect.minX, y: rect.midY - h / 2.0, width: rect.width, height: h + 2), withAttributes: attrs)
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        palette.tintFill.setFill()
        NSBezierPath(roundedRect: bounds, xRadius: 18, yRadius: 18).fill()

        let outer = NSBezierPath(roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5), xRadius: 18, yRadius: 18)
        palette.line.setStroke()
        outer.lineWidth = 1.0
        outer.stroke()

        let inner = NSBezierPath(roundedRect: bounds.insetBy(dx: 1.5, dy: 1.5), xRadius: 17, yRadius: 17)
        palette.rim.setStroke()
        inner.lineWidth = 1.0
        inner.stroke()

        duckImage.draw(in: NSRect(x: 17, y: 14, width: 30, height: 30))
        drawText(headerText, rect: NSRect(x: 54, y: 13, width: 196, height: 30), size: 13.5, weight: .semibold)
        drawText(titleText, rect: NSRect(x: 22, y: 52, width: 348, height: 38), size: 20.5, weight: .bold)
        drawText(stepText, rect: NSRect(x: 22, y: 94, width: 348, height: 52), size: 15, wrap: true)
    }
}
