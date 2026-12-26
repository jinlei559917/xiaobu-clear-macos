import AppKit
import Foundation
import XiaobuCore

struct NoteContent: Decodable {
    let skin: String
    let date: String
    let counter: String
    let id: String
    let label: String
    let status: String
    let when: String
    let title: String
    let step: String
    let index: Int
    let count: Int
    let canDo: Bool
    let rows: [String]

    enum CodingKeys: String, CodingKey {
        case skin = "Skin"
        case date = "Date"
        case counter = "Counter"
        case id = "Id"
        case label = "Label"
        case status = "Status"
        case when = "When"
        case title = "Title"
        case step = "Step"
        case index = "Index"
        case count = "Count"
        case canDo = "CanDo"
        case rows = "Rows"
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        skin = (try? c.decodeIfPresent(String.self, forKey: .skin)) ?? "skylight"
        date = (try? c.decodeIfPresent(String.self, forKey: .date)) ?? ""
        counter = (try? c.decodeIfPresent(String.self, forKey: .counter)) ?? ""
        id = (try? c.decodeIfPresent(String.self, forKey: .id)) ?? ""
        label = (try? c.decodeIfPresent(String.self, forKey: .label)) ?? ""
        status = (try? c.decodeIfPresent(String.self, forKey: .status)) ?? ""
        when = (try? c.decodeIfPresent(String.self, forKey: .when)) ?? ""
        title = (try? c.decodeIfPresent(String.self, forKey: .title)) ?? ""
        step = (try? c.decodeIfPresent(String.self, forKey: .step)) ?? ""
        index = (try? c.decodeIfPresent(Int.self, forKey: .index)) ?? 0
        count = (try? c.decodeIfPresent(Int.self, forKey: .count)) ?? 0
        canDo = (try? c.decodeIfPresent(Bool.self, forKey: .canDo)) ?? false
        rows = (try? c.decodeIfPresent([String].self, forKey: .rows)) ?? []
    }
}

private struct NoteLayoutState: Codable {
    var x: Double
    var topY: Double?
    var y: Double?
    var pinned: Bool
    var collapsed: Bool
}

/// Non-activating frosted-glass floating desktop sticky note (1:1 parity with Windows DeskNote.cs).
final class DeskNotePanel: NSPanel, NSWindowDelegate {
    var onCommand: ((String) -> Void)?

    private var model: NoteContent?
    private var isPinned: Bool = true
    private var isCollapsed: Bool = false
    private var lastDoneTap: Date = .distantPast
    private var hasPlaced = false
    private var savedTopAnchor: (x: CGFloat, topY: CGFloat)?

    private let effectView = NSVisualEffectView()
    private let canvasView = DeskNoteCanvasView()

    private let pinBtn = ClearNoteButton()
    private let foldBtn = ClearNoteButton()
    private let hideBtn = ClearNoteButton()
    private let primaryBtn = ClearNoteButton()
    private let secondaryBtn = ClearNoteButton()

    private let noteWidth: CGFloat = 352

