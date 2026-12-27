// Reuse a completed Tauri AppDir without recompiling the editor.
import { readFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { prepareGStreamer } from './prepare-appimage-gstreamer.mjs';
import { assembleAppImage } from './appimage-runtime.mjs';

if (process.platform !== 'linux') throw new Error('Linux required.');
const root = fileURLToPath(new URL('..', import.meta.url));
const bundleDir = resolve(root, 'src-tauri/target/release/bundle/appimage');
const cache = resolve(root, 'src-tauri/target/packaging-cache/tauri');
const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
prepareGStreamer(join(bundleDir, 'RPGAtlas.AppDir'));
assembleAppImage({ cache, bundleDir, arch: process.arch, version });
