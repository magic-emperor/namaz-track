/**
 * Builds a fresh self-hosted OTA web bundle for Journey Android APK:
 *   1. Runs `vite build`
 *   2. Zips `dist/` (excluding `ota/`) into `public/ota/bundle.zip`
 *   3. Bumps `build` inside `public/ota/version.json`
 *
 * Usage:
 *   node scripts/build-ota.mjs "Optional release note shown in Update banner"
 */
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const distDir = path.join(root, 'dist');
const otaDir = path.join(root, 'public', 'ota');
const versionFile = path.join(otaDir, 'version.json');
const zipFile = path.join(otaDir, 'bundle.zip');
const stageDir = path.join(root, '.tmp-ota-stage');
const note = process.argv.slice(2).join(' ').trim() || 'Latest fixes & polish ready.';

fs.mkdirSync(otaDir, { recursive: true });
const prev = fs.existsSync(versionFile)
  ? JSON.parse(fs.readFileSync(versionFile, 'utf8'))
  : { version: '1.4.3', build: 1 };
const nextBuild = Number(prev.build || 1) + 1;
const nextPatch = nextBuild - 1;
const nextVersion = `1.4.3.${nextPatch}`;

console.log(`Building Journey web bundle for OTA ${nextVersion} (build ${nextBuild})...`);
execSync('.\\node_modules\\.bin\\vite.cmd build', { stdio: 'inherit' });

fs.rmSync(stageDir, { recursive: true, force: true });
fs.cpSync(distDir, stageDir, { recursive: true });
fs.rmSync(path.join(stageDir, 'ota'), { recursive: true, force: true });
fs.rmSync(zipFile, { force: true });

execSync(
  `powershell -NoProfile -Command "$ProgressPreference='SilentlyContinue'; Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::CreateFromDirectory('${stageDir}', '${zipFile}', [System.IO.Compression.CompressionLevel]::Optimal, $false)"`,
  { stdio: 'inherit' }
);
fs.rmSync(stageDir, { recursive: true, force: true });

const nextManifest = {
  version: nextVersion,
  build: nextBuild,
  url: 'https://namaz-quran-sadqa.vercel.app/ota/bundle.zip',
  notes: note,
};
fs.writeFileSync(versionFile, `${JSON.stringify(nextManifest, null, 2)}\n`, 'utf8');

const sizeKb = (fs.statSync(zipFile).size / 1024).toFixed(1);
console.log(`\nOTA Ready! version=${nextVersion}, build=${nextBuild}, bundle.zip=${sizeKb} KB`);
console.log('Push & merge to main -> both phones will see "Update available" automatically!');
