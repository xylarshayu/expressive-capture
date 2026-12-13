# Expressive Capture

A keyboard-first desktop scratchpad for writing prompts. Press a global shortcut, write Markdown, paste screenshots, draw a diagram, and save. You get one portable folder (or ZIP) and, on Windows, the path to it on the clipboard, ready to hand to a coding agent or a person.

Built with Tauri 2: a Rust core that owns every file write, and a React, CodeMirror 6 and Excalidraw front end. Offline only, no telemetry.

[![CI](https://github.com/xylarshayu/expressive-capture/actions/workflows/ci.yml/badge.svg)](https://github.com/xylarshayu/expressive-capture/actions/workflows/ci.yml)

<p align="center">
  <img src="docs/assets/draft.png" width="820" alt="The Expressive Capture window: a Markdown draft titled Make export retries idempotent, with a heading, a numbered list using bold and inline code, and a syntax-highlighted TypeScript code block. The header shows the destination folder, a Save button and a ZIP button.">
</p>

<sub>The app itself, writing a made-up bug brief. Every screenshot in this README is the real window, captured on macOS; Windows 11 is the primary target (see [Status](#status-and-limits)).</sub>

## What you get

- **Markdown is the document.** The editor shows the source as you type it and styles it in place. What you save is a plain `.md` file that reads fine in any editor or viewer.
- **Pasted screenshots.** Paste a PNG, JPEG or WebP from the clipboard (GIF is refused). The Rust core decodes it, enforces size limits (50 MiB, 24 megapixels), re-encodes it to PNG and links it with a relative path. Pasted bytes never reach disk as they arrived.
- **Editable diagrams.** Type ` ```diagram ` and press Enter to open Excalidraw. Each diagram is saved twice: the editable `.excalidraw` source and an SVG preview, so it displays in any Markdown viewer and can be reopened for editing here.
- **One folder out.** Save writes the Markdown file and an `attachments/` folder. ZIP archives the same folder and verifies the archive before reporting success. On Windows, Save then copies the Markdown file's path to the clipboard, and ZIP copies the archive's path.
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

This is the folder the app wrote for the draft in the screenshots:

```text
1797168319-make-export-retries-idempotent-82a322ab/
├── 1797168319-make-export-retries-idempotent-82a322ab.md
└── attachments/
    ├── dia_6904f2342e724fbf8791537ddcb7a559.excalidraw
    ├── dia_6904f2342e724fbf8791537ddcb7a559.svg
    └── image-001.png
```

The Markdown links its attachments with relative, forward-slash paths, so the folder can be moved, zipped or opened from WSL without breaking. The formats are versioned contracts, separate from the app: [document bundle v1](contracts/document-bundle-v1.md) and [diagram block v1](contracts/diagram-block-v1.md).

<p align="center">
  <img src="docs/assets/diagram-preview.png" width="820" alt="Back in the Markdown view, the diagram block shows its SVG preview inline with an Edit diagram button underneath.">
</p>

## How it works

- **The web view asks, Rust decides.** The UI can call a small set of capture commands. It has no general filesystem, shell or network access: the Tauri capability grants `core:default` only, and the content security policy allows no remote origin.
- **Saves are atomic.** Attachments are staged in a hidden folder under the output root. On save, Rust builds a temporary capture folder, validates every attachment reference in the Markdown, syncs every file to disk (and, on macOS and Linux, the directories too), and renames the folder into place as the last step. A failure before that rename rolls back and leaves the draft retryable. Every capture gets its own folder name: the Unix time, a slug of the title and eight random hex characters.
- **Paths fail closed.** Staging and output paths must resolve to direct children of the chosen root. Symlinks, parent traversal and unexpected entries are refused, not skipped.
- **Clipboard failure is not data loss.** If the copy fails after the folder is committed, the app keeps the committed path, says so, and offers a retry. It does not write a second capture.
- **Drafts survive a restart.** Unsaved Markdown is kept in the web view's local storage and reconnected to its staged attachments on the next launch. If the attachments are gone the text still comes back, with a warning, and saving is blocked until the broken references are removed.

More in [architecture](docs/architecture.md) and the [threat model](docs/threat-model.md).

## Status and limits

This is a pre-release MVP. There are no published installers yet.

- **Windows 11 is the first target.** CI compiles the full desktop feature set on Windows and runs the unit tests there. The interactive behaviour (global shortcut, clipboard, focus, installer) is covered by a [manual smoke-test checklist](docs/windows-smoke-test.md), not by automation.
- **macOS and Linux are experimental.** The app builds and runs, and the capture format is the same everywhere, but copying the saved path to the clipboard is implemented for Windows only. On the other platforms the first save writes the folder, reports "Saved, not copied", and the app then refuses to save again, even after a restart, until that saved file is moved or deleted. Treat them as development targets, not as something to use. See [platform support](docs/platform-support.md).
- **The window cannot hide itself yet.** The capability file does not grant the window-hide permission, so every hide is refused and the app shows an error. That covers Esc, which the footer in the screenshots still advertises, and the automatic hide after a successful save. Seen on macOS; the capability file is the same on every platform.
- **Dark theme only.** No tray icon, launch at login, or free-form shortcut recorder yet.
- **Not a security boundary for what you paste elsewhere.** Captures are plain files, not encrypted. Once another program has the path, the app's protections end.
- **SVG previews are filtered, not sanitized.** The check on exported diagram previews is a short denylist kept as defence in depth. The real protections are that the app only ever shows a preview as an image and that the content security policy blocks script. Open a preview from an untrusted capture with the same care as any SVG.
- **No independent security review.** The [threat model](docs/threat-model.md) states what is and is not protected, including path checks on Windows junctions that still need real-machine testing.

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
