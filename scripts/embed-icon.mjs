// Embeds assets/icon.ico and THXRN Windows version strings into a target Electron executable.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { rcedit } from 'rcedit';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const targetExe = process.argv[2] ? path.resolve(process.argv[2]) : path.join(root, 'release', 'win-unpacked', 'THXRN.exe');
const iconPath = path.join(root, 'assets', 'icon.ico');

if (!fs.existsSync(targetExe)) {
  console.error(`Target exe not found: ${targetExe}`);
  process.exit(1);
}
if (!fs.existsSync(iconPath)) {
  console.error(`Icon not found: ${iconPath}`);
  process.exit(1);
}

await rcedit(targetExe, {
  icon: iconPath,
  'version-string': {
    CompanyName: 'gstemmelin',
    FileDescription: 'THXRN — Procedural Cybersigilism Studio',
    ProductName: 'THXRN',
    InternalName: 'THXRN',
    OriginalFilename: 'THXRN.exe',
    LegalCopyright: '© 2026 gstemmelin',
  },
  'file-version': '1.15.0',
  'product-version': '1.15.0',
});

console.log(`Embedded THXRN icon & metadata into ${targetExe}`);
