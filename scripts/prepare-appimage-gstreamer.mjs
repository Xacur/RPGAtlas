import { accessSync, constants, existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative } from 'node:path';

export function prepareGStreamer(appDir) {
  const files = [];
  function walk(dir) {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) walk(path);
      else if (entry.isFile() || entry.isSymbolicLink()) files.push(path);
    }
  }
  walk(appDir);
  const relevant = files.filter(path => /gstreamer|gst-plugin-scanner|gst-ptp-helper|gstpython/i.test(relative(appDir, path)));
  function fail(message) {
    throw new Error(message + '\nRelevant AppDir files:\n' +
      (relevant.slice(0, 100).map(path => relative(appDir, path)).join('\n') || '(none)'));
  }
  const scanners = files.filter(path => basename(path) === 'gst-plugin-scanner' && existsSync(path));
  const scanner = scanners.find(path => {
    try { accessSync(path, constants.X_OK); return true; } catch { return false; }
  });
  const pluginDirs = [...new Set(files.filter(path => /^libgst.*\.so(?:\.|$)/.test(basename(path)) &&
    /gstreamer-1\.0$/.test(dirname(path))).map(dirname))].sort();
  if (!scanner || !pluginDirs.length) fail('Missing executable GStreamer scanner or bundled plugin directory.');

  function appPath(path) {
    const rel = relative(appDir, path);
    if (!/^[a-zA-Z0-9_./+-]+$/.test(rel) || rel.startsWith('..')) fail('Unsafe AppDir path: ' + rel);
    return '$APPDIR/' + rel;
  }
  const pluginPath = pluginDirs.map(appPath).join(':');
  const scannerPath = appPath(scanner);
  const helper = files.find(path => basename(path) === 'gst-ptp-helper' && existsSync(path));
  const hook = join(appDir, 'apprun-hooks', 'linuxdeploy-plugin-gstreamer.sh');
  if (!existsSync(hook)) fail('GStreamer AppRun hook missing from AppDir.');

  for (const path of files.filter(path => /^libgstpython\.so(?:\.|$)/.test(basename(path)))) {
    rmSync(path);
  }
  // Retain Python libraries if any remaining ELF references their names.
  const python = files.filter(path => /^libpython\d.*\.so(?:\.|$)/.test(basename(path)) && existsSync(path));
  function referenced(name) {
    return files.some(path => {
      if (!existsSync(path) || python.includes(path)) return false;
      const bytes = readFileSync(path);
      return bytes[0] === 0x7f && bytes.toString('ascii', 1, 4) === 'ELF' && bytes.includes(name);
    });
  }
  if (python.length && !python.some(path => referenced(basename(path)))) {
    for (const path of python) rmSync(path);
  }
  writeFileSync(hook, `# RPGAtlas: paths are relative to the mounted AppImage.
export GST_REGISTRY_REUSE_PLUGIN_SCANNER=no
export GST_PLUGIN_SYSTEM_PATH_1_0="${pluginPath}"
export GST_PLUGIN_PATH_1_0="$GST_PLUGIN_SYSTEM_PATH_1_0"
export GST_PLUGIN_SYSTEM_PATH="$GST_PLUGIN_SYSTEM_PATH_1_0"
export GST_PLUGIN_PATH="$GST_PLUGIN_PATH_1_0"
export GST_PLUGIN_SCANNER_1_0="${scannerPath}"
export GST_PLUGIN_SCANNER="$GST_PLUGIN_SCANNER_1_0"
${helper ? 'export GST_PTP_HELPER_1_0="' + appPath(helper) + '"\n' : 'unset GST_PTP_HELPER_1_0 GST_PTP_HELPER\n'}unset PYTHONHOME PYTHONPATH
`);
}
