import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';

export function runtimeArchitecture(arch) {
  const architectures = {
    x64: { runtime: 'x86_64', machine: 62, bundle: 'amd64' },
    arm64: { runtime: 'aarch64', machine: 183, bundle: 'aarch64' }
  };
  if (!architectures[arch]) throw new Error('Unsupported AppImage architecture: ' + arch);
  return architectures[arch];
}

export function isRuntimeElf(path, machine) {
  if (!existsSync(path)) return false;
  const bytes = readFileSync(path);
  return bytes.length > 64 && bytes[0] === 0x7f && bytes.toString('ascii', 1, 4) === 'ELF' &&
    bytes[4] === 2 && bytes[5] === 1 && bytes.readUInt16LE(18) === machine;
}

function run(command, args, options = {}) {
  const result = spawnSync(command, args, { stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(command + ' failed with status ' + result.status);
}

// Called only after Tauri has assembled the AppDir and runtime download has failed.
export function assembleAppImage({ cache, bundleDir, arch, version }) {
  const info = runtimeArchitecture(arch);
  const runtime = join(cache, 'runtime-' + info.runtime);
  if (!isRuntimeElf(runtime, info.machine)) {
    const temporary = runtime + '.download';
    const url = 'https://github.com/AppImage/type2-runtime/releases/download/continuous/runtime-' + info.runtime;
    try {
      run('curl', ['--fail', '--location', '--retry', '3', '--output', temporary, url]);
      if (!isRuntimeElf(temporary, info.machine)) throw new Error('Downloaded runtime is not a matching ELF binary.');
      renameSync(temporary, runtime);
    } finally {
      rmSync(temporary, { force: true });
    }
  }
  const appDir = join(bundleDir, 'RPGAtlas.AppDir');
  if (!existsSync(join(appDir, 'usr', 'bin', 'rpgatlas'))) {
    throw new Error('Tauri did not leave a complete RPGAtlas AppDir.');
  }
  // Tauri downloads the official output plugin into its cache. Its AppImage
  // contains appimagetool, which we invoke directly to supply --runtime-file.
  const plugin = readdirSync(cache).find(name => /^linuxdeploy-plugin-appimage.*\.AppImage$/i.test(name));
  if (!plugin) throw new Error('Official linuxdeploy AppImage plugin missing from private cache.');
  const extraction = mkdtempSync(join(cache, 'appimagetool-'));
  try {
    run(join(cache, plugin), ['--appimage-extract'], { cwd: extraction });
    const tool = join(extraction, 'squashfs-root', 'usr', 'bin', 'appimagetool');
    if (!existsSync(tool)) throw new Error('Official plugin does not contain usr/bin/appimagetool.');
    const output = join(bundleDir, 'RPGAtlas_' + version + '_' + info.bundle + '.AppImage');
    const temporary = join(extraction, 'output.AppImage');
    run(tool, ['--runtime-file', runtime, appDir, temporary], {
      env: { ...process.env, APPIMAGE_EXTRACT_AND_RUN: '1' }
    });
    chmodSync(temporary, 0o755);
    renameSync(temporary, output);
    console.log('Wrote ' + output);
  } finally {
    rmSync(extraction, { recursive: true, force: true });
  }
}
