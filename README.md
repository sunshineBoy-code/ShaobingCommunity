<div align="center">

<img src="./build/icon.png" alt="烧饼社区 Logo" width="96" height="96" />

# 烧饼社区 · ShaobingCommunity

**面向 [linux.sb](https://linux.sb/)（烧饼社区）的高颜值桌面客户端**

基于 **Electron + Vue 3 + Tailwind CSS + PureSB 主题引擎** 全新重构

![Version](https://img.shields.io/badge/version-1.0.4-f59e0b?style=flat-square)
![Platform](https://img.shields.io/badge/platform-Windows%20x64-0078d4?style=flat-square)
![Stack](https://img.shields.io/badge/stack-Electron%20%2B%20Vue%203%20%2B%20Tailwind-42b883?style=flat-square)
![Themes](https://img.shields.io/badge/themes-PureSB%206%2B1-818cf8?style=flat-square)

</div>

---

## ✨ 核心特性

### 1. 原生感三栏工作台
- **左侧极简导航栏**：集成全部 11 个社区板块（全部、错误地方、技术交流、资源分享、福利放送、求助问答、深度思考、我要推广、社区治理、社区公告、大禹治水）、一键发布新帖，以及可折叠极简图标模式。
- **「我的空间」悬浮分组面板**：高频 3 项（我的通知实时未读角标 / 我的私信 / 我的收藏）常驻左栏，点击 **「全部空间 (19)」** 弹出毛玻璃分组面板（支持实时关键词搜索），动态同步原站全部 19 项个人功能。
- **纯净帖子流 + 右屏联动**：中栏剔除原站重复顶栏、侧边栏与广告干扰，顶部提供原生排序 Tab（新评论 / 新帖子 / 精华 / 热议 / 抽奖 / 发卡 / 红包 / 关注 / 优选 / 足迹）与屏蔽设置；点帖子自动在右侧多标签打开，不丢列表位置。
- **多标签无刷新阅读器**：支持多帖并行阅读与标签保活，右键标签栏支持 **关闭当前 / 关闭左侧 / 关闭右侧 / 关闭其他 / 关闭所有 / 刷新 / 复制链接**。

### 2. 内置 PureSB 全套主题（原生 + 6 套高颜值皮肤）
深度集成 [PureSB](https://github.com/sunshineBoy-code/PureSB) 主题引擎，软件外壳与社区页面实时同步无刷新换肤：

| 主题皮肤 | 视觉风格 | 深浅色支持 |
| --- | --- | --- |
| **原生主题** | `linux.sb` 原汁原味默认外观 | 浅色 / 深色 |
| **Apple 极简** | 清透毛玻璃、柔和圆角卡片与苹果蓝点缀 | 浅色 / 深色 |
| **纸墨护眼** | 米白宣纸画布 + 朱砂暖红点缀，长文护眼 | 浅色 / 暗褐夜读 |
| **新粗野潮玩** | 烧饼暖黄撞色 + 硬朗描边风格 | 亮黄 / 赛博暗黑 |
| **莫兰迪 M3** | 鼠尾草灰绿 + 柔和松林绿圆润卡片 | 浅苔 / 深苔 |
| **极客暗黑** | 深邃碳黑 + 靛紫极光 1px 锋利描边 | 纯正暗黑 |
| **VS Code 终端** | Catppuccin Mocha 暗紫 + 冰蓝薄荷绿 | 纯正暗黑 |

### 3. 实用桌面增强
- **全局老板键（支持自定义）**：默认 **`Alt+Q`** 一键瞬间隐藏窗口与任务栏图标并自动静音，再按一次立即恢复；支持在设置面板中自由录制任意组合键或 `F1–F12`，配合右下角系统托盘图标随时恢复。
- **账号无缝同步**：页内登录自动共享持久化 Session（`persist:linuxsb`），登录后左上角自动切换为你的社区头像与在线状态指示灯。
- **窗口置顶 & 坐标记忆**：左下角一键置顶窗口，自动记住上次退出时的窗口尺寸与位置。
- **内置自动更新（`electron-updater`）**：启动后静默检查 GitHub Releases 新版本，也支持左下角手动检查、实时进度下载与一键重启安装。

---

## 📦 下载与安装

前往本仓库的 [Releases 页面](https://github.com/sunshineBoy-code/ShaobingCommunity/releases) 下载最新 Windows 安装包：
- `Shaobing-Community-<version>-Setup.exe` — 双击即可安装，支持自选安装目录与创建桌面快捷方式。
- > 首次安装若 Windows SmartScreen 弹出「Windows 已保护你的电脑」（因开源软件未购置商业签名证书），点击 **「更多信息」→「仍要运行」** 即可正常安装。

---

## 🛠️ 技术栈

| 层级 | 技术选型 |
| --- | --- |
| 桌面容器 | Electron 33 + `electron-vite` + `electron-builder` (NSIS) |
| 前端框架 | Vue 3 (`<script setup>`) + TypeScript + Pinia |
| 样式与图标 | Tailwind CSS + `lucide-vue-next` + PureSB 主题引擎 |
| 自动更新 | `electron-updater` + GitHub Releases + GitHub Actions |

---

## 🚀 本地开发与打包

```powershell
# 1. 安装依赖（国内建议配置 Electron 镜像）
$env:ELECTRON_MIRROR="https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"
npm install

# 2. 启动开发调试（热更新）
npm run dev

# 3. 类型检查
npm run typecheck

# 4. 打包 Windows .exe 安装包（产物输出在 dist/）
$env:CSC_IDENTITY_AUTO_DISCOVERY="false"
npm run build:win
```

---

## 🔄 自动发布流水线（GitHub Actions）

项目已内置 [`.github/workflows/release.yml`](.github/workflows/release.yml)：
1. 通过 PR 更新 `package.json` 中的 `version` 并合并到受保护的 `main` 分支；
2. 推送对应版本 Tag（如 `v0.1.2`），或在 **Actions → Build & Release Windows Installer** 手动触发；
3. Actions 会自动在 `windows-latest` 环境编译、打包并发布 `.exe`、`.blockmap` 和 `latest.yml` 至 GitHub Releases，所有已安装客户端即可自动检测并更新。
