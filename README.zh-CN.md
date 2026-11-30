# Musicly

[English](./README.md) · 简体中文

[![CI](https://github.com/kms413/musicly/actions/workflows/ci.yml/badge.svg)](https://github.com/kms413/musicly/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-0f6cbd.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Linux-0f6cbd.svg)](#安装)
[![Electron](https://img.shields.io/badge/Electron-36-0f6cbd.svg)](https://www.electronjs.org/)
[![Vue](https://img.shields.io/badge/Vue-3-0f6cbd.svg)](https://vuejs.org/)

把 B 站变成你的音乐播放器 —— **Fluent Design 风格**的 Linux 桌面客户端。

Vue 3 + Electron 从零实现，界面按 Windows 11 / WinUI 3 的视觉与运动规范重做：
单一 Fluent 蓝、Fluent System Icons、WinUI 运动曲线。以 **AGPL-3.0-or-later** 开源。

> 本项目是 [HanversionOvO/BiliMusic](https://github.com/HanversionOvO/BiliMusic) 的净室重写版：
> 原项目基于 React 且未附开源许可证，本项目不包含其任何代码，只对齐功能。

## 功能

- 🔍 **发现 / 推荐 / 搜索**：音乐区排行、热门视频流、视频与 UP 主搜索，支持 BV/av 号直达播放
- ▶️ **DASH 音频播放**：自动选取最高码率音频流，播放队列持久化
- 🎤 **三级歌词管道**：B站 CC/AI 字幕（自动转 LRC）→ QQ 音乐 LRC → 弹幕时间轴，可随时切换来源
- 📻 **歌单**：本地歌单 CRUD、JSON 导入导出、**B 站收藏夹一键导入**
- ❤️ **收藏 / 最近播放** 持久化
- ⬇️ **音频下载**：保存到 `~/Music/Musicly/`（目录可配置）
- 👤 **四种登录方式**：扫码（180 秒倒计时）、短信验证码、账号密码、网页登录兜底；Cookie 仅保存在本机
- 💬 **桌面字幕浮窗**：置顶一行歌词，可拖动；检测到平铺窗口管理器（niri / sway / i3 / Hyprland…）时默认关闭
- 🔂 **单集循环**：列表循环 / 单集循环 / 不循环三态，播放条与队列面板都能切换
- 🖥 **Linux 优先**：deb / AppImage 打包、托盘、MPRIS 媒体键、Wayland 支持
- ⌨️ 快捷键：空格播放/暂停，Ctrl+← / Ctrl+→ 切歌，Esc 关闭浮层

## 界面

- **配色**：Fluent 2 品牌蓝色阶（`--blue-10…140`）只承担状态语义 —— 选中、正在播放、主操作；
  其余界面全部走中性表面与 1px 发丝线。强调色固定为 Windows 蓝（亮色 `#0F6CBD` / 暗色 `#2B88D8`），不可切换。
- **图标**：Microsoft Fluent System Icons（20 / 24 网格，regular + filled），超过 20px 自动切 24 号字重；
  `src/icons/fluent.ts` 由 `npm run icons:fluent` 从 `@fluentui/svg-icons` 生成（需联网）。
- **动效**：WinUI 曲线（decelerate / accelerate / standard）+ 分级时长（100 / 150 / 200 / 250 / 300ms），
  只做 opacity 与 ≤40px 位移；页面切换是 WinUI `DrillInNavigationTransitionInfo` 的进入式动画
  （前进从右、后退从左），不阻塞路由；`prefers-reduced-motion` 全局生效。
- **桌面浮窗**：无边框、置顶、不进任务栏的一行歌词；透传主题色，可拖动，默认值随窗口管理器类型变化。

## 布局与操作

```
┌────┬──────────┬──────────────────────────────┬──────────┐
│ 图 │ 歌单二级 │  内容区（顶栏隐形，悬停出窗口按钮）  │ 队列/歌词 │
│ 标 │   栏     │                              │  停靠区  │
│ 栏 │          │                              │  （可选） │
├────┴──────────┴──────────────────────────────┴──────────┤
│                     播放条（曲目 / 传输 / 音量）             │
└─────────────────────────────────────────────────────────┘
```

- **左侧 64px 图标栏**：发现、搜索、歌单、收藏、最近播放、下载；底部是账号与设置。
  只占 64px，把宽度留给内容，不再是永久展开的 320px 导航树。
- **二级栏只在歌单页出现**（232px）：歌单列表一直可见，切换歌单不用来回跳页；其他页面自动收起。
- **右侧 320px 停靠区**：队列与歌词共用一块地方，随时开合（`Q` / `L` 或播放条按钮），
  取代原来浮在内容上的队列卡片；窗口变窄时它覆盖在内容之上。
- **顶部没有标题栏**：内容顶到窗口边缘，最上面是一条 30px 的隐形拖拽带，窗口按钮悬停才出现。
- **首页先给“继续收听”**，再是排行 / 新歌 / 月榜；榜单卡片带真实名次。

| 快捷键 | 作用 |
| --- | --- |
| `空格` | 播放 / 暂停 |
| `Ctrl + ←` / `Ctrl + →` | 上一首 / 下一首 |
| `/` | 跳到搜索并聚焦输入框 |
| `Q` | 开合队列停靠区 |
| `L` | 开合歌词停靠区 |
| `Esc` | 先关停靠区，再退出沉浸播放 |

## 登录与隐私

登录窗口提供四种方式，全部把 Cookie 写入 Electron 默认 session（用户数据目录），只在本机使用：

| 方式 | 说明 |
| --- | --- |
| 扫码 | B站 App 扫码，180 秒有效期倒计时，过期一键重取 |
| 短信验证码 | 手机号 + 验证码，60 秒重发冷却 |
| 账号密码 | B站账号 / 手机号 / 邮箱 + 密码 |
| 网页登录 | 内嵌 passport 页面自行处理图形验证码，登录成功后自动关闭 |

- 短信 / 密码接口触发图形验证码时（`-105` / `-352`）会直接提示改用扫码或网页登录
- 登录态在启动时与窗口重新获得焦点时（限流 60s）自动校验，过期即回到未登录
- 需要登录的功能（收藏夹导入）会直接弹出登录框
- 退出登录会清空 B 站域下的 Cookie、重置 WBI 密钥缓存，并重新签发匿名设备 Cookie

## 安装

从 [Releases](https://github.com/kms413/musicly/releases) 下载对应平台的文件：

| 平台 | 文件 | 安装 |
| --- | --- | --- |
| Debian / Ubuntu | `musicly-<版本>-amd64.deb` | `sudo dpkg -i musicly-*.deb` |
| Arch / Manjaro | `musicly-bin-<版本>-1-x86_64.pkg.tar.zst` | `sudo pacman -U musicly-bin-*.pkg.tar.zst` |
| 任意 Linux | `musicly-<版本>-x86_64.AppImage` | `chmod +x` 后直接运行 |
| Windows 10/11 | `Musicly-<版本>-win-x64.exe` | NSIS 安装包（未签名，SmartScreen 会提示） |
| macOS 12+ | `Musicly-<版本>-mac-x64.dmg` / `-arm64.dmg` | 未签名：首次需右键「打开」，或 `xattr -dr com.apple.quarantine /Applications/Musicly.app` |

Linux 是首选平台（deb / AppImage / pacman 三种分发）；Windows 与 macOS 为实验性支持，
托盘、媒体键与窗口透明效果在不同桌面环境下表现可能不同。

> 从旧版本（BiliMusic Fluent）升级：首次启动会自动把 `~/.config/BiliMusic Fluent/data.json`
> 里的设置、歌单、收藏迁移到 `~/.config/Musicly/`。

## 开发

```bash
npm ci
npm run icons      # 生成应用图标（首次或改图标后）
npm run dev        # 开发模式（HMR）

npm run typecheck  # 主进程 + 渲染进程类型检查
npm run build      # 构建产物到 out/
npm run build:linux  # 打包 deb + AppImage 到 release/
```

要求 Node.js ≥ 20。图标体系如需更新：`npm run icons:fluent`（从 `@fluentui/svg-icons` 拉取并生成 `src/icons/fluent.ts`）。

## 目录

```
electron/main/     主进程：B站接口、WBI 签名、DASH 解析、歌词、下载、托盘、MPRIS
electron/preload/  contextBridge 暴露的窄接口（window.bmf）
src/views/         路由页面：发现 / 推荐 / 搜索 / 歌单 / 收藏 / 最近 / 下载 / 设置
src/components/    播放条、沉浸播放、队列、歌词、图标、扫码登录
src/styles/        设计令牌与动效（WinUI 对照注释写在文件内）
src/icons/         Fluent System Icons 生成产物
```

## 技术栈

Electron 36 · electron-vite · Vue 3 · Pinia · vue-router · TypeScript ·
[FluereVue](https://github.com/Altermoe/fluere-vue)（WinUI 3 对齐组件库）· [Fluent System Icons](https://github.com/microsoft/fluentui-system-icons)

## 贡献

欢迎 PR 与 Issue，请先读 [CONTRIBUTING.md](CONTRIBUTING.md)。安全问题请走 [SECURITY.md](SECURITY.md) 的私下渠道。

## 许可

本项目以 **GNU Affero General Public License v3.0 or later**（AGPL-3.0-or-later）发布，全文见 [LICENSE](LICENSE)。

- 你可以自由使用、修改、分发，包括商用
- 分发修改版或**通过网络提供服务**时，必须同样以 AGPL 开放完整对应源码
- 修改后的文件需保留版权声明与变更说明

第三方组件的许可证与署名见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

## 免责声明

- 本项目为独立实现，未复制原作代码，与 Bilibili 官方无任何关联
- 音频、封面、字幕等内容版权归原 UP 主与 上海幻电信息科技有限公司 所有
- 请仅将本工具用于个人学习与已获授权的场景，遵守 B站用户协议与当地法律
