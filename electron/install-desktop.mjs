// `npm run app:install`: adds Lantern Fist to the Ubuntu app grid (current user only, no sudo).
// Remove it again with: rm ~/.local/share/applications/lantern-fist.desktop
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

if (process.platform !== 'linux') {
  console.log('On Windows, use `npm run app:win` and run the installer in release/.');
  process.exit(0);
}
const root = path.resolve(import.meta.dirname, '..');
const exe = path.join(root, 'release', 'linux-unpacked', 'lantern-fist');
if (!fs.existsSync(exe)) throw new Error(`build first: ${exe} is missing`);
const dir = path.join(os.homedir(), '.local', 'share', 'applications');
fs.mkdirSync(dir, { recursive: true });
const file = path.join(dir, 'lantern-fist.desktop');
fs.writeFileSync(file, `[Desktop Entry]
Type=Application
Name=Lantern Fist
Comment=16-bit style 1v1 fighting game
Exec="${exe}"${process.env.LANTERN_NO_SANDBOX ? ' --no-sandbox' : ''}
Icon=${path.join(root, 'electron', 'icon.png')}
Terminal=false
Categories=Game;ActionGame;
StartupWMClass=lantern-fist
`);
console.log(`Installed ${file}\nLantern Fist is now in your app grid (press Super and type "Lantern").`);
if (!fs.existsSync('/etc/apparmor.d/lantern-fist') && fs.existsSync('/proc/sys/kernel/apparmor_restrict_unprivileged_userns')
  && fs.readFileSync('/proc/sys/kernel/apparmor_restrict_unprivileged_userns', 'utf8').trim() === '1') {
  console.log('\nOne-time step on this Ubuntu (the icon crashes without it):\n  sudo sh electron/allow-sandbox.sh');
}
