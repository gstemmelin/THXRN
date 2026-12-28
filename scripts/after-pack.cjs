// electron-builder afterPack hook: embeds THXRN icon & Windows metadata
// directly into release/win-unpacked/THXRN.exe via rcedit before NSIS packaging.
const path = require('node:path');
const fs = require('node:fs');

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const exeName = `${context.packager.appInfo.productFilename}.exe`;
  const exePath = path.join(context.appOutDir, exeName);
  const iconPath = path.join(context.packager.projectDir, 'assets', 'icon.ico');
  if (!fs.existsSync(exePath) || !fs.existsSync(iconPath)) return;

  const { rcedit } = await import('rcedit');
  await rcedit(exePath, {
    icon: iconPath,
    'version-string': {
      CompanyName: 'gstemmelin',
      FileDescription: 'THXRN — Procedural Cybersigilism Studio',
      ProductName: 'THXRN',
      InternalName: 'THXRN',
      OriginalFilename: exeName,
      LegalCopyright: '© 2026 gstemmelin',
    },
    'file-version': context.packager.appInfo.version,
    'product-version': context.packager.appInfo.version,
  });
  console.log(`  • [afterPack] embedded THXRN icon & metadata into ${exeName}`);
};
