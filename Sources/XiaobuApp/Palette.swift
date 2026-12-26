import AppKit

/// Clear Skylight & Ethereal Dark native palette matching DeskNote.cs / clear.css V5C.
struct DesktopPalette {
    let isDark: Bool
    let paper: NSColor
    let tintFill: NSColor
    let ink: NSColor
    let accent: NSColor
    let muted: NSColor
    let line: NSColor
    let pill: NSColor
    let pillHover: NSColor
    let button: NSColor
    let buttonHover: NSColor
    let status: NSColor
    let rim: NSColor

    static func hex(_ value: UInt32, alpha: CGFloat = 1.0) -> NSColor {
        let r = CGFloat((value >> 16) & 0xFF) / 255.0
        let g = CGFloat((value >> 8) & 0xFF) / 255.0
        let b = CGFloat(value & 0xFF) / 255.0
        return NSColor(srgbRed: r, green: g, blue: b, alpha: alpha)
    }

    static func forSkin(_ skin: String) -> DesktopPalette {
        switch skin {
        case "dark", "night", "magic":
            return DesktopPalette(
                isDark: true,
                paper: hex(0x161C26),
                tintFill: hex(0x141B25, alpha: 0.72),
                ink: hex(0xF2F5F9),
                accent: hex(0x56AEFF),
                muted: hex(0x98A6B6),
                line: hex(0x2A3648),
                pill: hex(0x222B3A, alpha: 0.88),
                pillHover: hex(0x2B374A, alpha: 0.96),
                button: hex(0x0D6BCE),
                buttonHover: hex(0x1C7CE0),
                status: hex(0x38D29B),
                rim: hex(0xD2E8FC, alpha: 0.16)
            )
        case "warm", "gold", "blossom":
            return DesktopPalette(
                isDark: false,
                paper: hex(0xF7F4EE),
                tintFill: hex(0xFAF7F2, alpha: 0.78),
                ink: hex(0x1E1A16),
                accent: hex(0xB46A1A),
                muted: hex(0x6B6258),
                line: hex(0xE5DED3),
                pill: hex(0xEFEAE1, alpha: 0.92),
                pillHover: hex(0xE6DFD3, alpha: 0.96),
                button: hex(0x0D6BCE),
                buttonHover: hex(0x1876D8),
                status: hex(0x0E825E),
                rim: hex(0xFFFFFF, alpha: 0.88)
            )
        case "seaglass", "coast", "pine":
            return DesktopPalette(
                isDark: false,
                paper: hex(0xEFF6F6),
                tintFill: hex(0xF3FAFA, alpha: 0.78),
                ink: hex(0x132325),
                accent: hex(0x0B7A72),
                muted: hex(0x566B6D),
                line: hex(0xD5E6E5),
                pill: hex(0xE2EFEF, alpha: 0.92),
                pillHover: hex(0xD5E8E8, alpha: 0.96),
                button: hex(0x0B7A72),
                buttonHover: hex(0x108B82),
                status: hex(0x0E825E),
                rim: hex(0xFFFFFF, alpha: 0.88)
            )
        default: // skylight
            return DesktopPalette(
                isDark: false,
                paper: hex(0xF3F6FA),
                tintFill: hex(0xF6F9FD, alpha: 0.78),
                ink: hex(0x141B24),
                accent: hex(0x0D6BCE),
                muted: hex(0x5E6B7B),
                line: hex(0xDCE4EE),
                pill: hex(0xE8EFF7, alpha: 0.92),
                pillHover: hex(0xDCE7F4, alpha: 0.96),
                button: hex(0x0D6BCE),
                buttonHover: hex(0x1876D8),
                status: hex(0x0E825E),
                rim: hex(0xFFFFFF, alpha: 0.88)
            )
        }
    }

