/**
 * Builds a fresh self-hosted OTA web bundle for Journey Android APK:
 *   1. Runs `vite build`
 *   2. Zips `dist/` (excluding `ota/`) into `public/ota/bundle.zip` using POSIX `/` entry paths
 *      (CRITICAL: Windows `ZipFile.CreateFromDirectory` writes `\` which @capgo/capacitor-updater
 *       rejects on Android with "Unzip failed: Windows path not supported"!)
 *   3. Verifies zero backslashes exist inside `public/ota/bundle.zip`
 *   4. Bumps `build` inside `public/ota/version.json`
 *
 * Usage:
 *   node scripts/build-ota.mjs "Optional release note shown in Update banner"
 */
import { execSync } from 'node:child_process';
import crypto from 'node:crypto';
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
  : { version: '1.4.3.0', build: 1 };
const nextBuild = Number(prev.build || 1) + 1;
const nextPatch = nextBuild - 1;
const nextVersion = `1.4.3.${nextPatch}`;

console.log(`Building Journey web bundle for OTA ${nextVersion} (build ${nextBuild})...`);
execSync('.\\node_modules\\.bin\\vite.cmd build', { stdio: 'inherit' });

fs.rmSync(stageDir, { recursive: true, force: true });
fs.cpSync(distDir, stageDir, { recursive: true });
fs.rmSync(path.join(stageDir, 'ota'), { recursive: true, force: true });
fs.rmSync(zipFile, { force: true });

// Create ZIP with explicit POSIX forward-slash entry names (compatible with Android ZipInputStream & @capgo/capacitor-updater)
const psScript = `
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$src = [System.IO.Path]::GetFullPath('${stageDir.replace(/\\/g, '\\\\')}')
$dst = [System.IO.Path]::GetFullPath('${zipFile.replace(/\\/g, '\\\\')}')
$zip = [System.IO.Compression.ZipFile]::Open($dst, [System.IO.Compression.ZipArchiveMode]::Create)
try {
  $files = Get-ChildItem -Path $src -Recurse -File -Force
  foreach ($f in $files) {
    $rel = $f.FullName.Substring($src.Length).TrimStart('\\', '/')
    $entryName = $rel -replace '\\\\', '/'
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $f.FullName, $entryName, [System.IO.Compression.CompressionLevel]::Optimal) | Out-Null
  }
} finally {
  $zip.Dispose()
}
$check = [System.IO.Compression.ZipFile]::OpenRead($dst)
try {
  $bad = @($check.Entries | Where-Object { $_.FullName -like '*\\*' })
  if ($bad.Count -gt 0) {
    throw "ERROR: Backslash found in zip entry: $($bad[0].FullName)"
  }
  $hasIndex = @($check.Entries | Where-Object { $_.FullName -eq 'index.html' }).Count -eq 1
  if (-not $hasIndex) {
    throw "ERROR: index.html missing at zip root!"
  }
  Write-Host ("Verified " + $check.Entries.Count + " POSIX zip entries (0 backslashes, index.html at root).")
} finally {
  $check.Dispose()
}
`;

const psPath = path.join(root, '.tmp-zip-posix.ps1');
fs.writeFileSync(psPath, psScript, 'utf8');
try {
  execSync(`powershell -NoProfile -ExecutionPolicy Bypass -File "${psPath}"`, { stdio: 'inherit' });
} finally {
  fs.rmSync(psPath, { force: true });
  fs.rmSync(stageDir, { recursive: true, force: true });
}

const zipBytes = fs.readFileSync(zipFile);
const checksum = crypto.createHash('sha256').update(zipBytes).digest('hex');

const nextManifest = {
  version: nextVersion,
  build: nextBuild,
  url: 'https://namaz-quran-sadqa.vercel.app/ota/bundle.zip',
  checksum,
  notes: note,
};
fs.writeFileSync(versionFile, `${JSON.stringify(nextManifest, null, 2)}\n`, 'utf8');

const sizeKb = (zipBytes.length / 1024).toFixed(1);
console.log(`\nOTA Ready! version=${nextVersion}, build=${nextBuild}, bundle.zip=${sizeKb} KB, sha256=${checksum.slice(0, 12)}…`);
console.log('Push & merge to main -> both phones will see "Update available" automatically!');
