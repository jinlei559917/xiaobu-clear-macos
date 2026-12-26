#!/usr/bin/env bash
set -euo pipefail

# Install `xiaobu` symlink into PATH pointing to installed Xiaobu.app/Contents/MacOS/xiaobu.
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
APP_CANDIDATES=(
  "/Applications/小步.app/Contents/MacOS/xiaobu"
  "$HOME/Applications/小步.app/Contents/MacOS/xiaobu"
)
# Only use sibling app if not running directly inside a mounted DMG (/Volumes/...)
if [[ "$SCRIPT_DIR" != /Volumes/* ]]; then
  APP_CANDIDATES+=("$SCRIPT_DIR/小步.app/Contents/MacOS/xiaobu")
fi

SOURCE_BIN=""
for p in "${APP_CANDIDATES[@]}"; do
  if [[ -x "$p" ]]; then
    SOURCE_BIN="$p"
    break
  fi
done

if [[ -z "$SOURCE_BIN" ]]; then
  echo "未找到已安装的「小步.app」。"
  echo "请先将「小步.app」拖入「Applications（应用程序）」文件夹，再双击本脚本完成安装。"
  exit 1
fi

if [[ -d "/opt/homebrew/bin" && -w "/opt/homebrew/bin" ]]; then
  TARGET="/opt/homebrew/bin/xiaobu"
  ln -sf "$SOURCE_BIN" "$TARGET"
  echo "已安装命令：$TARGET -> $SOURCE_BIN"
elif [[ -d "/usr/local/bin" && -w "/usr/local/bin" ]]; then
  TARGET="/usr/local/bin/xiaobu"
  ln -sf "$SOURCE_BIN" "$TARGET"
  echo "已安装命令：$TARGET -> $SOURCE_BIN"
else
  mkdir -p "$HOME/.local/bin"
  TARGET="$HOME/.local/bin/xiaobu"
  ln -sf "$SOURCE_BIN" "$TARGET"
  echo "已安装命令：$TARGET -> $SOURCE_BIN"
  if [[ ":$PATH:" != *":$HOME/.local/bin:"* ]]; then
    echo "提示：请将下面一行加入 ~/.zshrc 后重启终端："
    echo '  export PATH="$HOME/.local/bin:$PATH"'
  fi
fi

echo "验证运行 xiaobu help："
"$TARGET" help | head -c 260
echo ""
