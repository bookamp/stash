# Stash (`PPSA99782`)

Stash is a standalone PS5 app that lets you browse your game library hosted on a **[ps5upload](https://github.com/phantomptr/ps5upload)** server, install games in the background straight from the console, and cleanly uninstall games with the option to **keep your saves** or **delete the game and all local saves**.

No extra companion backend or container is required — Stash runs directly on your PS5 (`ps5-react`) and talks to your existing `ps5upload` server and on-console tools.

![Stash Library Grid](docs/screenshots/library-grid.png)

---

## Features

- **Folder-Based Game Scanning:** Point Stash at one or more folders (with per-folder subfolder recursion) on your `ps5upload` server and ignore everything else on your host.
- **Broad Package & Image Support:** Detects and installs `.ffpfsc`, `.ffpkg`, `.ffpfs`, `.exfat`, `.pkg`, and `.fpkg` titles (`PS5` and `PS4`).
- **Setup Wizard & Offline Gate:** On first launch, Stash tests your `ps5upload` URL and asks which folders to scan. If `ps5upload` is unreachable on startup, Stash lets you retry or change servers instead of showing partial data.
- **Background Installs with Progress & Cancel:**
  - Shows a live circular progress ring and percentage directly on the game tile and detail modal while files transfer.
  - Transfers keep running in the background while you browse Stash or switch to another PS5 app/game (`ps5upload` runs on the host and streams to your console).
  - Supports cancelling in-flight transfers.
- **Smart Storage Selection & Space Check:**
  - Only asks you to pick a drive when multiple real drives are mounted (Internal `/data`, M.2 `/mnt/ext*`, or USB `/mnt/usb*`). When only Internal Storage is present, installs start directly.
  - Checks free space against package size before starting so installs that won't fit are blocked upfront.
- **Full Uninstall with Save Management:**
  - Automatically scans `/user/home/*/savedata*` (`savedata`, `savedata_prospero`, `savedata_prospero_meta`) across all local PS5 profiles so you know if saves exist before uninstalling.
  - **Uninstall (Keep Saves)** unmounts and removes the game image/AppDB entry while keeping local save data intact.
  - **Uninstall + Delete Saves** deletes the game, AppDB registration, and all local user saves after confirmation.
- **Continuous Grid Navigation:** Filter tabs (`All`, `Installed`, `Not Installed`, `PS5`, `PS4`) stay in a separate top bar while the library grid scrolls continuously row-to-row with `Left`/`Right` and column-locked `Up`/`Down`.

---

## Screenshots

| Library & Controls | Game Details & Install |
| :---: | :---: |
| ![Library Grid](docs/screenshots/library-grid.png)<br>*Main library grid with format/size pills, filters, and scanned folders footer* | ![Install Detail Modal](docs/screenshots/detail-install.png)<br>*Package metadata, save detection, and one-click install* |

| Background Transfer | Installed Game & Save Wipe |
| :---: | :---: |
| ![Install Progress](docs/screenshots/install-progress.png)<br>*Live circular progress ring with Cancel and Continue in Background* | ![Installed Detail](docs/screenshots/detail-installed.png)<br>*Reinstall, Uninstall (Keep Saves), or Uninstall + Delete Saves* |

| Wipe Confirmation | Settings & Folder Picker |
| :---: | :---: |
| ![Uninstall Wipe Confirm](docs/screenshots/uninstall-wipe-confirm.png)<br>*Confirmation prompt before wiping a game and local user saves* | ![Settings and Folders](docs/screenshots/settings-folders.png)<br>*ps5upload server URL, connection test, and active folder selection* |

![Stash on PS5 Home Screen](docs/screenshots/ps5-home.png)
*Stash (`PPSA99782`) and mounted game packages on the PS5 home screen.*

---

## Firmware Compatibility

* **Tested on:** PS5 firmware **14.42**
* **Expected compatibility:** Older jailbroken PS5 firmware versions capable of running `kstuff`, `ShadowMount+`, and `elfldr`.

---

## Prerequisites

### Host (PC / Mac / NAS / Docker)
- **[ps5upload](https://github.com/phantomptr/ps5upload)** running on your network (default `http://192.168.1.233:19113`, configurable in the Setup Wizard or Settings).

### PS5 (Jailbroken)
1. **kstuff** — kernel/fpkg patches enabled.
2. **ShadowMount+** (`127.0.0.1:10101`) — mounts, scans, and uninstalls `.ffpfsc`, `.ffpkg`, `.ffpfs`, and `.exfat` game images from `homebrew/`.
3. **elfldr** (port `9021`) — payload/ELF loader used for elevated filesystem access, PKG installation, and auto-loading the `ps5upload` helper on the PS5.
4. **ps5upload helper** — loaded automatically onto the PS5 by `ps5upload` when `elfldr` is active.

---

## Controls

| Button | Action |
| :--- | :--- |
| **D-Pad** | Continuous sequential `Left`/`Right` across rows; column-locked `Up`/`Down`; top bar stays separate |
| **Cross (`✕`)** | Manage selected game (Install / Reinstall / Uninstall) |
| **Square (`▢`)** | Search library by title or Title ID |
| **Triangle (`△`)** | Rescan configured folders & PS5 state |
| **L1 / R1** | Cycle filter tabs (`All`, `Installed`, `Not Installed`, `PS5`, `PS4`) |
| **Options** | Open Settings & Folders |

---

## Install on PS5

Download whichever package format you prefer from the GitHub Releases page:

* **`Stash.ffpfsc`** — compressed image (~12 MiB, smallest download). Copy to `/data/homebrew/Stash.ffpfsc` (or `<USB>/homebrew/Stash.ffpfsc`) for **ShadowMount+**.
* **`Stash.exfat`** — uncompressed exFAT image (`ext` / `exfat`). Copy to `/data/homebrew/Stash.exfat` (or `<USB>/homebrew/Stash.exfat`) for **ShadowMount+**.
* **`Stash.pkg`** — standard PKG package. Install via your PS5 Package Installer / `elfldr` / `ps5upload`.

After copying/installing, launch **Stash** from the PS5 home screen. On first launch, test your **ps5upload** server URL and add the folders containing your game images/packages.

---

## Building from Source

Stash builds using the `overdrive-builder:ubuntu24` container (`ps5-react`) and packages into `Stash.ffpfsc`, `Stash.exfat`, and `Stash.pkg` via `ghcr.io/phantomptr/ps5upload-engine-webui:latest` with unused companion ELFs stripped:

```bash
./build.sh
```

Outputs `dist/Stash.ffpfsc`, `dist/Stash.exfat`, `dist/Stash.pkg`, and `dist/Stash-PPSA99782.zip` (and copies `Stash.ffpfsc` to `/Users/bookamp/Documents/ps5-14.42/` if present). Tagging `v*` (e.g. `v1.0.0`) automatically builds and attaches all three formats to a GitHub Release via [release.yml](file:///Users/bookamp/Docker/PS5/stash/.github/workflows/release.yml).

### Generating Test Stubs (`Game 1` – `Game 20`)

If you want lightweight placeholder packages across all supported formats to test installs, uninstalls, saves, and grid scrolling without copying 50–100 GiB games:

```bash
./generate-stubs.sh
```

This builds `stub-template/` (`Game 1`–`Game 20`, `PPSA99801`–`PPSA99820`) into `/Users/bookamp/Downloads/ps5-stubs` with 4 packages each of `.ffpfsc`, `.ffpkg`, `.ffpfs`, `.exfat`, and `.pkg`.

---

## Project Layout

```text
stash/
├── app/
│   ├── app.json                   # PS5 title manifest (PPSA99782)
│   ├── index.jsx                  # Main screen, grid navigation, setup gate & job polling
│   ├── sounds.js                  # UI audio feedback
│   ├── assets/                    # Fonts, background artwork, sound effects
│   ├── sce_sys/icon0.png          # Home screen icon
│   ├── state/
│   │   ├── settings.js            # /data/ps5-react/PPSA99782 settings & /download0 migration
│   │   ├── ps5upload-client.js    # Host directory scan & package metadata inspection
│   │   └── console-ops.js         # Installs, ShadowMount+ / AppDB uninstall, drives & saves
│   └── ui/                        # Circular cards, progress ring, modals, wizard, keyboard
├── docs/screenshots/              # Captured PS5 hardware screenshots
├── stub-template/                 # Minimal stub app used by generate-stubs.sh
├── build.sh                       # Containerized ps5-react build + ffpfsc packager
└── generate-stubs.sh              # Batch generator for 20 mixed-format test packages
```
