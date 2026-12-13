# Expressive Capture

A keyboard-first desktop scratchpad for writing prompts. Press a global shortcut, write Markdown, paste screenshots, draw a diagram, and save. You get one portable folder (plus a ZIP if you ask for one) and the path to it on the clipboard, ready to hand to a coding agent or a person.

Built with Tauri 2: a Rust core that owns every write to the capture folder, and a React, CodeMirror 6 and Excalidraw front end. Offline only, no telemetry.

[![CI](https://github.com/xylarshayu/expressive-capture/actions/workflows/ci.yml/badge.svg)](https://github.com/xylarshayu/expressive-capture/actions/workflows/ci.yml)

<p align="center">
  <img src="docs/assets/draft.png" width="820" alt="The Expressive Capture window: a Markdown draft titled Make export retries idempotent, with a heading, a numbered list using bold and inline code, and a syntax-highlighted TypeScript code block. The header shows the destination folder, a Save button and a ZIP button.">
</p>

<sub>The app itself, writing a made-up bug brief. Every screenshot in this README is the real window, captured on macOS; Windows 11 is the primary target (see [Status](#status-and-limits)).</sub>

## What you get

- **Markdown is the document.** The editor shows the source as you type it and styles it in place. What you save is a plain `.md` file that reads fine in any editor or viewer.
- **Pasted screenshots.** Paste a PNG, JPEG or WebP from the clipboard. The Rust core identifies the format from the bytes (GIF, BMP and anything else is refused with a message), decodes it, enforces size limits (50 MiB, 24 megapixels), re-encodes it to PNG and links it with a relative path. Pasted bytes never reach disk as they arrived.
- **Editable diagrams.** Type ` ```diagram ` and press Enter to open Excalidraw. Each diagram is saved twice: the editable `.excalidraw` source and an SVG preview, so it displays in any Markdown viewer and can be reopened for editing here.
- **One folder out.** Save writes the Markdown file and an `attachments/` folder. ZIP writes the same folder plus an archive next to it, and verifies the archive before reporting success. Save then copies the Markdown file's path to the clipboard, and ZIP copies the archive's path.
- **A summon key.** `Ctrl+Alt+X` shows and focuses the window while the app is running, with `Ctrl+Alt+Shift+X` as the fallback when the first choice is taken.

<table>
  <tr>
    <td width="50%"><img src="docs/assets/image.png" alt="A pasted bar chart shown inline in the draft, under the Markdown image link the app inserted for it."></td>
    <td width="50%"><img src="docs/assets/diagram-editor.png" alt="The Excalidraw editor open inside the app with a five-box flow diagram: API, job queue, export worker, object store and idempotency ledger."></td>
  </tr>
  <tr>
    <td><sub>A pasted screenshot, normalized to PNG and stored under <code>attachments/</code>.</sub></td>
    <td><sub>A diagram being drawn. Back to Markdown returns to the text.</sub></td>
  </tr>
</table>

## What a capture looks like on disk

This is a folder the app wrote for that brief. It comes from an earlier take than the diagram screenshots, so the diagram id differs:

```text
1797168319-make-export-retries-idempotent-82a322ab/
├── 1797168319-make-export-retries-idempotent-82a322ab.md
└── attachments/
    ├── dia_6904f2342e724fbf8791537ddcb7a559.excalidraw
    ├── dia_6904f2342e724fbf8791537ddcb7a559.svg
    └── image-001.png
```

The folder name is the Unix time, a slug of the title and eight random hex characters, so every capture gets its own. The Markdown links its attachments with relative, forward-slash paths, so the folder can be moved, zipped or opened from WSL without breaking. The formats are versioned contracts, separate from the app: [document bundle v1](contracts/document-bundle-v1.md) and [diagram block v1](contracts/diagram-block-v1.md).

<p align="center">
  <img src="docs/assets/diagram-preview.png" width="820" alt="Back in the Markdown view, the diagram block shows its SVG preview inline with an Edit diagram button underneath.">
</p>

## How it works

The web view asks and Rust decides. The UI can call a small set of capture commands and nothing else: no general filesystem, shell or network access. The Tauri capability grants `core:default` only, and the content security policy allows no remote origin.

- **Saving is atomic.** Attachments are staged in a dot-prefixed folder (`.expressive-capture-staging`) under the output root. On save, Rust builds a temporary capture folder, validates every attachment reference in the Markdown, syncs every file to disk (and, on macOS and Linux, the directories too), and renames the folder into place as the last step. A failure before that rename rolls back and leaves the draft retryable.
- **Paths fail closed.** Every path the core writes must resolve to a direct child of the folder it belongs in: the root, the staging folder or `attachments/`. A symlinked staging folder or attachment, parent traversal and unexpected entries are refused, not skipped.
- **A failed clipboard copy loses nothing.** If the copy fails after the folder is committed, the app keeps the committed path, says so, and offers a retry or a way to move on without copying. Neither writes a second capture.
- **Drafts survive a restart.** Unsaved Markdown is kept in the web view's local storage and reconnected to its staged attachments on the next launch. Inline previews are not rebuilt after a restart, though the files are there and a diagram reopens for editing. If the attachments are gone the text still comes back, with a warning, and saving is blocked until the broken references are removed.

More in [architecture](docs/architecture.md) and the [threat model](docs/threat-model.md).

## Status and limits

This is a pre-release MVP. There are no published installers yet. Everything in the screenshots ran for real: writing, pasting an image, drawing a diagram, saving the folder. The limits below are what stands between that and daily use, biggest first.

- **Hide, close and quit work on macOS and are unverified on Windows.** Esc, the hide after a save and the close button hide the window through a native command, so the capability still grants `core:default` only. The window stays on top with no taskbar entry and no tray icon, so the way to exit is **Quit app** in Settings. The close button saves a non-empty draft as a capture and hides an empty one; it never quits. All of this was run by hand on macOS. No automated test covers the window, and none of it has been run on Windows.
- **Path copy off Windows is new.** macOS and Linux copy the path through the `arboard` crate (X11 on Linux, so Wayland depends on XWayland). It was run on macOS only. If a copy fails on any platform, the capture stays saved and the app offers **Retry copy** or **Continue without copying**, which starts a fresh draft without saving the old one again.
- **Windows 11 is the first target.** CI compiles the full desktop feature set on Windows and runs the unit tests there. The interactive behaviour (global shortcut, clipboard, focus, installer) is covered by a [manual smoke-test checklist](docs/windows-smoke-test.md), not by automation.
- **macOS and Linux are development targets.** The app runs on macOS, where the screenshots come from. The Linux desktop build is untested: CI builds the desktop app on Windows only. The capture format is the same everywhere. See [platform support](docs/platform-support.md).
- **Plain diagrams only.** No images or shape libraries inside a diagram. The editor draws text in Excalidraw's hand-drawn font, but saved previews carry no font and fall back to the viewer's sans-serif, so a preview's text is plainer than the editor's, as the screenshots show.
- **Dark theme only.** No launch at login or free-form shortcut recorder yet.
- **SVG previews are filtered, not sanitized.** The check on exported diagram previews is a short denylist kept as defence in depth. The real protections are that the app only ever shows a preview as an image and that the content security policy blocks script. Open a preview from an untrusted capture with the same care as any SVG.
- **No independent security review.** Captures are plain files, not encrypted, and once another program has the path the app's protections end. The [threat model](docs/threat-model.md) states what is and is not protected, including path checks on Windows junctions that still need real-machine testing.

## Development

You need Node.js, npm, Rust, and the platform's [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

```sh
npm install
npm run tauri dev     # run the desktop app
npm run test          # front-end unit tests (Vitest)
cargo test --locked --manifest-path src-tauri/Cargo.toml --no-default-features --lib   # Rust core only, no Tauri prerequisites
npm run build && cargo test --locked --manifest-path src-tauri/Cargo.toml             # full desktop build with tests, as CI does on Windows
```

The web UI and the pure contracts can be developed from WSL with `npm run dev`. The desktop shell, global shortcut and clipboard have to be exercised with the Windows toolchain.

CI runs three jobs on every push and pull request: the front-end tests and build on Ubuntu, the Rust core tests on Ubuntu without the desktop feature, and the full desktop build with tests on Windows. A separate workflow builds the Windows installer on demand.

## License

[MIT](LICENSE)
