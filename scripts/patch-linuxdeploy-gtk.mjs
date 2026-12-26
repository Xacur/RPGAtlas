// Adapt the upstream GTK plugin only when its legacy loader directory is absent.
export function patchGtkPlugin(source) {
  const start = 'copy_lib_tree "$gdk_pixbuf_binarydir" "$APPDIR/"';
  const end = 'sed -i "s|$gdk_pixbuf_moduledir/||g" "$APPDIR/${gdk_pixbuf_cache_file/$LD_GTK_LIBRARY_PATH//usr/lib}"';
  if (source.includes('# RPGAtlas: optional external pixbuf loaders')) return source;
  const first = source.indexOf(start);
  const last = source.indexOf(end, first);
  const loop = 'for directory in "${PATCH_ARRAY[@]}"; do';
  if (first < 0 || last < 0 || !source.includes(loop) ||
      source.indexOf(start, first + start.length) !== -1) {
    throw new Error('Unrecognized linuxdeploy GTK plugin layout; review compatibility patch.');
  }
  const stop = last + end.length;
  const block = source.slice(first, stop);
  if (!block.includes('GDK_PIXBUF_MODULE_FILE') || !block.includes('$gdk_pixbuf_query')) {
    throw new Error('Unrecognized pixbuf cache configuration.');
  }
  return (source.slice(0, first) +
    '# RPGAtlas: optional external pixbuf loaders\n' +
    'if [ -d "$gdk_pixbuf_binarydir" ] && [ -d "$gdk_pixbuf_moduledir" ]; then\n' +
    block + '\nelse\n    echo "No external GDK Pixbuf loaders; skipping loader cache deployment"\nfi' +
    source.slice(stop)).replace(loop, loop + '\n  [ -d "$directory" ] || continue');
}