    /// Vector-drawn Xiaobu Duck brand tile for native macOS surfaces (DeskNote, Nudge, Dock icon).
    static func duckTileImage(size: CGFloat = 64, skin: String = "skylight") -> NSImage {
        let dark = skin == "dark" || skin == "night" || skin == "magic"
        let scarfHex: UInt32 = (skin == "warm") ? 0xD97E4A : (skin == "seaglass" ? 0x2B9286 : 0x3B8CE2)
        let img = NSImage(size: NSSize(width: size, height: size))
        img.lockFocus()
        defer { img.unlockFocus() }

        guard let ctx = NSGraphicsContext.current?.cgContext else { return img }
        let s = size / 64.0
        ctx.saveGState()
        // Flip to SVG top-down 64x64 coordinate space
        ctx.translateBy(x: 0, y: size)
        ctx.scaleBy(x: s, y: -s)
        ctx.setLineJoin(.round)
        ctx.setLineCap(.round)

        // Rounded glass tile
        let tileRect = CGRect(x: 4, y: 4, width: 56, height: 56)
        let tilePath = CGPath(roundedRect: tileRect, cornerWidth: 16, cornerHeight: 16, transform: nil)
        ctx.addPath(tilePath)
        ctx.setFillColor((dark ? hex(0x1C2838) : hex(0xEDF4FC)).cgColor)
        ctx.fillPath()
        ctx.addPath(tilePath)
        ctx.setStrokeColor((dark ? hex(0x3C5A7A) : hex(0x9EC4EA)).cgColor)
        ctx.setLineWidth(2.0)
        ctx.strokePath()

        let strokeCol = (dark ? hex(0xDCE8F4) : hex(0x28425B)).cgColor

        // Duck silhouette
        let body = CGMutablePath()
        body.move(to: CGPoint(x: 16, y: 44))
        body.addQuadCurve(to: CGPoint(x: 21.5, y: 30), control: CGPoint(x: 22, y: 41.5))
        body.addCurve(to: CGPoint(x: 37, y: 12), control1: CGPoint(x: 21, y: 18), control2: CGPoint(x: 27.5, y: 12))
        body.addCurve(to: CGPoint(x: 51, y: 26.5), control1: CGPoint(x: 45.5, y: 12), control2: CGPoint(x: 51, y: 17.5))
        body.addCurve(to: CGPoint(x: 43.2, y: 41), control1: CGPoint(x: 51, y: 33), control2: CGPoint(x: 44.8, y: 35.7))
        body.addLine(to: CGPoint(x: 42.4, y: 50.2))
        body.addQuadCurve(to: CGPoint(x: 16, y: 44), control: CGPoint(x: 26.5, y: 56))
        body.closeSubpath()
        ctx.addPath(body)
        ctx.setFillColor((dark ? hex(0xE8F0F8) : hex(0xFFFFFF)).cgColor)
        ctx.fillPath()
        ctx.addPath(body)
        ctx.setStrokeColor(strokeCol)
        ctx.setLineWidth(2.6)
        ctx.strokePath()

        // Bill
        let bill = CGMutablePath()
        bill.move(to: CGPoint(x: 50.8, y: 25))
        bill.addQuadCurve(to: CGPoint(x: 56.2, y: 28.2), control: CGPoint(x: 51.8, y: 27.2))
        bill.addCurve(to: CGPoint(x: 46.7, y: 31.4), control1: CGPoint(x: 59.2, y: 29.6), control2: CGPoint(x: 53.0, y: 33.8))
        bill.addQuadCurve(to: CGPoint(x: 50.8, y: 25), control: CGPoint(x: 44.5, y: 29.9))
        bill.closeSubpath()
        ctx.addPath(bill)
        ctx.setFillColor(hex(0xF0A548).cgColor)
        ctx.fillPath()
        ctx.addPath(bill)
        ctx.setStrokeColor(strokeCol)
        ctx.setLineWidth(2.2)
        ctx.strokePath()

        // Scarf
        let scarf = CGMutablePath()
        scarf.move(to: CGPoint(x: 21, y: 35))
        scarf.addQuadCurve(to: CGPoint(x: 45, y: 38.2), control: CGPoint(x: 31, y: 40))
        scarf.addLine(to: CGPoint(x: 44.2, y: 44.6))
        scarf.addQuadCurve(to: CGPoint(x: 19.4, y: 40.6), control: CGPoint(x: 32.2, y: 47.0))
        scarf.closeSubpath()
        ctx.addPath(scarf)
        ctx.setFillColor(hex(scarfHex).cgColor)
        ctx.fillPath()
        ctx.addPath(scarf)
        ctx.setStrokeColor(strokeCol)
        ctx.setLineWidth(2.2)
        ctx.strokePath()

        // Eye
        ctx.setFillColor(hex(0x223648).cgColor)
        ctx.fillEllipse(in: CGRect(x: 38.2, y: 21.2, width: 4.6, height: 5.6))

        // Cheek blush
        ctx.setFillColor(hex(0xF5B4A0, alpha: 0.84).cgColor)
        ctx.fillEllipse(in: CGRect(x: 31.0, y: 27.3, width: 8.4, height: 4.4))

        ctx.restoreGState()
        return img
    }

