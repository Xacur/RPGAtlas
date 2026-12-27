import { spawnSync } from 'node:child_process';
import { chmodSync, copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembleAppImage, runtimeArchitecture } from './appimage-runtime.mjs';
import { prepareGStreamer } from './prepare-appimage-gstreamer.mjs';
import { patchGtkPlugin } from './patch-linuxdeploy-gtk.mjs';

if (process.platform !== 'linux') throw new Error('AppImage builds require Linux.');
runtimeArchitecture(process.arch);
const root = fileURLToPath(new URL('..', import.meta.url));
// Keep upstream tools untouched. Tauri downloads missing tools into this private cache.
const original = join(process.env.XDG_CACHE_HOME || join(homedir(), '.cache'), 'tauri');
const cacheRoot = resolve(root, 'src-tauri/target/packaging-cache');
const cache = join(cacheRoot, 'tauri');
mkdirSync(cache, { recursive: true });
if (existsSync(original)) {
  for (const entry of readdirSync(original, { withFileTypes: true })) {
    if (entry.isFile() && /^(linuxdeploy|runtime-)/.test(entry.name) && !existsSync(join(cache, entry.name))) {
      copyFileSync(join(original, entry.name), join(cache, entry.name));
    }
  }
}
const plugin = join(cache, 'linuxdeploy-plugin-gtk.sh');
function hasExternalLoaders() {
  const variable = (name) => {
    const result = spawnSync('pkg-config', ['--variable=' + name, 'gdk-pixbuf-2.0'], { encoding: 'utf8' });
    return result.status === 0 ? result.stdout.trim() : '';
  };
  const libdir = variable('libdir');
  const binarydir = variable('gdk_pixbuf_binarydir') || (libdir && join(libdir, 'gdk-pixbuf-2.0/2.10.0'));
  const moduledir = variable('gdk_pixbuf_moduledir') || (binarydir && join(binarydir, 'loaders'));
  return !!(binarydir && moduledir && existsSync(binarydir) && existsSync(moduledir));
}
function patchCachedPlugin() {
  if (!existsSync(plugin) || hasExternalLoaders()) return false;
  const source = readFileSync(plugin, 'utf8');
  const patched = patchGtkPlugin(source);
  if (patched === source) return false;
  writeFileSync(plugin, patched);
  chmodSync(plugin, 0o755);
  return true;
}
patchCachedPlugin();
function build() {
  const result = spawnSync(join(root, 'node_modules/.bin/tauri'),
    ['build', '--bundles', 'appimage', ...process.argv.slice(2)], {
      cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
      env: { ...process.env, XDG_CACHE_HOME: cacheRoot, NO_STRIP: process.env.NO_STRIP || '1' }
    });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.error) throw result.error;
  return { status: result.status ?? 1, output: (result.stdout || '') + (result.stderr || '') };
}
let result = build();
// On a cold cache Tauri may download the plugin during the first build.
if (result.status && /Installing GDK PixBufs|gdk-pixbuf-2\.0.*No such file/i.test(result.output) && patchCachedPlugin()) {
  console.log('Retrying with the private GTK compatibility patch.');
  result = build();
}
const runtimeFailed = result.status && /Failed to download runtime(?: file)?/i.test(result.output);
if (!result.status || runtimeFailed) {
  const bundleDir = join(root, 'src-tauri/target/release/bundle/appimage');
  prepareGStreamer(join(bundleDir, 'RPGAtlas.AppDir'));
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assembleAppImage({ cache, arch: process.arch, version, bundleDir });
  process.exitCode = 0;
} else {
  process.exitCode = result.status;
}
