#!/bin/sh
# Puts the fast build on a TCL Google TV from a Mac or Linux computer on the same Wi-Fi:
#   TV_IP=192.168.1.26 sh custom/install-tcl.sh
#   TV_IP=192.168.1.26 APK=couch-tv-home.apk sh custom/install-tcl.sh     (any other build, for example to go back)
# The first time, the official app has to come off first (its signature is another one), which clears
# the home's saved settings on the TV: this asks before it does that.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
: "${TV_IP:?Set TV_IP to the address of the TV, for example TV_IP=192.168.1.26}"
export TV_IP
APK=${APK:-$ROOT/dist/couch-tv-home-fast.apk}
case "$APK" in /*) ;; *) APK="$(pwd)/$APK" ;; esac
export APK
# The household's own settings: couch-tv-config.json beside the app file, else config.json in this folder
if [ -z "${COUCH_CONFIG:-}" ] && [ -f "$(dirname "$APK")/couch-tv-config.json" ]; then COUCH_CONFIG="$(dirname "$APK")/couch-tv-config.json"; fi
[ -z "${COUCH_CONFIG:-}" ] || { export COUCH_CONFIG; echo "Settings: $COUCH_CONFIG"; }
PY=${PY:-$ROOT/.venv/bin/python}
PKG=app.couchtv.launcher
tv() { "$PY" "$ROOT/tv-home/tools/tvadb.py" "$@"; }
[ -f "$APK" ] || { echo "No app at $APK"; exit 1; }
[ -x "$PY" ] || { echo "No Python setup yet. Run: python3.13 -m venv .venv && .venv/bin/pip install -r bridge/requirements.txt"; exit 1; }
tv ping

LOG=$(mktemp)
trap 'rm -f "$LOG" "$LOG.rc"' EXIT
apply() { { sh "$ROOT/tv-home/tools/apply.sh" 2>&1; echo $? > "$LOG.rc"; } | tee "$LOG"; return "$(cat "$LOG.rc")"; }
echo "Installing (this can take a few minutes on a TCL)..."
if ! apply; then
  grep -q "UPDATE_INCOMPATIBLE\|signatures do not match\|VERSION_DOWNGRADE" "$LOG" || exit 1
  echo
  echo "That is expected the first time: the Couch TV on the TV now is signed with another key (or is newer),"
  echo "so it has to come off first. That clears its settings on the TV: app order, look, town."
  echo "Your other apps and their sign-ins are not touched."
  printf "Remove it and install this one? Type yes: "
  read -r answer
  [ "$answer" = yes ] || { echo "Stopped. The Couch TV you had is still there."; exit 1; }
  tv shell "pm uninstall $PKG"
  apply
fi

# TCL's own boot manager stops the Home button watch unless it is allowed (docs/TROUBLESHOOTING.md)
tv shell "appops set $PKG AUTO_START allow" || echo "This TV has no AUTO_START setting: fine if it is not a TCL."
echo
echo "Done. On the TV, once, with the remote: Settings, Accessibility, switch on"
echo "\"Home button watch\" and \"Home gear button\". Then restart the TV and press Home."
