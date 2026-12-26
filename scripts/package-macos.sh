#!/usr/bin/env bash
set -euo pipefail

# Build & package Xiaobu Clear for macOS (Universal arm64 + x86_64 .app, .dmg, and xiaobu CLI).
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

VERSION="${XIAOBU_VERSION:-2.0.0}"
BUILD_NUM="${XIAOBU_BUILD:-200}"
ARCH_MODE="${XIAOBU_ARCH:-universal}"   # universal | native
SIGN_ID="${CODESIGN_IDENTITY:--}"       # "-" = ad-hoc sign; pass Developer ID Application for notarization
OUT_DIR="$ROOT_DIR/dist"
APP_NAME="小步.app"
APP_BUNDLE="$OUT_DIR/$APP_NAME"
DMG_PATH="$OUT_DIR/小步-清透版-${VERSION}-macOS.dmg"
ZIP_PATH="$OUT_DIR/小步-清透版-${VERSION}-macOS-app.zip"
CLI_TAR="$OUT_DIR/xiaobu-cli-${VERSION}-macOS.tar.gz"

echo "==> [1/6] Building offline single-file HTML frontend..."
node "$ROOT_DIR/web/build.mjs"

echo "==> [2/6] Compiling SwiftPM targets (mode: $ARCH_MODE)..."
rm -rf "$OUT_DIR"
mkdir -p "$OUT_DIR"

if [[ "$ARCH_MODE" == "universal" ]]; then
  swift build -c release --arch arm64 --arch x86_64
  BIN_DIR="$(swift build -c release --arch arm64 --arch x86_64 --show-bin-path)"
else
  swift build -c release
  BIN_DIR="$(swift build -c release --show-bin-path)"
fi

APP_BIN="$BIN_DIR/XiaobuApp"
CLI_BIN="$BIN_DIR/xiaobu"

if [[ ! -x "$APP_BIN" || ! -x "$CLI_BIN" ]]; then
  echo "Error: compiled binaries not found in $BIN_DIR" >&2
  exit 1
fi

echo "==> [3/6] Generating Retina AppIcon.icns..."
ICNS_PATH="$OUT_DIR/AppIcon.icns"
bash "$ROOT_DIR/resources/generate-icns.sh" "$ICNS_PATH"

echo "==> [4/6] Assembling $APP_NAME bundle..."
mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources"
cp "$APP_BIN" "$APP_BUNDLE/Contents/MacOS/XiaobuApp"
cp "$CLI_BIN" "$APP_BUNDLE/Contents/MacOS/xiaobu"
chmod +x "$APP_BUNDLE/Contents/MacOS/XiaobuApp" "$APP_BUNDLE/Contents/MacOS/xiaobu"

cp "$ROOT_DIR/web/dist/ui.html" "$APP_BUNDLE/Contents/Resources/ui.html"
cp "$ICNS_PATH" "$APP_BUNDLE/Contents/Resources/AppIcon.icns"

sed -e "s/__VERSION__/${VERSION}/g" -e "s/__BUILD__/${BUILD_NUM}/g" \
  "$ROOT_DIR/resources/Info.plist.template" > "$APP_BUNDLE/Contents/Info.plist"

echo -n "APPL????" > "$APP_BUNDLE/Contents/PkgInfo"

echo "==> [5/6] Signing bundle (identity: $SIGN_ID)..."
if [[ "$SIGN_ID" == "-" ]]; then
  codesign --force --sign - "$APP_BUNDLE/Contents/MacOS/xiaobu"
  codesign --force --sign - "$APP_BUNDLE"
else
  codesign --force --options runtime --timestamp --sign "$SIGN_ID" "$APP_BUNDLE/Contents/MacOS/xiaobu"
  codesign --force --options runtime --timestamp --sign "$SIGN_ID" "$APP_BUNDLE"
fi
codesign --verify --deep --strict "$APP_BUNDLE"

echo "==> [6/6] Creating DMG, App ZIP, and standalone CLI archive..."
DMG_STAGE="$OUT_DIR/dmg-stage"
mkdir -p "$DMG_STAGE"
cp -R "$APP_BUNDLE" "$DMG_STAGE/$APP_NAME"
ln -s /Applications "$DMG_STAGE/Applications"
cp "$ROOT_DIR/scripts/install-cli.sh" "$DMG_STAGE/安装命令行工具 xiaobu.command"
chmod +x "$DMG_STAGE/安装命令行工具 xiaobu.command"
cp "$ROOT_DIR/计划示例.json" "$DMG_STAGE/计划示例.json"

cat > "$DMG_STAGE/安装说明.txt" <<'EOF'
小步 · 清透版 (macOS)

1. 将「小步.app」拖入右侧「Applications（应用程序）」文件夹即可完成安装。
2. 若首次打开提示来自未识别开发者：请在「应用程序」中按住 Control 键单击「小步.app」-> 选择「打开」，或在「系统设置 -> 隐私与安全性」中点击「仍要打开」。
3. 若需让本机 AI 智能体通过命令行安排日程，请双击「安装命令行工具 xiaobu.command」，之后即可在终端直接运行 `xiaobu help`。
4. 数据保存在 ~/Library/Application Support/XiaobuClear/steps.json，导出 JSON 与 Windows 清透版 100% 互通。
EOF

for attempt in 1 2 3; do
  if hdiutil create -volname "小步 · 清透版" -srcfolder "$DMG_STAGE" -ov -format UDZO "$DMG_PATH"; then
    break
  fi
  if [[ "$attempt" -eq 3 ]]; then
    echo "Error: hdiutil create failed after 3 attempts" >&2
    exit 1
  fi
  echo "hdiutil busy, retrying ($attempt/3)..."
  sleep 3
done

ditto -c -k --sequesterRsrc --keepParent "$APP_BUNDLE" "$ZIP_PATH"

CLI_STAGE="$OUT_DIR/cli-stage"
mkdir -p "$CLI_STAGE"
cp "$CLI_BIN" "$CLI_STAGE/xiaobu"
chmod +x "$CLI_STAGE/xiaobu"
cp "$ROOT_DIR/计划示例.json" "$CLI_STAGE/计划示例.json"
tar -czf "$CLI_TAR" -C "$CLI_STAGE" .

rm -rf "$DMG_STAGE" "$CLI_STAGE" "$ICNS_PATH"

echo "Done! Artifacts:"
ls -lh "$DMG_PATH" "$ZIP_PATH" "$CLI_TAR"
