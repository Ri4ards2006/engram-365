<div align="center">

<img src="./assets/banner.png" alt="ENGRAM spelled out in a grid of 365 cells" width="100%" />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./assets/wordmark-dark.png" />
  <img src="./assets/wordmark-light.png" alt="engram-365" width="390" />
</picture>

### *A watchdog timer for your brain. Kick it once a day.*

[![ci](https://github.com/Ri4ards2006/engram-365/actions/workflows/ci.yml/badge.svg)](https://github.com/Ri4ards2006/engram-365/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/Ri4ards2006/engram-365?color=a3b75a)](https://github.com/Ri4ards2006/engram-365/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

![Linux](https://img.shields.io/badge/Linux-x64%20%7C%20arm64-FCC624?style=for-the-badge&logo=linux&logoColor=black)
![macOS](https://img.shields.io/badge/macOS-Intel%20%7C%20Apple%20Silicon-000000?style=for-the-badge&logo=apple&logoColor=white)
![Windows](https://img.shields.io/badge/Windows-x64%20%7C%20arm64-0078D4?style=for-the-badge&logo=data:image/svg%2bxml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0id2hpdGUiPjxwYXRoIGQ9Ik0xIDMuNSAxMC41IDJ2OS41SDF6TTEyIDEuOCAyMyAwdjExLjVIMTJ6TTEgMTNoOS41djkuNUwxIDIxek0xMiAxM2gxMXYxMWwtMTEtMS44eiIvPjwvc3ZnPg%3D%3D)
![Raspberry Pi](https://img.shields.io/badge/Raspberry%20Pi-armv6%2B-C51A4A?style=for-the-badge&logo=raspberrypi&logoColor=white)

![C++20](https://img.shields.io/badge/C%2B%2B20-00599C?style=flat-square&logo=cplusplus&logoColor=white)
![WebAssembly](https://img.shields.io/badge/WebAssembly-654FF0?style=flat-square&logo=webassembly&logoColor=white)
![Go](https://img.shields.io/badge/Go-00ADD8?style=flat-square&logo=go&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![SQLite](https://img.shields.io/badge/SQLite-003B57?style=flat-square&logo=sqlite&logoColor=white)

[**Quick start**](#quick-start) · [**How it adapts**](#how-it-adapts) · [**Architecture**](#architecture) · [**Limits**](#limits)

</div>

---

**engram-365** is a self-hosted, offline-capable 365-day program against the modifiable risk factors of dementia. Every day brings one adaptive cognitive exercise, one bout of movement and one small everyday task, all matched to your age, health and measured performance. The UI is in German.

> **Not a medical device.** It does not diagnose anything, and no protective effect of this app has been shown. It works on known risk factors; the rest is up to biology and your doctor.

| Day 1: measure your own baseline | Dual N-back | Day 2, on the phone |
| :---: | :---: | :---: |
| <img src="./assets/today.png" width="400" alt="Day 1 with five tasks and the year grid" /> | <img src="./assets/nback.png" width="380" alt="Dual N-back grid with one lit cell" /> | <img src="./assets/mobile.png" width="150" alt="Day 2 on a phone" /> |

## The lore

An **engram** is the physical trace a memory leaves in the brain: a set of cells that changed because something happened. This project gives you 365 empty cells. Finish a day and one gets its nucleus.

Embedded people know the other half of the idea. A watchdog timer wants a regular sign of life, or it resets the system. This one is kinder: miss a day, or a month, and the program simply waits where you left it.

## Quick start

One binary, nothing else to install.

**Linux, macOS, Raspberry Pi**

```bash
curl -fsSL https://raw.githubusercontent.com/Ri4ards2006/engram-365/main/scripts/install.sh | sh
```

**Windows** (PowerShell)

```powershell
irm https://raw.githubusercontent.com/Ri4ards2006/engram-365/main/scripts/install.ps1 | iex
```

Then run `engram`. Your browser opens at `http://localhost:8365`; stop it with Ctrl+C. Run the installer again to update. Both scripts verify the download's SHA-256 checksum.

You can also grab an archive from the [latest release](https://github.com/Ri4ards2006/engram-365/releases/latest). The binaries are not code-signed, so Windows SmartScreen or macOS Gatekeeper may warn about files downloaded through a browser.

| Data lives in | |
| :--- | :--- |
| Linux | `~/.config/engram-365/engram.db` |
| macOS | `~/Library/Application Support/engram-365/engram.db` |
| Windows | `%AppData%\engram-365\engram.db` |

| Flag | Effect | Default |
| :--- | :--- | :--- |
| `-addr` | listen address | `127.0.0.1:8365` |
| `-db` | database file | see above |
| `-no-open` | do not open the browser | off |
| `-version` | print the version | |

Under *Profil* you can save everything to a file and load it on another machine.

### Phone and other devices

Run it on a machine that stays on, such as a Raspberry Pi. A token is mandatory; without one the server refuses to listen beyond localhost:

```bash
ENGRAM_TOKEN=$(openssl rand -hex 24) engram -addr 0.0.0.0:8365
```

Enter the token under *Profil* on each device. Put TLS or a VPN in front: plain HTTP exposes the token on the network, and browsers only allow offline mode and installing to the home screen over HTTPS or localhost.

### Build from source

Needs Linux or macOS (or WSL) with Go, CMake and Node 22.18+.

```bash
make toolchain   # once: fetches the pinned Emscripten into .emsdk/
make run         # build and start
make test        # C++ under ASan/UBSan, TypeScript, Go
make release     # archives for all platforms in dist/
```

## How it adapts

| Mode | Suggested for | What changes |
| :--- | :--- | :--- |
| **Prevent** | under 45 | demanding movement, occasional risk-factor tasks |
| **Protect** | 45 to 64 | demanding movement, risk-factor tasks most often |
| **Maintain** | 65 and up | moderate movement, shorter sessions |
| **Gentle** | noticeable cognitive problems | light movement, 5 to 10 minutes, easier start |

Twelve status flags steer the plan. Hypertension, hearing loss or poor sleep add matching tasks, limited mobility switches to seated exercises, and photosensitive epilepsy removes the flashing one.

**Difficulty** is a Bayesian estimate of ability $\theta$ on a 161-point grid, updated after every scored answer:

$$P(\text{correct} \mid \theta, d) = g + \frac{1 - g - \lambda}{1 + e^{-k(\theta - d)}} \qquad k = 1.7,\ \lambda = 0.03$$

The next difficulty $d$ is solved for a 75 to 85 % hit rate, depending on the quarter (88 % in Gentle). Age and IQ, or years of education, only set the wide starting prior. After a handful of trials, your answers outweigh them.

**Measurement days** (1, 91, 181, 271, 365) always restart from the same prior, so training history cannot leak into the comparison. Change is reported against your own day 1, never against other people. The advice to see a doctor appears only after a clear drop in two domains, or in one domain twice in a row.

## Architecture

```text
+--------------------------------- BROWSER ---------------------------------+
|                                                                           |
|  [ TypeScript UI ] ──── C ABI, static buffer ────> [ C++20 core (WASM) ]  |
|         │                                            estimator            |
|         ▼                                            day planner          |
|  [ Append-only event log ] ── fold() ──> [ State ]   sequences            |
|         │                                            spaced repetition    |
+---------│-----------------------------------------------------------------+
          ▼  idempotent sync, whenever a server is reachable
+------------------------------- ONE GO BINARY -----------------------------+
|  [ /api/events ] ────> [ SQLite, pure Go ]      [ embedded frontend ]     |
+---------------------------------------------------------------------------+
```

- **Pure planner.** `planDay(seed, day, mode, flags)` computes day 200 without walking days 1 to 199. Only what you did is stored, never the plan.
- **Events, not state.** Clients assign the event IDs, so a retry after a timeout cannot double-count, and two devices merge without conflicts.
- **No glue.** The `.wasm` has no imports and ships without Emscripten's JavaScript. `web/src/core.ts` is the only file that knows the ABI.
- **Frame-accurate timing.** The flash exercise measures the display's frame time and scores the duration that was actually shown, not the one requested.

| Path | Contents |
| :--- | :--- |
| `core/` | C++20: estimator, planner, exercise sequences, spaced repetition, C ABI |
| `server/` | Go: event sync, SQLite store, embedded frontend |
| `web/` | TypeScript without a framework, service worker, build script |
| `scripts/` | installers, toolchain setup, release build, logo rendering |

## Results at a glance

| What is checked | Scope | Where |
| :--- | :--- | :--- |
| Estimator finds the true ability from a wrong prior | 600 simulated players, 80 trials each; average bias below 0.25 at every ability level | `core/tests/` |
| Planner never repeats an exercise, movement or task on consecutive days | 292,000 generated days across all modes | `core/tests/` |
| N-back sequences contain exactly the intended targets | 800 sequences, levels 1 to 4 | `core/tests/` |
| Program state, retest priors, doctor-advice rule | against the real `.wasm` | `web/test/` |
| Installer, binary, sync and second start | Linux x64 and arm64, macOS, Windows, on every push | `.github/workflows/ci.yml` |
| Idempotency, validation, token, DNS rebinding, cross-origin | HTTP handler tests | `server/internal/api/` |

These test the software. They say nothing about clinical validity.

## Security model

Health data stays on your devices and your server. Without a token the server listens on loopback only and rejects foreign `Host` headers, which blocks DNS rebinding. Cross-origin writes are refused, and a strict CSP keeps third-party code out. The database is not encrypted, so use full-disk encryption.

## Limits

- The weights for age, IQ and education and the doctor-advice threshold are heuristics, not clinical norms.
- Practice effects raise later scores and can hide a mild decline.
- One server is meant for one person. There are no accounts.
- Deleting clears the server and the current device. Other devices keep their local copy.

## License

[MIT](LICENSE)
