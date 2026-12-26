#!/usr/bin/env bash
set -euo pipefail

# Render a crisp 1024x1024 vector Xiaobu Clear Duck icon using macOS CoreGraphics + iconutil.
OUT_ICNS="${1:-AppIcon.icns}"
WORK_DIR="$(mktemp -d)"
trap 'rm -rf "$WORK_DIR"' EXIT

BASE_PNG="$WORK_DIR/icon_1024.png"
ICONSET="$WORK_DIR/AppIcon.iconset"
mkdir -p "$ICONSET"

swift - "$BASE_PNG" <<'SWIFT'
import AppKit
import Foundation

let outPath = CommandLine.arguments[1]
let size: CGFloat = 1024

func hex(_ v: UInt32, _ a: CGFloat = 1.0) -> CGColor {
    NSColor(
        srgbRed: CGFloat((v >> 16) & 0xFF) / 255.0,
        green: CGFloat((v >> 8) & 0xFF) / 255.0,
        blue: CGFloat(v & 0xFF) / 255.0,
        alpha: a
    ).cgColor
}

guard let rep = NSBitmapImageRep(
    bitmapDataPlanes: nil,
    pixelsWide: Int(size),
    pixelsHigh: Int(size),
    bitsPerSample: 8,
    samplesPerPixel: 4,
    hasAlpha: true,
    isPlanar: false,
    colorSpaceName: .deviceRGB,
    bytesPerRow: 0,
    bitsPerPixel: 0
) else { exit(1) }

NSGraphicsContext.saveGraphicsState()
NSGraphicsContext.current = NSGraphicsContext(bitmapImageRep: rep)
guard let ctx = NSGraphicsContext.current?.cgContext else { exit(1) }

let s = size / 64.0
ctx.translateBy(x: 0, y: size)
ctx.scaleBy(x: s, y: -s)
ctx.setLineJoin(.round)
ctx.setLineCap(.round)

// macOS Big Sur+ squircle-like outer padding (inset 5.5pt in 64pt grid)
let tileRect = CGRect(x: 5.5, y: 5.5, width: 53, height: 53)
let tilePath = CGPath(roundedRect: tileRect, cornerWidth: 12.8, cornerHeight: 12.8, transform: nil)

ctx.saveGState()
ctx.addPath(tilePath)
ctx.clip()

let colors = [hex(0xEDF4FC), hex(0xF8FBFE), hex(0xE1EEF9)] as CFArray
if let grad = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: colors, locations: [0, 0.55, 1]) {
    ctx.drawLinearGradient(grad, start: CGPoint(x: 6, y: 6), end: CGPoint(x: 58, y: 58), options: [])
}
ctx.restoreGState()

ctx.addPath(tilePath)
ctx.setStrokeColor(hex(0x9EC4EA))
ctx.setLineWidth(1.6)
ctx.strokePath()

let strokeCol = hex(0x28425B)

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
ctx.setFillColor(hex(0xFFFFFF))
ctx.fillPath()
ctx.addPath(body)
ctx.setStrokeColor(strokeCol)
ctx.setLineWidth(2.4)
ctx.strokePath()

let bill = CGMutablePath()
bill.move(to: CGPoint(x: 50.8, y: 25))
bill.addQuadCurve(to: CGPoint(x: 56.2, y: 28.2), control: CGPoint(x: 51.8, y: 27.2))
bill.addCurve(to: CGPoint(x: 46.7, y: 31.4), control1: CGPoint(x: 59.2, y: 29.6), control2: CGPoint(x: 53.0, y: 33.8))
bill.addQuadCurve(to: CGPoint(x: 50.8, y: 25), control: CGPoint(x: 44.5, y: 29.9))
bill.closeSubpath()
ctx.addPath(bill)
ctx.setFillColor(hex(0xF0A548))
ctx.fillPath()
ctx.addPath(bill)
ctx.setStrokeColor(strokeCol)
ctx.setLineWidth(2.1)
ctx.strokePath()

let scarf = CGMutablePath()
scarf.move(to: CGPoint(x: 21, y: 35))
scarf.addQuadCurve(to: CGPoint(x: 45, y: 38.2), control: CGPoint(x: 31, y: 40))
scarf.addLine(to: CGPoint(x: 44.2, y: 44.6))
scarf.addQuadCurve(to: CGPoint(x: 19.4, y: 40.6), control: CGPoint(x: 32.2, y: 47.0))
scarf.closeSubpath()
ctx.addPath(scarf)
ctx.setFillColor(hex(0x3B8CE2))
ctx.fillPath()
ctx.addPath(scarf)
ctx.setStrokeColor(strokeCol)
ctx.setLineWidth(2.1)
ctx.strokePath()

ctx.setFillColor(hex(0x223648))
ctx.fillEllipse(in: CGRect(x: 38.2, y: 21.2, width: 4.6, height: 5.6))

ctx.setFillColor(hex(0xF5B4A0, 0.85))
ctx.fillEllipse(in: CGRect(x: 31.0, y: 27.3, width: 8.4, height: 4.4))

NSGraphicsContext.restoreGraphicsState()

guard let png = rep.representation(using: .png, properties: [:]) else { exit(1) }
try png.write(to: URL(fileURLWithPath: outPath))
SWIFT

for sz in 16 32 128 256 512; do
  double=$((sz * 2))
  sips -z "$sz" "$sz" "$BASE_PNG" --out "$ICONSET/icon_${sz}x${sz}.png" >/dev/null
  sips -z "$double" "$double" "$BASE_PNG" --out "$ICONSET/icon_${sz}x${sz}@2x.png" >/dev/null
done

mkdir -p "$(dirname "$OUT_ICNS")"
iconutil -c icns "$ICONSET" -o "$OUT_ICNS"
echo "Generated $OUT_ICNS"
