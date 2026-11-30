# 贡献指南

感谢你愿意参与。这个项目体量不大，但希望改动是**可验证**、**可回滚**的。

## 环境

- Node.js ≥ 20（CI 用 20）
- Linux 桌面（开发时也可在 macOS / Windows 跑 `npm run dev`，但打包目标只有 Linux）

```bash
npm ci
npm run icons     # 首次或改图标后
npm run dev       # 开发模式
```

提交前请在本地跑一遍：

```bash
npm run typecheck
npm run build
```

## 代码约定

- **渲染层**：Vue 3 `<script setup lang="ts">` + Pinia；不要引入新的 UI 框架，控件来自 `@fluere-vue/ui`。
- **主进程**：所有跨进程调用都在 `electron/preload/index.ts` 里用基本类型暴露，不要在渲染层直接碰 Node。
- **网络**：B站接口统一走 `electron/main/bilibili.ts`（WBI 签名、风控退避、Cookie 都在这一层），不要绕过去自己 fetch。
- **样式**：颜色、圆角、时长一律用 `src/styles/theme.css` 的令牌，不要写死 hex；强调色只有 Fluent 蓝一种。
- **动效**：只动 `opacity` 与 `transform`，时长从 `--dur-*` 里选，曲线用 `--curve-*`；新动画必须在 `prefers-reduced-motion: reduce` 下自动失效。
- **图标**：用 `src/icons/fluent.ts` 里的 Fluent System Icons，不要手写新 SVG；缺图标就改 `scripts/gen-icons.mjs` 的映射并重新生成。
- **文案**：中文界面，句子短、动词开头，说清楚发生什么和下一步做什么。

## 提交信息

采用 Conventional Commits，中文描述可：

```
feat(login): 扫码登录支持 180s 倒计时与过期重试
fix(player): 协议相对封面地址导致 403
style(ui): 统一播放条 hover 曲线
```

## Issue 与 PR

- Bug 请用 Issue 模板，附版本、发行版、复现步骤与日志（**记得删掉 Cookie / BV 号等隐私信息**）
- 界面类 PR 请附深色 / 浅色两张对比图
- 一次 PR 只做一件事；重构与行为改动请分开

## 许可

本项目以 **AGPL-3.0-or-later** 发布。提交 PR 即表示你同意：

1. 你的贡献以 AGPL-3.0-or-later 授权给本项目及其下游使用者；
2. 你的贡献是原创或来自同样兼容 AGPL 的来源，并已注明出处；
3. 不引入没有许可证（all rights reserved）项目的代码 —— 原作 BiliMusic 就属于这类，只能对齐功能，不能复制实现。
