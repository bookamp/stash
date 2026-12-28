# Stash

**Manage your PC/Mac/NAS PS5 game library directly from your couch.**

If you keep PS5/PS4 backups on a computer or server using **[ps5upload](https://github.com/phantomptr/ps5upload)**, installing a game normally means walking back to a computer or opening a browser to check what you have and push it over—and uninstalling later leaves you guessing which saves exist across local profiles.

**Stash** puts your `ps5upload` folders straight onto your PS5 TV screen with DualSense controls:
- **See everything at a glance:** Browse your chosen `ps5upload` folders on the PS5 and immediately tell which games are already installed vs. ready to pull down.
- **Install from the PS5 in the background:** Start an install right from your console—`ps5upload` streams the package to your internal/USB/M.2 drive in the background so you can keep browsing or switch to another game while it finishes.
- **Uninstall cleanly on your terms:** Stash detects existing saves across all local PS5 user profiles and lets you choose **Uninstall (Keep Saves)** or **Uninstall + Delete Saves** without leaving orphaned AppDB entries or leftover files behind.
- **Nothing new to host:** Unlike apps that require their own server or Docker container, Stash talks directly to the `ps5upload` server and on-console tools (`ShadowMount+`, `elfldr`, `kstuff`) you already run.

**[Download Latest Release (`Stash.ffpfsc`, `Stash.exfat`, `Stash.pkg`)](https://github.com/bookamp/stash/releases/latest)**

![Stash Library Grid](docs/screenshots/library-grid.png)

---

## How It Works

1. Point **Stash** at your running `ps5upload` server and choose the folders holding your `.ffpfsc`, `.ffpkg`, `.ffpfs`, `.exfat`, `.pkg`, or `.fpkg` files.
2. **Stash** compares what is in those folders against what is already installed/mounted on your PS5.
3. Selecting **Install** triggers a host-to-PS5 transfer while checking free space and drive mounts; selecting **Uninstall** cleanly removes the game (with or without saves) and refreshes the library automatically.

---

## Highlights

- **Folder & Subfolder Control:** Pick exact `ps5upload` directories (and toggle recursive subfolder scanning per folder) so unrelated files never clutter your library.
- **Live Progress & Cancel:** Circular progress rings show real-time transfer progress on both the game card and detail screen, with a working cancel option.
- **Single-Drive Fast Path & Space Guard:** Automatically skips the drive picker when only Internal Storage is present, and blocks installs if a package won't fit in free space.
- **First-Run Setup & Offline Gate:** Guides you through testing your `ps5upload` connection and selecting folders on first launch, and lets you retry or change servers if `ps5upload` is offline.
- **Continuous Grid Navigation:** Filter tabs (`All`, `Installed`, `Not Installed`, `PS5`, `PS4`) sit in a separate top bar while the library grid moves continuously across rows (`Left`/`Right`) and keeps columns aligned (`Up`/`Down`).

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
*Stash and mounted game packages on the PS5 home screen.*

---

## Firmware Compatibility

* **Status:** **Beta** — currently tested only on one local PS5 (`14.42`) + Mac `ps5upload` setup. Untested on other firmware versions, external drives, or other host OSes; issues and PRs are welcome.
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

Outputs `dist/Stash.ffpfsc`, `dist/Stash.exfat`, and `dist/Stash.pkg`. Tagging `v*` (e.g. `v1.0.0`) automatically builds and attaches all three formats via [.github/workflows/release.yml](.github/workflows/release.yml).

### Generating Test Stubs (`Game 1` – `Game 20`)

If you want lightweight placeholder packages across all supported formats to test installs, uninstalls, saves, and grid scrolling without copying 50–100 GiB games:

```bash
./generate-stubs.sh
```

This builds `stub-template/` (`Game 1`–`Game 20`, `PPSA99801`–`PPSA99820`) into `~/Downloads/ps5-stubs` (`$OUT_DIR`) with 4 packages each of `.ffpfsc`, `.ffpkg`, `.ffpfs`, `.exfat`, and `.pkg`.

---

## Project Layout

```text
stash/
├── app/
│   ├── app.json                   # PS5 title manifest
│   ├── index.jsx                  # Main screen, grid navigation, setup gate & job polling
│   ├── sounds.js                  # UI audio feedback
│   ├── assets/                    # Fonts, background artwork, sound effects
│   ├── sce_sys/icon0.png          # Home screen icon
│   ├── state/
│   │   ├── settings.js            # Persistent app & folder settings
│   │   ├── ps5upload-client.js    # Host directory scan & package metadata inspection
│   │   └── console-ops.js         # Installs, ShadowMount+ / AppDB uninstall, drives & saves
│   └── ui/                        # Circular cards, progress ring, modals, wizard, keyboard
├── docs/screenshots/              # Captured PS5 hardware screenshots
├── stub-template/                 # Minimal stub app used by generate-stubs.sh
├── build.sh                       # Containerized ps5-react build + ffpfsc packager
└── generate-stubs.sh              # Batch generator for 20 mixed-format test packages
```
