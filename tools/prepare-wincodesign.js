// electron-builder downloads a "winCodeSign" toolkit and extracts it into its cache.
// The archive contains two macOS symlinks, and Windows refuses to create symlinks
// without admin rights or Developer Mode, so the build fails on normal machines.
// We extract it ourselves, ignore those two (unused) links, and put the result where
// electron-builder looks, so it skips its own extraction.

const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

if (process.platform !== 'win32') process.exit(0);

const NAME = 'winCodeSign-2.6.0';
const URL = `https://github.com/electron-userland/electron-builder-binaries/releases/download/${NAME}/${NAME}.7z`;

const cacheRoot = process.env.ELECTRON_BUILDER_CACHE ||
  path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), 'AppData', 'Local'), 'electron-builder', 'Cache');
const baseDir = path.join(cacheRoot, 'winCodeSign');
const finalDir = path.join(baseDir, NAME);

// A file only the Windows part of the toolkit has: if it is there, we are done.
const marker = path.join(finalDir, 'rcedit-x64.exe');
if (fs.existsSync(marker)) process.exit(0);

(async () => {
  fs.mkdirSync(baseDir, { recursive: true });
  const archive = path.join(baseDir, `${NAME}.7z`);
  const tmpDir = path.join(baseDir, `${NAME}.tmp`);

  console.log(`Downloading ${URL}`);
  const res = await fetch(URL);
  if (!res.ok) throw new Error(`Download failed: HTTP ${res.status}`);
  fs.writeFileSync(archive, Buffer.from(await res.arrayBuffer()));

  fs.rmSync(tmpDir, { recursive: true, force: true });
  const sevenZip = require('7zip-bin').path7za;
  const result = spawnSync(sevenZip, ['x', '-bd', '-y', archive, `-o${tmpDir}`], { encoding: 'utf8' });

  // Exit code 2 is expected when only the macOS symlinks could not be created.
  const errors = (result.stderr || '').split(/\r?\n/).filter(l => l.startsWith('ERROR'));
  const onlyMacLinks = errors.every(l => /Cannot create symbolic link.*[\\/]darwin[\\/]/.test(l));
  if (result.status !== 0 && !(result.status === 2 && onlyMacLinks)) {
    throw new Error(`Extracting ${NAME} failed (exit ${result.status}):\n${result.stdout}\n${result.stderr}`);
  }
  if (!fs.existsSync(path.join(tmpDir, 'rcedit-x64.exe'))) {
    throw new Error(`Extracted ${NAME} but rcedit-x64.exe is missing`);
  }

  fs.rmSync(finalDir, { recursive: true, force: true });
  fs.renameSync(tmpDir, finalDir);
  fs.rmSync(archive, { force: true });
  console.log(`Prepared ${finalDir}`);
})().catch(err => {
  console.error(err.message || err);
  process.exit(1);
});
