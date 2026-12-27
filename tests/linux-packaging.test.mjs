import test from 'node:test';
import assert from 'node:assert/strict';
import { patchGtkPlugin } from '../scripts/patch-linuxdeploy-gtk.mjs';

const fixture = [
  'copy_lib_tree "$gdk_pixbuf_binarydir" "$APPDIR/"',
  'export GDK_PIXBUF_MODULE_FILE=test',
  'echo "$gdk_pixbuf_query"',
  'sed -i "s|$gdk_pixbuf_moduledir/||g" "$APPDIR/${gdk_pixbuf_cache_file/$LD_GTK_LIBRARY_PATH//usr/lib}"',
  'for directory in "${PATCH_ARRAY[@]}"; do',
  'done'
].join('\n');

test('patch guards external loaders and is idempotent', () => {
  const patched = patchGtkPlugin(fixture);
  assert.match(patched, /\[ -d "\$gdk_pixbuf_binarydir" \] && \[ -d "\$gdk_pixbuf_moduledir" \]/);
  assert.match(patched, /\[ -d "\$directory" \] \|\| continue/);
  assert.equal(patchGtkPlugin(patched), patched);
});

test('unknown upstream plugin layout fails safely', () => {
  assert.throws(() => patchGtkPlugin('unexpected upstream script'), /Unrecognized/);
});

import { runtimeArchitecture, isRuntimeElf } from '../scripts/appimage-runtime.mjs';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

test('runtime architecture and ELF validation', () => {
  assert.equal(runtimeArchitecture('x64').runtime, 'x86_64');
  assert.equal(runtimeArchitecture('arm64').machine, 183);
  assert.throws(() => runtimeArchitecture('ia32'), /Unsupported/);
  const dir = mkdtempSync(join(tmpdir(), 'atlas-runtime-test-'));
  try {
    const path = join(dir, 'runtime');
    const elf = Buffer.alloc(128);
    elf.write('\x7fELF', 0, 'ascii');
    elf[4] = 2;
    elf[5] = 1;
    elf.writeUInt16LE(62, 18);
    writeFileSync(path, elf);
    assert.equal(isRuntimeElf(path, 62), true);
    assert.equal(isRuntimeElf(path, 183), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

import { mkdirSync, existsSync, readFileSync, chmodSync } from 'node:fs';
import { prepareGStreamer } from '../scripts/prepare-appimage-gstreamer.mjs';

for (const layout of [
  { plugins: 'usr/lib/gstreamer-1.0', scanner: 'usr/lib/gstreamer-1.0/gst-plugin-scanner' },
  { plugins: 'usr/lib/x86_64-linux-gnu/gstreamer-1.0', scanner: 'usr/lib/x86_64-linux-gnu/gstreamer1.0/gstreamer-1.0/gst-plugin-scanner' }
]) {
  test('GStreamer packaging discovers ' + layout.plugins, () => {
    const dir = mkdtempSync(join(tmpdir(), 'atlas-gst-test-'));
    try {
      const plugins = join(dir, layout.plugins);
      const scanner = join(dir, layout.scanner);
      const hooks = join(dir, 'apprun-hooks');
      mkdirSync(plugins, { recursive: true });
      mkdirSync(join(scanner, '..'), { recursive: true });
      mkdirSync(hooks);
      writeFileSync(scanner, 'scanner');
      chmodSync(scanner, 0o755);
      writeFileSync(join(plugins, 'libgstpython.so'), 'python plugin');
      writeFileSync(join(plugins, 'libgstaudioconvert.so'), 'audio');
      const hookPath = join(hooks, 'linuxdeploy-plugin-gstreamer.sh');
      writeFileSync(hookPath, 'old hook');
      prepareGStreamer(dir);
      assert.equal(existsSync(join(plugins, 'libgstpython.so')), false);
      assert.equal(existsSync(join(plugins, 'libgstaudioconvert.so')), true);
      const hook = readFileSync(hookPath, 'utf8');
      assert.ok(hook.includes('GST_PLUGIN_SCANNER_1_0="$APPDIR/' + layout.scanner + '"'));
      assert.ok(hook.includes('GST_PLUGIN_SYSTEM_PATH_1_0="$APPDIR/' + layout.plugins + '"'));
      prepareGStreamer(dir);
      assert.equal(readFileSync(hookPath, 'utf8'), hook);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
}

test('missing GStreamer scanner reports relevant AppDir contents', () => {
  const dir = mkdtempSync(join(tmpdir(), 'atlas-gst-missing-'));
  try {
    mkdirSync(join(dir, 'usr/lib/gstreamer-1.0'), { recursive: true });
    writeFileSync(join(dir, 'usr/lib/gstreamer-1.0/libgstaudio.so'), 'audio');
    assert.throws(() => prepareGStreamer(dir), /Missing executable[\s\S]*libgstaudio/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