    /// Crisp monochrome template icon for the macOS menu bar (auto-adapts to dark/light menu bar).
    static func statusBarTemplateImage() -> NSImage {
        let size: CGFloat = 18
        let img = NSImage(size: NSSize(width: size, height: size))
        img.lockFocus()
        defer { img.unlockFocus() }
        guard let ctx = NSGraphicsContext.current?.cgContext else { return img }
        let s = size / 64.0
        ctx.saveGState()
        ctx.translateBy(x: 0, y: size)
        ctx.scaleBy(x: s, y: -s)
        ctx.setLineJoin(.round)
        ctx.setLineCap(.round)
        ctx.setStrokeColor(NSColor.black.cgColor)
        ctx.setFillColor(NSColor.black.cgColor)

        let body = CGMutablePath()
        body.move(to: CGPoint(x: 10, y: 47))
        body.addQuadCurve(to: CGPoint(x: 17, y: 30), control: CGPoint(x: 17, y: 43))
        body.addCurve(to: CGPoint(x: 35, y: 9), control1: CGPoint(x: 16, y: 16), control2: CGPoint(x: 24, y: 9))
        body.addCurve(to: CGPoint(x: 51, y: 25), control1: CGPoint(x: 45, y: 9), control2: CGPoint(x: 51, y: 15))
        body.addLine(to: CGPoint(x: 58, y: 28))
        body.addQuadCurve(to: CGPoint(x: 47, y: 34), control: CGPoint(x: 56, y: 34))
        body.addCurve(to: CGPoint(x: 43, y: 52), control1: CGPoint(x: 45, y: 40), control2: CGPoint(x: 44, y: 46))
        body.addQuadCurve(to: CGPoint(x: 10, y: 47), control: CGPoint(x: 26, y: 58))
        body.closeSubpath()

        ctx.addPath(body)
        ctx.setLineWidth(4.5)
        ctx.strokePath()

        ctx.fillEllipse(in: CGRect(x: 35.5, y: 19.5, width: 6.5, height: 6.5))
        ctx.restoreGState()
        img.isTemplate = true
        return img
    }

    static func uiFont(size: CGFloat, weight: NSFont.Weight = .regular) -> NSFont {
        let candidates = weight >= .semibold
            ? ["NotoSansSC-Bold", "NotoSansSC-SemiBold", "SourceHanSansSC-Bold"]
            : ["NotoSansSC-Regular", "NotoSansSC-Medium", "SourceHanSansSC-Regular"]
        for name in candidates {
            if let f = NSFont(name: name, size: size) { return f }
        }
        return NSFont.systemFont(ofSize: size, weight: weight)
    }
}

/// Flipped container view so native AppKit controls share exact top-down coordinates.
final class FlippedView: NSView {
    override var isFlipped: Bool { true }
}

/// Tactile clear-glass styled AppKit button for DeskNote & Nudge popups.
final class ClearNoteButton: NSButton {
    var cornerRadius: CGFloat = 14
    var isPrimaryAction: Bool = false
    var fillColor: NSColor = .controlAccentColor { didSet { needsDisplay = true } }
    var hoverFillColor: NSColor = .controlAccentColor { didSet { needsDisplay = true } }
    var titleTextColor: NSColor = .white { didSet { needsDisplay = true } }
    var rimColor: NSColor = NSColor.white.withAlphaComponent(0.6) { didSet { needsDisplay = true } }
    private var isHovered = false
    private var tracking: NSTrackingArea?

    override init(frame frameRect: NSRect) {
        super.init(frame: frameRect)
        isBordered = false
        bezelStyle = .regularSquare
        setButtonType(.momentaryPushIn)
        focusRingType = .none
    }

    required init?(coder: NSCoder) { fatalError("init(coder:) not supported") }

    override func updateTrackingAreas() {
        super.updateTrackingAreas()
        if let tracking { removeTrackingArea(tracking) }
        let area = NSTrackingArea(
            rect: bounds,
            options: [.mouseEnteredAndExited, .activeAlways, .inVisibleRect],
            owner: self,
            userInfo: nil
        )
        addTrackingArea(area)
        tracking = area
    }

    override func mouseEntered(with event: NSEvent) {
        isHovered = true
        needsDisplay = true
    }

    override func mouseExited(with event: NSEvent) {
        isHovered = false
        needsDisplay = true
    }

    override func draw(_ dirtyRect: NSRect) {
        let pressed = isHighlighted
        let rect = NSRect(x: 0.5, y: pressed ? 1.5 : 0.5, width: bounds.width - 1, height: max(4, bounds.height - 2))
        let path = NSBezierPath(roundedRect: rect, xRadius: cornerRadius, yRadius: cornerRadius)

        var bg = isHovered && !pressed ? hoverFillColor : fillColor
        if pressed {
            bg = bg.blended(withFraction: 0.12, of: .black) ?? bg
        }
        bg.setFill()
        path.fill()

        rimColor.setStroke()
        path.lineWidth = 1.0
        path.stroke()

        let para = NSMutableParagraphStyle()
        para.alignment = .center
        para.lineBreakMode = .byTruncatingTail
        let attrs: [NSAttributedString.Key: Any] = [
            .font: font ?? DesktopPalette.uiFont(size: 13.5, weight: isPrimaryAction ? .semibold : .medium),
            .foregroundColor: titleTextColor,
            .paragraphStyle: para
        ]
        let text = title as NSString
        let textSize = text.size(withAttributes: attrs)
        let textRect = NSRect(
            x: rect.minX + 6,
            y: rect.midY - textSize.height / 2.0 - 0.5,
            width: rect.width - 12,
            height: textSize.height + 2
        )
        text.draw(in: textRect, withAttributes: attrs)
    }
}
