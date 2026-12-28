# Helping with RPGAtlas

Thank you for wanting to help! You don't need to be a programmer. Bug reports, ideas, better wording in the
guides, and stories about what confused you are all useful.

## Ways to help without code

- **Tell us about a problem.** [Open a bug report](https://github.com/DriftwoodGaming/RPGAtlas/issues/new/choose)
  with what you did, what you expected, and what happened. A picture helps a lot. Say which version you have
  (it is in **Help ▸ About**).
- **Suggest an idea.** Tell us what you were trying to make. That helps more than a list of features.
- **Improve a guide.** The guides are plain text files in [`wiki/`](wiki). Edit them there, not in
  `docs-site/`, which is made from them.
- **Share a game you made.** Seeing real games shows us what to work on next.

## Before you start on something big

Please open an issue first and say what you have in mind. It saves you from building something that can't
be merged. These things are settled:

- **The editor is a desktop app.** We don't support running the editor in a web browser. Finished games can
  still be exported as web pages.
- **RPGAtlas is for beginners, many of them children.** Use short words, friendly messages, and no scary
  errors.
- **No accounts and no personal information.** Online play works with a room code only.
- **Art, music and sound must be original** or free to share under the project's licence.
- **Building and exporting must not download programs from somebody's personal account.** Anything the app
  needs is built from this repository or comes from a well-known, official source.

## Setting up

Install [Node.js](https://nodejs.org) 20 or newer and
[Rust](https://www.rust-lang.org/tools/install) for the desktop app.

### Windows 10 or 11

```sh
npm install
npm run package:exe   # builds RPGAtlas-Desktop.exe from your copy of the source
```

### Linux desktop editor

Install the [Tauri Linux prerequisites](https://v2.tauri.app/start/prerequisites/)
including GTK 3 and **WebKitGTK 2.54.4 or newer** (API 4.1). Earlier releases
can lose Web Audio on Bluetooth devices due to a clock synchronization issue
([WebKit bug 330952](https://bugs.webkit.org/show_bug.cgi?id=330952)).
For audio, install GStreamer base, good, libav and your audio output plugins.
AppImage packaging also needs `patchelf` and the GStreamer development packages.

```sh
npm ci
npm run tauri:dev        # run the native editor
npm run tauri:appimage   # build the editor under src-tauri/target/release/bundle/appimage/
```

The [Linux editor AppImage workflow](.github/workflows/linux-editor.yml) builds
the reference x86-64 AppImage in **Debian 13 (trixie)** with security updates
enabled. Ubuntu 24.04 hosts the container. CI checks the WebKitGTK minimum,
selects GStreamer plugins from the listed packages and reports the highest
GLIBC symbol version required by the finished AppImage.

Use the workflow for distribution. It pins linuxdeploy `1-alpha-20251107-1`
by checksum and rejects bundled `libwayland-client.so*`. An older bundled
Wayland client can lack symbols needed by the host Mesa drivers and prevent
EGL startup. Local builds use your own Tauri tool cache and installed plugins.

Download `linux-editor-appimage`, unzip it and run `chmod +x` on the AppImage.
CI checks the GStreamer scanner and plugin discovery. On Arch Linux, the
Debian-built AppImage passed desktop checks for graphics, wired and Bluetooth
audio, switching outputs during playback, imported audio, repeated playtest
launches and project persistence. Repeat these checks on each target desktop.
Other distributions remain untested. Standalone Linux game export is outside
this contribution.

A short tour of the code is in the [README](README.md#code-structure), and a longer one is in
[`docs/architectural_overview.md`](docs/architectural_overview.md). [`AGENTS.md`](AGENTS.md) lists the
project rules, including the ones that keep typing and painting fast. They apply to people and AI helpers
alike.

## Checking your change

```sh
npm run typecheck
npm run lint
npm test
npm run test:unit
npm run test:net
npx playwright install chromium   # only the first time
npm run test:e2e                  # about half an hour; add a file name to run just one
```

If your change affects what the app ships (`src/`, `js/`, `css/`, `img/`, `index.html`, `play.html`,
`src-tauri/` or `Atlas_Quest.json`), also run `npm run package:exe`, try the change in the real app, and
include the new `RPGAtlas-Desktop.exe`. If you can't build it, say so in the pull request and we will.

If you changed a guide in `wiki/`, run `node scripts/build-docs-site.mjs` too.

## Sending your change

1. Make a branch from the newest `main`. If your branch is old, bring it up to date first.
2. Keep each pull request to one thing. Two features are easier to review as two pull requests.
3. For a new feature or a big change, add a short entry to the top of the list in `js/patch-notes.js`.
4. Say what you changed, why, and how you checked it. A picture is welcome for anything you can see.

AI helpers are fine to use. Please read and try what they write before you send it, and mention that you
used one.

By contributing you agree that your work is shared under the project's
[GNU GPL v3.0 or later](LICENSE).

## Linux community releases

Maintain Linux packaging on `linux-community` in Xacur/RPGAtlas. Leave the original
feature branch and upstream PR untouched. With a clean checkout and `upstream` set to
`https://github.com/DriftwoodGaming/RPGAtlas.git`, synchronize with a merge.

```sh
git switch linux-community
git fetch upstream main
git merge upstream/main
npm ci
npx playwright install chromium
npm test
npm run test:unit
npm run test:net
npm run typecheck
npm run lint
npm run stage
cargo test --manifest-path src-tauri/Cargo.toml
npm run test:e2e -- export.spec export-web import-art import-folder import-wizard
```

Resolve any conflicts keeping upstream engine behavior and the Linux build settings.
Review the upstream version, patch notes, both cache queries, README examples and
new desktop features. Commit any adjustments. After review, push only this branch to
the fork. Keep the release workflow on the fork's default branch for manual dispatch
(for example, set `linux-community` as the fork default). Enable Actions on the fork.

1. In Actions run **Draft Linux community release** from `linux-community`.
   Start at revision 1 for each upstream version, then increment for rebuilds
   (first tag `linux-v2.8.0-1`). The read-only build checks the AppImage and generates
   a checksum. The CI artifact expires after 14 days. Only the draft job can write
   releases. It targets the dispatched commit and never publishes.
2. Download both files from the draft. Follow the [README](README.md#linux-appimage).
   Verify the recorded glibc requirement against the build log and check the source
   commit, version and checksum. Record the distro, glibc, session and results.
3. Complete the desktop checklist below on the exact draft binary. If something fails,
   leave it unpublished, fix the issue and prepare a fresh draft. Add tested systems
   and known limitations to the notes. **Publish release** in GitHub is the manual
   approval step. There is no scheduled publication.

### Desktop checklist

- Launch on X11 and on Wayland with XWayland where available. Check map painting,
  3D rendering, repeated playtest launches and clean shutdown.
- Create, save, reopen and edit a project under a path with spaces and Unicode.
  Reveal the project and asset import directories in the host file manager.
- Play imported sound and music over wired and Bluetooth outputs. Switch outputs
  during playback and check audio in a playtest.
- Import authorized MV and MZ sample projects, including an MV `www` layout and a
  ZIP. Linux folder detection expects exact `data/System.json` casing and standard
  `img`, `audio` and `js` directories. Check pictures, music, sounds, the report
  and persistence after reopening. Check cancellation and an invalid folder.
- Confirm the Linux export dialog omits **Make Windows Game** and its warning.
  Cancel and retry both web saves. Open the HTML locally and serve the extracted
  ZIP from a static server. Check root `index.html`, graphics, audio and offline replay.
  On Windows verify the existing Windows game option and web downloads still work.
