# 更新日志

格式参考 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/)，
版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。

## [Unreleased]

### 新增

- 应用更名为 **Musicly**（包名 `musicly`、appId `io.github.kms413.musicly`、桌面文件 `musicly.desktop`），首次启动自动迁移旧版设置
- 登录方式补齐：短信验证码、账号密码、网页登录兜底；需要图形验证码时给出明确引导
- 桌面字幕浮窗：置顶一行歌词，可拖动；平铺窗口管理器默认关闭
- 单集循环：循环三态在播放条与队列面板同步可见、可切换
- 下载目录可配置（设置页与下载页均可更改），同名文件自动追加序号

### 修复

- 歌词只剩 QQ 一个来源：字幕接口遇风控时回退未签名接口，弹幕接口改为多端点回退，QQ 改用官方接口并按多候选标题匹配
- 列表不再出现“看起来能点但没反应”的控件：歌单标题补上显式重命名按钮，删除无效的强调色行与未实现的评论入口
- 退出登录时 Cookie 删不掉的问题

### 变更

- README 提供英文版（`README.md`），中文版保留为 `README.zh-CN.md`；仓库元数据、appId 与 Issue 模板统一指向 `kms413/musicly`
- **应用图标重做**：钴蓝渐变方格 + B 站粉角光 + 白色八分音符，附带 16/24/32/48/64/128/256/512/1024 全套
  尺寸、Windows `.ico` 与 macOS `.icns`；小尺寸单独绘制（16–24px 用四分音符，32–48px 用加粗符尾），
  生成脚本见 `build/icon/`
- **排版重做**：去掉 320px 的 WinUI 导航树，改为 48px 图标栏 + 歌单页专属的 232px 二级栏；
  内容区拿回约 250px 宽度
- 图标栏按 WinUI NavigationView 紧凑面板重做：48 宽、40×36 项、8px 圆角、16px 图标、
  选中态为中性填充 + 项内左缘 3×16 强调色指示条（不再整块染蓝），并补上 WinUI 风格悬停提示
- **队列从浮层改为右侧停靠区**（320px），与歌词共用，`Q` / `L` 直接开合，窄窗口下自动浮在内容上
- 首页新增「继续收听」行，最近播放去重后直接接着听
- 新增快捷键：`/` 搜搜索、`Q` 队列、`L` 歌词
- 全部 MIT 标识替换为 AGPL-3.0-or-later
- 去掉 Win 风格标题栏（图标 / 标题 / 最小化最大化关闭按钮那一行），窗口顶部只留一条不可见的拖拽带，
  窗口按钮改为悬停时才在右上角出现；导航面板开关行也可拖动窗口
- 开关控件改为自绘 `AppSwitch`（40×20 轨道、11px 滑块、悬停 13px、按下拉成药丸），
  不再依赖组件库的 clip-path 实现，几何与配色在任何主题下一致
- 发布流水线扩展到四平台：Linux（deb + AppImage）、Arch（pacman）、Windows（NSIS）、macOS（dmg + zip，x64/arm64）

## [1.0.1] — 2026-11-30

### 修复

- **Linux deb 无法生成**：`package.json` 的 `author` 缺 `email`，electron-builder 的 deb target 需要它填 maintainer
  字段，导致 Release 里 Linux job 全红（AppImage / Windows / macOS 不受影响）
- **Arch pacman 包无法生成**：构建容器没有装 `gtk3` 等运行时依赖，`makepkg` 在依赖检查处中止，改为 `--nodeps`
- **Ubuntu 24.04 上 `dpkg -i` 报依赖不满足**：`deb.depends` 显式列出依赖并同时接受旧名与 `*t64` 新名
  （`libgtk-3-0 | libgtk-3-0t64` 等），并补上 `libdrm2` / `libgbm1`

### 变更

- Release 流水线新增 **deb 安装冒烟测试**：在 `ubuntu:24.04` / `ubuntu:22.04` / `debian:12` 三个干净镜像里
  `apt install` 发布的 deb，校验 `/opt/Musicly/musicly` 可执行、桌面文件存在、`ldd` 无缺失共享库，并验证能干净卸载；
  该步骤不通过则 Release 不发布

## [1.0.0] — 2026-11-30

首个公开版本（AGPL-3.0-or-later）。

### 新增

- 扫码登录：B站 App 扫码，180 秒有效期倒计时、过期一键重取、扫码后手机确认状态、登录成功自动回填账号信息
- 账号信息：昵称、头像、等级、会员类型、粉丝数、硬币数、签名，启动与窗口回到前台时自动校验登录态
- 需要登录的功能（收藏夹导入）直接拉起扫码框
- 设置页账号卡支持「刷新 / 退出登录」；退出会清空 B站 Cookie、重置 WBI 密钥缓存
- 设计令牌层：Fluent 2 蓝色阶 + 中性表面 + 1px 发丝线，深浅主题跟随系统
- Fluent System Icons 图标体系（20 / 24 网格，regular + filled，自动按尺寸切换），并提供 `npm run icons:fluent` 生成脚本
- WinUI 动作曲线与分级时长，页面切换改为 DrillIn 进入式动画（前进从右、后退从左）
- 骨架屏、焦点环、`prefers-reduced-motion` 全局降级

### 修复

- 侧边栏账号卡因插槽名写成 kebab-case（`#pane-header`）而从未渲染，导致界面里没有登录入口
- 退出登录时 `cookie.url` 未定义导致抛出异常，Cookie 实际未被清除
- 协议相对封面地址（`//i0.hdslb.com/...`）未补全 https，全部封面 403、只显示占位图标
- 搜索按钮加载态把主按钮置灰，蓝色进度环叠在深灰底上几乎不可见
- 设置页歌词来源下拉因空字符串 `value` 抛异常
- 浅色主题下沉浸播放页歌词与文字不可读
- 歌单详情返回键用旋转 chevron 代替真正的返回图标

### 变更

- 强调色固定为 Fluent 蓝，移除粉 / 橙 / 绿 / 红四套配色与设置项
- 播放条改为三段式布局，进度与时间同排；列表行高、圆角、层级按 WinUI 度量重排
- 卡片悬停不再整块位移，改为封面内部缩放 + 蒙层 + 播放键浮出
- 列表页去掉「识别度低」的随机装饰，改用真实信息（榜单名次、播放中频谱、有效数量）

[1.0.1]: https://github.com/kms413/musicly/releases/tag/v1.0.1
[1.0.0]: https://github.com/kms413/musicly/releases/tag/v1.0.0
