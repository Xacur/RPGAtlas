import { accessSync, constants, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export function prepareGStreamer(appDir) {
  const lib = join(appDir, 'usr', 'lib');
  const plugins = join(lib, 'gstreamer-1.0');
  accessSync(join(plugins, 'gst-plugin-scanner'), constants.X_OK);
  for (const name of readdirSync(plugins)) {
    if (/^libgstpython\.so(?:\.|$)/.test(name)) rmSync(join(plugins, name));
  }

  // Remove orphaned Python libraries only when no other ELF references them.
  const python = readdirSync(lib).filter(name => /^libpython\d.*\.so(?:\.|$)/.test(name));
  function references(dir, soname) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory() && references(path, soname)) return true;
      if (!entry.isFile() || python.includes(entry.name)) continue;
      const bytes = readFileSync(path);
      if (bytes[0] === 0x7f && bytes.toString('ascii', 1, 4) === 'ELF' && bytes.includes(soname)) return true;
    }
    return false;
  }
  if (python.length && !python.some(name => references(join(appDir, 'usr'), name))) {
    for (const name of python) rmSync(join(lib, name));
  }

  const hook = join(appDir, 'apprun-hooks', 'linuxdeploy-plugin-gstreamer.sh');
  if (!existsSync(hook)) throw new Error('GStreamer AppRun hook missing from AppDir.');
  const helper = existsSync(join(plugins, 'gst-ptp-helper'));
  writeFileSync(hook, `# RPGAtlas: paths are relative to the mounted AppImage.
export GST_REGISTRY_REUSE_PLUGIN_SCANNER=no
export GST_PLUGIN_SYSTEM_PATH_1_0="$APPDIR/usr/lib/gstreamer-1.0"
export GST_PLUGIN_PATH_1_0="$GST_PLUGIN_SYSTEM_PATH_1_0"
export GST_PLUGIN_SYSTEM_PATH="$GST_PLUGIN_SYSTEM_PATH_1_0"
export GST_PLUGIN_PATH="$GST_PLUGIN_PATH_1_0"
export GST_PLUGIN_SCANNER_1_0="$GST_PLUGIN_SYSTEM_PATH_1_0/gst-plugin-scanner"
export GST_PLUGIN_SCANNER="$GST_PLUGIN_SCANNER_1_0"
${helper ? 'export GST_PTP_HELPER_1_0="$GST_PLUGIN_SYSTEM_PATH_1_0/gst-ptp-helper"\n' : 'unset GST_PTP_HELPER_1_0 GST_PTP_HELPER\n'}unset PYTHONHOME PYTHONPATH
`);
}
