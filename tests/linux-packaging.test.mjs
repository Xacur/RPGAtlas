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
