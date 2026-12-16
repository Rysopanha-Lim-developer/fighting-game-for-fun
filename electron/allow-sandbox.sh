#!/bin/sh
# Ubuntu 24.04+ blocks the user namespaces Electron's sandbox needs, so the app-grid launcher
# crashes ("SUID sandbox helper binary ... not configured correctly"). This adds an AppArmor
# rule for this one binary, the same kind Ubuntu uses for VS Code and Chrome. Keeps the sandbox on.
# Run once: sudo sh electron/allow-sandbox.sh      Undo: sudo rm /etc/apparmor.d/lantern-fist && sudo systemctl reload apparmor
set -e
EXE="$(cd "$(dirname "$0")/.." && pwd)/release/linux-unpacked/lantern-fist"
cat > /etc/apparmor.d/lantern-fist <<PROFILE
# Lantern Fist (Electron): allows everything, only grants user namespaces for Chromium's sandbox.
abi <abi/4.0>,
include <tunables/global>

profile lantern-fist "$EXE" flags=(unconfined) {
  userns,

  include if exists <local/lantern-fist>
}
PROFILE
apparmor_parser -r /etc/apparmor.d/lantern-fist
echo "AppArmor rule added for $EXE. The Lantern Fist icon will now start the game."
