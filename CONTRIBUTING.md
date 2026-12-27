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

For Windows builds you need Windows 10 or 11, [Node.js](https://nodejs.org) 20 or newer, and
[Rust](https://www.rust-lang.org/tools/install) (for the desktop app).

```sh
npm install
npm run package:exe   # builds RPGAtlas-Desktop.exe from your copy of the source
```

### Linux desktop editor

Install Node.js 20+, Rust and the Tauri Linux prerequisites. On Ubuntu 24.04 the
system packages used by the AppImage workflow are

```sh
sudo apt-get update
sudo apt-get install -y build-essential curl wget file libssl-dev libwebkit2gtk-4.1-dev libxdo-dev libayatana-appindicator3-dev librsvg2-dev libgstreamer1.0-dev libgstreamer-plugins-base1.0-dev gstreamer1.0-plugins-base gstreamer1.0-plugins-good gstreamer1.0-pulseaudio patchelf
npm ci
npm run tauri:dev
npm run tauri:appimage
```

On Arch, install the equivalent WebKitGTK 4.1, GTK, GStreamer base/good and
audio output plugins, appindicator, librsvg and build tools from the system
repositories. Package names and plugin locations differ by distribution.
Tauri may download its Linux bundling tools on the first build. The AppImage
is written under `src-tauri/target/release/bundle/appimage/`. Run it with
executable permission. Test on a system with FUSE support or use AppImage
extraction mode if FUSE is unavailable.

The build requires `patchelf` and `curl`. If final runtime downloading fails,
the wrapper downloads the official AppImage type-2 runtime with HTTP redirects,
validates its ELF architecture and caches it privately. It extracts the official
linuxdeploy output plugin and calls appimagetool with `--runtime-file` against
the completed AppDir. Remove the private cache to refresh the runtime.

The AppImage command uses Tauri's normal bundler with `NO_STRIP=1` to
avoid older linuxdeploy strip tools failing on newer ELF sections. It keeps
Tauri's media bundling enabled. The build uses a private tool cache under
`src-tauri/target/packaging-cache`, copying available upstream Tauri tools
from the user cache and allowing Tauri to download missing official tools.
When the upstream GTK plugin expects legacy GDK Pixbuf loaders, a small
build-time patch skips loader deployment and cache setup if the directories
are absent. Systems with external loaders retain the upstream behavior.
The user cache and system libraries are untouched. An unrecognized plugin
layout fails with an error for review. Remove the private cache to refresh
the tools after a Tauri update. This workaround requires packaged audio and
image loading checks on both Arch and Ubuntu.

The Linux editor workflow uploads the AppImage as `linux-editor-appimage`.
It can also be called from a release workflow using `workflow_call` to
retrieve that artifact. Publishing remains the release workflow's responsibility.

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

### Diagnosing packaged GStreamer

The AppImage wrapper removes the optional GStreamer Python plugin after Tauri
bundles media, and points the scanner and plugin search paths at the actual
bundled directory. Other media plugins remain in place. This avoids loading
host Python plugins with an incomplete bundled Python environment.

To repair and repack an existing completed AppDir without compiling again
(this modifies the AppDir and replaces the AppImage), run

```sh
node scripts/repair-appimage-gstreamer.mjs
```

Inspect the mounted or extracted AppImage's
`apprun-hooks/linuxdeploy-plugin-gstreamer.sh`. Check that
`usr/lib/gstreamer-1.0/gst-plugin-scanner` is executable and
`ldd` reports no missing libraries. Launch with `GST_DEBUG=GST_PLUGIN_LOADING:5`
to inspect plugin discovery. Test music, sound effects, video and repeated
playtests on the resulting AppImage.