    init() {
        let rect = NSRect(x: 0, y: 0, width: 352, height: 306)
        super.init(
            contentRect: rect,
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        title = "小步 · 桌面便签"
        isFloatingPanel = true
        becomesKeyOnlyIfNeeded = true
        hidesOnDeactivate = false
        isOpaque = false
        backgroundColor = .clear
        hasShadow = true
        isMovableByWindowBackground = false
        collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle]
        delegate = self

        loadSavedLayout()
        level = isPinned ? .floating : .normal

        setupViews()
    }

    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }

    private func setupViews() {
        effectView.material = .popover
        effectView.blendingMode = .behindWindow
        effectView.state = .active
        effectView.wantsLayer = true
        effectView.layer?.cornerRadius = 18
        effectView.layer?.masksToBounds = true
        contentView = effectView

        canvasView.autoresizingMask = [.width, .height]
        canvasView.frame = effectView.bounds
        effectView.addSubview(canvasView)

        configureButton(pinBtn, title: "已置顶", frame: NSRect(x: 207, y: 14, width: 51, height: 28), radius: 14, fontSize: 12, primary: false, action: #selector(togglePin))
        configureButton(foldBtn, title: "−", frame: NSRect(x: 264, y: 14, width: 30, height: 28), radius: 14, fontSize: 15, primary: false, action: #selector(toggleFold))
        configureButton(hideBtn, title: "×", frame: NSRect(x: 300, y: 14, width: 32, height: 28), radius: 14, fontSize: 16, primary: false, action: #selector(hideNote))
        configureButton(primaryBtn, title: "✓  做完这一步", frame: NSRect(x: 21, y: 240, width: 190, height: 42), radius: 16, fontSize: 14, primary: true, action: #selector(tapPrimary))
        configureButton(secondaryBtn, title: "去做", frame: NSRect(x: 220, y: 240, width: 111, height: 42), radius: 16, fontSize: 14, primary: false, action: #selector(tapSecondary))

        hideBtn.setAccessibilityLabel("收起桌面便签")
    }

    private func configureButton(
        _ btn: ClearNoteButton,
        title: String,
        frame: NSRect,
        radius: CGFloat,
        fontSize: CGFloat,
        primary: Bool,
        action: Selector
    ) {
        btn.title = title
        btn.frame = frame
        btn.cornerRadius = radius
        btn.isPrimaryAction = primary
        btn.font = DesktopPalette.uiFont(size: fontSize, weight: primary ? .semibold : .medium)
        btn.target = self
        btn.action = action
        canvasView.addSubview(btn)
    }

    func refreshContent(_ content: NoteContent) {
        let skinChanged = model?.skin != content.skin
        model = content
        canvasView.model = content
        if skinChanged {
            applySkin(content.skin)
        }
        layoutNote()
    }

    func cheer(variant: Int) {
        canvasView.cheer(variant: variant)
    }

    private func applySkin(_ skin: String) {
        let p = DesktopPalette.forSkin(skin)
        effectView.appearance = NSAppearance(named: p.isDark ? .darkAqua : .aqua)
        effectView.material = p.isDark ? .hudWindow : .popover
        canvasView.palette = p
        canvasView.duckImage = DesktopPalette.duckTileImage(size: 68, skin: skin)

        primaryBtn.fillColor = p.button
        primaryBtn.hoverFillColor = p.buttonHover
        primaryBtn.titleTextColor = .white
        primaryBtn.rimColor = NSColor.white.withAlphaComponent(p.isDark ? 0.34 : 0.50)

        for btn in [secondaryBtn, foldBtn, hideBtn] {
            btn.fillColor = p.pill
            btn.hoverFillColor = p.pillHover
            btn.rimColor = p.rim
        }
        secondaryBtn.titleTextColor = p.ink
        foldBtn.titleTextColor = p.muted
        hideBtn.titleTextColor = p.muted
        pinBtn.rimColor = p.rim
    }

    private func layoutNote() {
        guard let m = model else { return }
        let p = DesktopPalette.forSkin(m.skin)
        let h: CGFloat = isCollapsed ? 95 : (m.rows.isEmpty ? 306 : CGFloat(350 + m.rows.count * 30))

        // Keep top edge anchored when height changes (natural macOS top-down feel)
        let leftX: CGFloat
        let topY: CGFloat
        if hasPlaced {
            leftX = frame.minX
            topY = frame.maxY
        } else if let anchor = savedTopAnchor {
            leftX = anchor.x
            topY = anchor.topY
            savedTopAnchor = nil
        } else {
            let def = defaultTopRightOrigin(height: h)
            leftX = def.x
            topY = def.y + h
        }
        let nextFrame = NSRect(x: leftX, y: topY - h, width: noteWidth, height: h)
        setFrame(nextFrame, display: true)
        hasPlaced = true

        effectView.frame = NSRect(origin: .zero, size: nextFrame.size)
        canvasView.frame = effectView.bounds
        canvasView.isCollapsed = isCollapsed

        level = isPinned ? .floating : .normal
        pinBtn.title = isPinned ? "已置顶" : "置顶"
        pinBtn.fillColor = isPinned ? p.pill : p.tintFill
        pinBtn.hoverFillColor = p.pillHover
        pinBtn.titleTextColor = isPinned ? p.accent : p.muted

        foldBtn.title = isCollapsed ? "+" : "−"
        foldBtn.setAccessibilityLabel(isCollapsed ? "展开便签" : "折叠便签")

        primaryBtn.isHidden = isCollapsed
        secondaryBtn.isHidden = isCollapsed || !m.canDo
        primaryBtn.frame = NSRect(x: 21, y: 240, width: m.canDo ? 190 : 310, height: 42)
        primaryBtn.title = m.canDo ? "✓  做完这一步" : "查看日程"
        primaryBtn.setAccessibilityLabel(primaryBtn.title)

        keepVisible()
        canvasView.needsDisplay = true
    }

    private func defaultTopRightOrigin(height: CGFloat) -> NSPoint {
        let area = (NSScreen.main ?? NSScreen.screens.first)?.visibleFrame ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        return NSPoint(x: area.maxX - noteWidth - 20, y: area.maxY - height - 22)
    }

    private func keepVisible() {
        let area = (screen ?? NSScreen.main ?? NSScreen.screens.first)?.visibleFrame
            ?? NSRect(x: 0, y: 0, width: 1280, height: 800)
        let clampedX = max(area.minX + 6, min(frame.minX, area.maxX - frame.width - 6))
        let clampedY = max(area.minY + 6, min(frame.minY, area.maxY - frame.height - 6))
        if abs(clampedX - frame.minX) > 0.5 || abs(clampedY - frame.minY) > 0.5 {
            setFrameOrigin(NSPoint(x: clampedX, y: clampedY))
        }
    }

    private func loadSavedLayout() {
        guard let data = try? Data(contentsOf: XiaobuPaths.noteLayoutFile),
              let saved = try? JSONDecoder().decode(NoteLayoutState.self, from: data) else {
            return
        }
        isPinned = saved.pinned
        isCollapsed = saved.collapsed
        if let top = saved.topY {
            savedTopAnchor = (x: CGFloat(saved.x), topY: CGFloat(top))
        } else if let legacyBottomY = saved.y {
            let approxH: CGFloat = saved.collapsed ? 95 : 306
            savedTopAnchor = (x: CGFloat(saved.x), topY: CGFloat(legacyBottomY) + approxH)
        }
    }

    private func saveLayout() {
        guard hasPlaced else { return }
        let state = NoteLayoutState(
            x: Double(frame.minX),
            topY: Double(frame.maxY),
            y: Double(frame.minY),
            pinned: isPinned,
            collapsed: isCollapsed
        )
        if let data = try? JSONEncoder().encode(state) {
            try? data.write(to: XiaobuPaths.noteLayoutFile, options: .atomic)
        }
    }

    func windowDidMove(_ notification: Notification) {
        keepVisible()
        saveLayout()
    }

    @objc private func togglePin() {
        isPinned.toggle()
        layoutNote()
        saveLayout()
    }

    @objc private func toggleFold() {
        isCollapsed.toggle()
        layoutNote()
        saveLayout()
    }

    @objc private func hideNote() {
        emitAction("hide")
    }

    @objc private func tapPrimary() {
        guard let m = model else { return }
        emitAction(m.canDo ? "done" : "list")
    }

    @objc private func tapSecondary() {
        emitAction("open")
    }

    private func emitAction(_ action: String) {
        if action == "done" {
            let now = Date()
            if now.timeIntervalSince(lastDoneTap) < NSEvent.doubleClickInterval { return }
            lastDoneTap = now
        }
        guard let m = model else { return }
        onCommand?("\(action):\(m.id):\(m.index)")
    }
}

private final class DeskNoteCanvasView: NSView {
    override var isFlipped: Bool { true }
    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

    var model: NoteContent?
    var palette: DesktopPalette = DesktopPalette.forSkin("skylight")
    var duckImage: NSImage = DesktopPalette.duckTileImage(size: 68, skin: "skylight")
    var isCollapsed: Bool = false

    private var cheerTimer: Timer?
    private var cheerStart: Date = .distantPast
    private var cheerVariant: Int = 0

    func cheer(variant: Int) {
        cheerVariant = variant
        cheerStart = Date()
        cheerTimer?.invalidate()
        cheerTimer = Timer.scheduledTimer(withTimeInterval: 1.0 / 32.0, repeats: true) { [weak self] t in
            guard let self else { t.invalidate(); return }
            if Date().timeIntervalSince(self.cheerStart) >= 1.26 || self.window?.isVisible != true {
                t.invalidate()
                self.cheerTimer = nil
            }
            self.setNeedsDisplay(NSRect(x: 0, y: 0, width: 84, height: 64))
        }
        setNeedsDisplay(NSRect(x: 0, y: 0, width: 84, height: 64))
    }

    deinit {
        cheerTimer?.invalidate()
    }

    override func mouseDown(with event: NSEvent) {
        let pt = convert(event.locationInWindow, from: nil)
        for sub in subviews where !sub.isHidden && sub.frame.contains(pt) {
            return
        }
        window?.performDrag(with: event)
    }

    private func drawText(
        _ text: String,
        rect: NSRect,
        size: CGFloat,
        weight: NSFont.Weight = .regular,
        color: NSColor,
        wrap: Bool = false
    ) {
        guard !text.isEmpty else { return }
        let para = NSMutableParagraphStyle()
        para.lineBreakMode = wrap ? .byWordWrapping : .byTruncatingTail
        para.alignment = .left
        let attrs: [NSAttributedString.Key: Any] = [
            .font: DesktopPalette.uiFont(size: size, weight: weight),
            .foregroundColor: color,
            .paragraphStyle: para
        ]
        if wrap {
            (text as NSString).draw(with: rect, options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine], attributes: attrs)
        } else {
            let h = (text as NSString).size(withAttributes: attrs).height
            let centered = NSRect(x: rect.minX, y: rect.midY - h / 2.0, width: rect.width, height: h + 2)
            (text as NSString).draw(in: centered, withAttributes: attrs)
        }
    }

    private func drawRule(y: CGFloat) {
        palette.line.setStroke()
        let path = NSBezierPath()
        path.move(to: NSPoint(x: 21, y: y))
        path.line(to: NSPoint(x: 331, y: y))
        path.lineWidth = 1.0
        path.stroke()
    }

    private func drawDuck() {
        guard let ctx = NSGraphicsContext.current?.cgContext else { return }
        let baseRect = NSRect(x: 17, y: 11, width: 34, height: 34)
        guard cheerTimer != nil else {
            duckImage.draw(in: baseRect)
            return
        }
        let elapsed = Date().timeIntervalSince(cheerStart)
        let t = min(1.0, max(0.0, elapsed / 1.25))
        let env = exp(-4.2 * t)
        let wave = sin(t * .pi * (cheerVariant % 2 == 0 ? 6.0 : 8.0))
        let hop = max(0.0, sin(t * .pi * 3.0)) * env * (cheerVariant % 3 == 1 ? 8.0 : 5.0)
        let sy = max(0.86, min(1.16, 1.0 + 0.12 * cos(t * .pi * 6.0) * env))
        let sx = 1.0 / sy

        ctx.saveGState()
        ctx.translateBy(x: CGFloat(34.0 + wave * env * 3.0), y: CGFloat(45.0 - hop))
        ctx.rotate(by: CGFloat(wave * env * 10.0 * .pi / 180.0))
        ctx.scaleBy(x: CGFloat(sx), y: CGFloat(sy))
        duckImage.draw(in: NSRect(x: -17, y: -34, width: 34, height: 34))
        ctx.restoreGState()

        let k = sin(.pi * t)
        for i in 0..<8 {
            let angle = Double(i) * (.pi / 4.0) + t * 1.1
            let dist = 15.0 + 12.0 * t
            let x = 34.0 + cos(angle) * dist
            let y = 28.0 + sin(angle) * dist - t * t * 5.0
            let r = Double((i % 2) + 1) * k * 1.35
            let dotRect = NSRect(x: x - r, y: y - r, width: r * 2, height: r * 2)
            (i % 2 == 0 ? palette.status : palette.accent).setFill()
            NSBezierPath(ovalIn: dotRect).fill()
        }
    }

    override func draw(_ dirtyRect: NSRect) {
        palette.tintFill.setFill()
        NSBezierPath(roundedRect: bounds, xRadius: 18, yRadius: 18).fill()

        // Outer subtle border + inner specular rim
        let outer = NSBezierPath(roundedRect: bounds.insetBy(dx: 0.5, dy: 0.5), xRadius: 18, yRadius: 18)
        palette.line.setStroke()
        outer.lineWidth = 1.0
        outer.stroke()

        let inner = NSBezierPath(roundedRect: bounds.insetBy(dx: 1.5, dy: 1.5), xRadius: 17, yRadius: 17)
        palette.rim.setStroke()
        inner.lineWidth = 1.0
        inner.stroke()

        guard let m = model else { return }

        drawDuck()
        drawText("小步便签", rect: NSRect(x: 58, y: 7, width: 136, height: 24), size: 15, weight: .bold, color: palette.ink)
        drawText(m.date, rect: NSRect(x: 58, y: 29, width: 148, height: 19), size: 11, color: palette.muted)

        if isCollapsed {
            drawText(m.step, rect: NSRect(x: 21, y: 54, width: 310, height: 30), size: 15, weight: .semibold, color: palette.ink)
            return
        }

        drawRule(y: 57)
        drawText(m.label, rect: NSRect(x: 22, y: 69, width: 194, height: 22), size: 12, weight: .semibold, color: palette.accent)
        drawText(m.when, rect: NSRect(x: 224, y: 69, width: 110, height: 22), size: 12, color: palette.muted)
        drawText(m.title, rect: NSRect(x: 21, y: 95, width: 310, height: 36), size: 20, weight: .bold, color: palette.ink)
        drawText(m.step, rect: NSRect(x: 22, y: 139, width: 308, height: 56), size: 15.5, color: palette.ink, wrap: true)

        if m.count > 0 {
            drawText(m.status, rect: NSRect(x: 22, y: 199, width: 100, height: 24), size: 12, weight: .semibold, color: palette.status)
            drawText("第 \(m.index) / \(m.count) 步", rect: NSRect(x: 246, y: 199, width: 88, height: 24), size: 12, color: palette.muted)
            let track = NSRect(x: 117, y: 209, width: 119, height: 4)
            palette.line.setFill()
            NSBezierPath(roundedRect: track, xRadius: 2, yRadius: 2).fill()

            let ratio = max(0, min(1, CGFloat(m.index - 1) / CGFloat(max(1, m.count))))
            if ratio > 0 {
                let fill = NSRect(x: 117, y: 209, width: 119 * ratio, height: 4)
                palette.status.setFill()
                NSBezierPath(roundedRect: fill, xRadius: 2, yRadius: 2).fill()
            }
        }

        if !m.rows.isEmpty {
            drawRule(y: 302)
            drawText("接下来", rect: NSRect(x: 22, y: 311, width: 107, height: 24), size: 12, weight: .semibold, color: palette.muted)
            drawText("今日已完成  \(m.counter)", rect: NSRect(x: 210, y: 311, width: 124, height: 24), size: 12, color: palette.muted)
            for (i, row) in m.rows.enumerated() {
                let dotRect = NSRect(x: 24, y: CGFloat(351 + i * 30), width: 6, height: 6)
                palette.accent.setFill()
                NSBezierPath(ovalIn: dotRect).fill()
                drawText(row, rect: NSRect(x: 40, y: CGFloat(340 + i * 30), width: 290, height: 28), size: 13, color: palette.ink)
            }
        }
    }
}
