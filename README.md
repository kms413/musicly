# Musicly

<p align="center"><img src="build/icons/256x256.png" width="128" height="128" alt="Musicly icon"></p>

[![CI](https://github.com/kms413/musicly/actions/workflows/ci.yml/badge.svg)](https://github.com/kms413/musicly/actions/workflows/ci.yml)
[![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-0f6cbd.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Linux%20%C2%B7%20Windows%20%C2%B7%20macOS-0f6cbd.svg)](#install)
[![Electron](https://img.shields.io/badge/Electron-36-0f6cbd.svg)](https://www.electronjs.org/)
[![Vue](https://img.shields.io/badge/Vue-3-0f6cbd.svg)](https://vuejs.org/)

English · [简体中文](./README.zh-CN.md)

**Turn Bilibili into your music player.** Musicly is a desktop client written from scratch with
Electron and Vue 3, dressed in the visual and motion language of Windows 11 / WinUI 3: one Fluent
blue accent, Fluent System Icons, WinUI easing curves. Released under **AGPL-3.0-or-later**.

> Musicly is a clean-room rewrite of [HanversionOvO/BiliMusic](https://github.com/HanversionOvO/BiliMusic).
> The original is a React app published without a license, so no code was copied — only the feature
> set was matched.

## Features

- **Discover, rank, search** — music-zone rankings, trending videos, video and uploader search,
  jump straight to a track by `BV` / `av` id
- **DASH audio playback** — automatically picks the highest-bitrate audio stream, queue survives restarts
- **Three-tier lyrics** — Bilibili CC/AI subtitles (converted to LRC) → QQ Music LRC → danmaku timeline,
  switchable at any time
- **Playlists** — local CRUD, JSON import/export, one-click import of a Bilibili favourites folder
- **Favourites and recently played** persisted locally
- **Downloads** — save to `~/Music/Musicly` (configurable), filename `Title - Uploader.m4a`
- **Four ways to sign in** — QR code (180 s countdown), SMS code, account password, embedded web
  login as the fallback; cookies never leave the machine
- **Desktop lyric overlay** — always-on-top single line, draggable; off by default on tiling window
  managers (niri / sway / i3 / Hyprland …)
- **Repeat modes** — list repeat, single-track repeat, no repeat, reachable from both the player bar
  and the queue
- **Linux first** — deb / AppImage / pacman packages, tray, MPRIS media keys, Wayland support
- **Shortcuts** — `Space` play/pause, `Ctrl+←` / `Ctrl+→` previous/next, `Esc` close overlay

## Design

- **Colour** — the Fluent 2 brand ramp (`--blue-10…140`) carries status only: selection, now playing,
  primary action. Everything else is neutral surfaces and 1px hairlines. The accent is pinned to
  Windows blue (`#0F6CBD` light / `#2B88D8` dark) and cannot be themed away.
- **Icons** — Microsoft Fluent System Icons on the 20 / 24 grid (regular + filled); above 20px the
  24 weight takes over. `src/icons/fluent.ts` is generated from `@fluentui/svg-icons` by
  `npm run icons:fluent`.
- **Motion** — WinUI curves (decelerate / accelerate / standard) and the 100 / 150 / 200 / 250 / 300 ms
  ladder. Only opacity and ≤40px transforms animate. Page changes are a WinUI
  `DrillInNavigationTransitionInfo` enter animation (forwards from the right, back from the left) and
  never block routing. `prefers-reduced-motion` is honoured globally.
- **App icon** — cobalt plate, Bilibili-pink corner light, white eighth note. Small sizes are redrawn
  rather than downscaled. See [`build/icon`](build/icon/README.md).

## Layout

```
┌────┬────────────┬──────────────────────────────┬──────────────┐
│    │  playlist  │  content (borderless chrome) │ queue/lyrics │
│rail│  sidebar   │                              │    dock      │
│64px│   232px    │                              │  (optional)  │
├────┴────────────┴──────────────────────────────┴──────────────┤
│                    player bar (track / transport / volume)     │
└───────────────────────────────────────────────────────────────┘
```

- **64px rail** on the left: discover, search, playlists, favourites, recent, downloads; account and
  settings at the bottom. Width goes to the content instead of a permanently expanded 320px tree.
- **Library sidebar appears only on playlist pages** (232px), so switching playlists does not mean
  navigating away; other pages collapse it.
- **320px dock on the right** — queue and lyrics share one surface, toggled with `Q` / `L` or the
  player bar buttons; below a width threshold it floats over the content.
- **No title bar** — content runs to the window edge, the top 30px is an invisible drag strip, window
  buttons appear on hover.

| Shortcut | Action |
| --- | --- |
| `Space` | Play / pause |
| `Ctrl + ←` / `Ctrl + →` | Previous / next track |
| `/` | Jump to search and focus the field |
| `Q` | Toggle the queue dock |
| `L` | Toggle the lyrics dock |
| `Esc` | Close the dock, then leave immersive playback |

## Sign-in and privacy

All four sign-in flows write cookies into Electron's default session, inside the local user-data
directory. Nothing is uploaded anywhere else.

| Method | Notes |
| --- | --- |
| QR code | Scan with the Bilibili app, 180 s validity with countdown, one-click refresh |
| SMS code | Phone number + code, 60 s resend cooldown |
| Password | Bilibili account / phone / email + password |
| Web login | Embedded passport page for CAPTCHA challenges, closes itself on success |

- When the SMS / password endpoints demand a CAPTCHA (`-105` / `-352`), the dialog tells you to use QR
  or web login instead of failing silently
- The session is validated on start and on window focus (throttled to 60 s); an expired session drops
  back to signed-out
- Features that need an account (favourites import) open the sign-in dialog directly
- Signing out clears cookies for Bilibili domains, resets the WBI key cache, and re-issues an anonymous
  device cookie

## Install

Grab the artefact for your platform from [Releases](https://github.com/kms413/musicly/releases):

| Platform | File | Install |
| --- | --- | --- |
| Debian / Ubuntu | `musicly-<version>-amd64.deb` | `sudo dpkg -i musicly-*.deb` |
| Arch / Manjaro | `musicly-bin-<version>-1-x86_64.pkg.tar.zst` | `sudo pacman -U musicly-bin-*.pkg.tar.zst` |
| Any Linux | `musicly-<version>-x86_64.AppImage` | `chmod +x` and run |
| Windows 10/11 | `Musicly-<version>-win-x64.exe` | NSIS installer (unsigned, SmartScreen will warn) |
| macOS 12+ | `Musicly-<version>-mac-x64.dmg` / `-arm64.dmg` | Unsigned: right-click → Open, or `xattr -dr com.apple.quarantine /Applications/Musicly.app` |

Linux is the primary target (deb, AppImage, pacman). Windows and macOS are experimental: the tray,
media keys and window transparency behave differently across desktop environments and compositors.

> Upgrading from the old *BiliMusic Fluent* build: on first launch, settings, playlists and favourites
> are migrated automatically from `~/.config/BiliMusic Fluent/data.json` to `~/.config/Musicly/`.

## Development

```bash
npm ci
npm run dev          # development with HMR

npm run typecheck    # tsc (main) + vue-tsc (renderer)
npm run build        # bundles into out/
npm run build:linux  # deb + AppImage into release/
```

Node.js ≥ 20 is required.

Regenerating derived assets:

```bash
npm run icons:fluent  # rewrite src/icons/fluent.ts from @fluentui/svg-icons (needs network)
npm run icons         # rewrite build/icons, resources/*.png (needs python3 + Pillow + Inkscape)
npm run assets        # inline the icons into electron/main/assets.gen.ts
```

## Project layout

```
electron/main/     main process: Bilibili API, WBI signing, DASH parsing, lyrics, downloads, tray, MPRIS
electron/preload/  narrow contextBridge surface exposed as `window.bmf`
src/views/         routed pages: discover / recommend / search / playlists / favourites / recent / downloads / settings
src/components/    player bar, immersive view, queue, lyrics, icons, sign-in dialog
src/styles/        design tokens and motion (WinUI references are commented inline)
src/icons/         generated Fluent System Icons
build/icon/        app icon sources and the icon generator
```

## Tech stack

Electron 36 · electron-vite · Vue 3 · Pinia · vue-router · TypeScript ·
[FluereVue](https://github.com/Altermoe/fluere-vue) (WinUI 3-aligned component library) ·
[Fluent System Icons](https://github.com/microsoft/fluentui-system-icons)

## Contributing

Issues and pull requests are welcome — please read [CONTRIBUTING.md](CONTRIBUTING.md) first. For
security reports use the private channel described in [SECURITY.md](SECURITY.md).

## License

Released under the **GNU Affero General Public License v3.0 or later** (AGPL-3.0-or-later); the full
text is in [LICENSE](LICENSE).

- You may use, modify and redistribute it, including commercially
- If you distribute a modified version **or run it as a network service**, you must publish the
  complete corresponding source under the AGPL as well
- Modified files must keep the copyright notice and a description of the changes

Third-party components and their attributions are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

## Disclaimer

- This is an independent implementation; it is not affiliated with Bilibili
- Audio, artwork and subtitles belong to their uploaders and to Shanghai Hode Information Technology
  Co., Ltd.
- Use it for personal study and for content you are allowed to access, and respect Bilibili's terms
  of service and your local law
