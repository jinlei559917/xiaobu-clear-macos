# 小步 · 清透版 (macOS 原生桌面端 v2.0)

> **一次只做一件小事** —— 基于 `app-craft-clear`（V5C 表镜无色切割液态玻璃 × 双玻璃分层）与原生 **Swift (AppKit + WKWebView + SwiftPM)** 构建的 macOS 桌面应用。与 Windows 清透版共享同一套前端逻辑与 **100% 互通的 JSON 数据协议**。

---

## 一、核心特性（与 Windows 清透版 1:1 对齐）

- **100% 离线运行**：通过 `WKURLSchemeHandler` 提供 `xiaobu://app/` 离线源，拦截所有外部网络请求；数据原子落盘至 `~/Library/Application Support/XiaobuClear/steps.json`。
- **macOS 原生融合标题栏**：系统左侧红绿灯自然融入清透顶栏，侧栏顶部与紧凑小窗自动留出避让空间；支持顶栏空白处原生拖拽、双击缩放、完整 `⌘C / ⌘V / ⌘A / ⌘Z / ⌘K / ⌘W / ⌘Q` 快捷键与原生导出/导入面板。
- **顶部菜单栏常驻图标（`NSStatusItem`）**：有今日待提醒日程或开启桌面便签时，关闭主窗口自动退居顶部菜单栏继续后台值守，可随时一键打开主窗、查看今日日程、显示桌面便签或完全退出。
- **原生浮动桌面便签（`DeskNotePanel`）**：无焦点 `NSPanel` + `NSVisualEffectView` 真实毛玻璃纸面，随 4 套主题（晴雾 / 暖晨 / 海玻璃 / 深色）实时变色，支持置顶切换、折叠展开、跨桌面伴随、位置记忆、一键完成当前步与小步鸭 6 支欢呼动效。
- **双保险到点提醒**：屏幕右上角弹出不抢焦点的清透毛玻璃柔提醒卡片（一键「去做 / 10 分钟后 / 跳过 / 还有 N 件」），同时在 `.app` Bundle 环境下联动 macOS 系统通知中心（`UNUserNotificationCenter`），免受未签名权限或勿扰折叠干扰。
- **三态登录项（`LaunchAgent`）**：通过 `~/Library/LaunchAgents/com.xiaobu.clear.plist` 完整实现「关闭 / 仅待提醒日程后台恢复（`--resume-day-plan`）/ 每次登录打开（`--open-on-login`）」。
- **本机 `xiaobu` CLI（智能体协作）**：基于仅当前用户可读写（`0600`）的 Unix Domain Socket + 4 字节小端帧协议，1:1 兼容 `help / check / apply / list / projects / next / move / done / skip / note / open`，主程序未运行时自动 `open -g -j` 静默拉起。

---

## 二、目录结构

```text
小步清透版_macOS版/
├── Package.swift                      # SwiftPM 5.9+ 工程（零第三方依赖，Xcode 可直接打开）
├── Sources/
│   ├── XiaobuCore/                    # 共享路径常量与 Unix Domain Socket 4B 帧协议
│   ├── XiaobuApp/                     # AppKit + WKWebView 原生宿主（主窗、便签、提醒、菜单栏、IPC）
│   └── XiaobuCLI/                     # 本机 `xiaobu` 命令行工具
├── web/
│   ├── src/                           # 自包含清透版前端源码（含 macOS 适配与 4 项 P2 优化）
│   └── build.mjs                      # 零依赖离线单文件构建器
├── resources/
│   ├── Info.plist.template            # macOS App Bundle 描述模板
│   └── generate-icns.sh               # 自动用 CoreGraphics + iconutil 生成 Retina AppIcon.icns
├── scripts/
│   ├── package-macos.sh               # 一键编译 Universal (arm64 + x86_64) .app / .dmg / CLI 包
│   ├── install-cli.sh                 # 将 xiaobu 软链至 /usr/local/bin 或 ~/.local/bin
│   ├── sync-from-windows.mjs          # 从同级 Windows 版同步纯逻辑模块（可选）
│   └── verify-project.mjs             # 跨平台静态与契约校验脚本
├── .github/workflows/build-macos.yml  # GitHub Actions 云端一键构建工作流
├── 小步_清透版_离线网页.html           # 同步生成的独立离线网页版
└── 计划示例.json                       # 智能体排程 JSON 示例
```

---

## 三、在 Windows 上通过 GitHub Actions 云端一键出 `.dmg / .app`

无需自备 Mac，3 步即可在云端生成 Apple Silicon (M1–M4) + Intel 双架构 Universal 安装包：

1. **推送本目录到 GitHub 仓库**（私有或公开均可）：
   ```bash
   cd 小步清透版_macOS版
   git init
   git add .
   git commit -m "feat: Xiaobu Clear macOS native app"
   git branch -M main
   git remote add origin https://github.com/<你的用户名>/<仓库名>.git
   git push -u origin main
   ```
2. **手动触发构建**（或直接推 Tag）：
   - 打开仓库页 → **Actions** → 选择 **Build Xiaobu Clear macOS** → 点击 **Run workflow**（默认构建 `2.0.0` Universal 包）；
   - 或在本地执行 `git tag v2.0.0 && git push origin v2.0.0`，自动编译并创建 GitHub Release。
3. **下载成品**：
   - 在 Workflow Run 的 **Artifacts**（或 **Releases**）中下载：
     - `小步-清透版-2.0.0-macOS.dmg`（拖入「应用程序」即用，内含 `安装命令行工具 xiaobu.command`）
     - `小步-清透版-2.0.0-macOS-app.zip`
     - `xiaobu-cli-2.0.0-macOS.tar.gz`

> 如持有 Apple Developer ID 证书，可在仓库 Secrets 中配置 `MACOS_SIGN_IDENTITY` 进行正式签名；未配置时自动执行 Ad-hoc 签名，首次在 Mac 打开时按住 Control 键单击 `小步.app` → 选择「打开」即可放行。

---

## 四、在 Mac 本机编译或用 Xcode 调试

- **直接用 Xcode 打开**：在 Mac 上双击或在终端运行 `open Package.swift`，无需维护手写 `.xcodeproj`。
- **一键打包 `.app` 与 `.dmg`**：
  ```bash
  node web/build.mjs
  bash scripts/package-macos.sh
  ```
- **安装 `xiaobu` 命令行工具**：
  ```bash
  bash scripts/install-cli.sh
  xiaobu help
  xiaobu check 计划示例.json
  xiaobu apply 计划示例.json
  ```

---

## 五、与 Windows 清透版的数据互通

- **Windows 数据路径**：`%LOCALAPPDATA%\XiaobuClear\steps.json`
- **macOS 数据路径**：`~/Library/Application Support/XiaobuClear/steps.json`
- 任意一端在「设置与备份 → 导出备份（JSON）」得到的文件，均可在另一端直接「导入备份」无损恢复全部任务、步骤进度、日程、长期项目、足迹留言与外观偏好。
