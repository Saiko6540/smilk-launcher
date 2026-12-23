# smilk launcher 🥛🧊

[![Version](https://img.shields.io/badge/Version-v1.3.0-FF9800?style=for-the-badge&logo=rocket&logoColor=white)](#)
[![Electron](https://img.shields.io/badge/Electron-v31.7.7-47848F?style=for-the-badge&logo=electron&logoColor=white)](https://electronjs.org/)
[![NodeJS](https://img.shields.io/badge/Node.js-v20.18-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Minecraft](https://img.shields.io/badge/Minecraft-1.21.1-12821C?style=for-the-badge&logo=minecraft&logoColor=white)](https://minecraft.net/)
[![Platform](https://img.shields.io/badge/Platform-Windows%20%7C%20Linux-0078D6?style=for-the-badge&logo=linux&logoColor=white)](#)

A custom, premium Minecraft launcher built with **Electron**, **Node.js**, and **minecraft-launcher-core**. Designed with a sleek modern UI, glassmorphic layout, dynamic pixel-art & 2.5D seasonal animations, automated modpack management via `.mrpack` (Modrinth / Git LFS), and cross-platform support for Windows and Linux.

---

## New in 1.3.0

Pluto is the playable profile. Three wrapped gifts preview upcoming packs. Players returning from a retired profile start on Pluto. Previous installations and saves stay on disk.

![New Year theme with Santa's sleigh over Pluto](screenshots/new-year.png)

### Seasonal themes

**Settings → Launcher theme → Automatic** follows your local calendar. New Year runs from December 1 through January 14 and Halloween from October 15 through November 5. Classic fills the rest of the year. You can also choose a theme manually.

The New Year theme adds lights, a snowy village and a decorated tree. Toggle **Falling snow** independently. Ring the bell by the smilk logo for a sleigh ride with sound, and click it again to stop. Open **Special thanks** in Settings for the community credits.

| Classic | Halloween |
| :---: | :---: |
| ![Classic theme](screenshots/classic.png) | ![Halloween theme](screenshots/halloween.png) |

---

## ✨ Features

- **🎃 Seasonal Halloween Engine**: 
  - Dynamic 2.5D atmospheric canvas scene featuring moonlit haunted manors, fluttering bats with sinusoidal kinematics, translucent glowing ghosts, creeping ground fog mist, and will-o'-the-wisp embers.
  - Spooky UI styling: Carved Jack-o'-Lantern bucket logo with candle-flicker animation, fiery magma PLAY button with ember pulse micro-animation, and corner spiderwebs.
  - Choose the Halloween theme in Settings to use it outside the season.
- **🪐 Pluto & Modern Modpack Support**: 
  - Minecraft 1.21.1 with NeoForge 21.1.257 and built-in Iris shader support.
  - Pre-configured community multiplayer server list (`servers.dat`) and synchronized game settings (`options.txt`).
- **🛡️ Modpack Integrity & Missing Mods Guard**:
  - Real-time pre-flight verification checks the integrity of `mods/` and manifests before launch.
  - Automatically detects deleted or missing mods and prompts to restore them with a single click (`RESTORE & PLAY`), preventing crashes from accidentally missing files.
- **⚡ Zero-Rate-Limit Dynamic Branch Resolution**:
  - Dynamically discovers `.mrpack` files on any GitHub branch without hardcoded filenames.
  - Bypasses GitHub API rate-limiting (60 req/hr) by leveraging CDN tree scanning and Atom feeds.
  - Direct binary downloads for large modpacks tracked with Git LFS (`media.githubusercontent.com`).
- **🎮 Cross-Platform Dedicated GPU**:
  - Enforces high-performance discrete GPU (NVIDIA / AMD) on Windows (via DirectX `UserGpuPreferences`) and Linux (via PRIME Render Offload & Vulkan device selection).
- **🛠️ Profile Verification & Repair**:
  - In-app "Verify & Repair" checks vanilla `client.jar`, asset indexes, sound libraries, and modpack files against official SHA-1 checksums without overwriting personal configs.
- **🐧 Linux First-Class Packaging**:
  - Native standalone `AppImage` for universal Linux support.
  - Native `RPM` packages for Fedora, RHEL, and openSUSE.
- **👤 Automatic Minecraft Avatars**: Real-time 2D face rendering fetched dynamically based on nickname, with automatic Steve/Alex offline fallback.
- **🎧 Discord Rich Presence**: Displays active modpack, player nickname, elapsed game time, and seasonal status.

---

## 🛠️ Tech Stack

- **Frontend**: HTML5, Vanilla CSS3 (glassmorphic design system, CSS variables), JavaScript (ESNext).
- **Backend**: Electron (Main process with IPC isolation), Node.js.
- **Core Engine**: `minecraft-launcher-core` (MCLC).
- **Modpack Handling**: `adm-zip` for manifest parsing and mod archive extraction.

---

## 🚀 Running Locally

### Prerequisites
- [Node.js](https://nodejs.org/) (v20 or newer recommended)
- Pluto uses Java 21, which smilk can install automatically.

### Setup
1. Clone the repository:
   ```bash
   git clone https://github.com/Saiko6540/smilk-launcher.git
   cd smilk-launcher
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Run in development mode:
   ```bash
   npm start
   ```

---

## 📦 Building for Production

### Windows (.exe):
```bash
npm run build:win
```

### Linux (AppImage, RPM, tar.gz):
```bash
# Build all Linux targets:
npm run build:linux

# Build specific package format:
npm run build:rpm       # Native package for Fedora / RHEL
npm run build:appimage  # Universal standalone executable
```

Compiled production artifacts are generated in the `dist/` directory.

---

*Created with ❤️ by [Saiko](https://github.com/Saiko6540)*

