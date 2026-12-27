#!/bin/sh
# Builds the fast TV home: dist/couch-tv-home-fast.apk. Needs Node 20+, JDK 21 and the Android SDK
# (docs/SETUP.md, "Building the app"). COUCHTV_KEYSTORE=<file> signs it with your own key: use the
# same one every time, or the TV refuses the next version as an update.
# LANGS=en,en-GB,es keeps more languages.
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
[ -d "$ROOT/custom/node_modules" ] || (cd "$ROOT/custom" && npm ci --no-audit --no-fund --loglevel=error)
node "$ROOT/custom/fast-web.mjs" "$ROOT/build/fast-web" "${LANGS:-en,en-GB}"
# the five extra scenes (extra-scenes/README.md has the photo credits), for home.my_scenes
mkdir -p "$ROOT/build/fast-web/backgrounds/mine"
cp "$ROOT"/extra-scenes/scene-* "$ROOT/build/fast-web/backgrounds/mine/"
# updateRepo is empty: the official releases are signed with another key, so the TV could never install one over this
"$ROOT/tv-home/android/gradlew" -p "$ROOT/tv-home/android" --no-daemon -q assembleRelease \
  "-PwebDir=$ROOT/build/fast-web" "-PconfigJson=${CONFIG:-$ROOT/config.example.json}" -PupdateRepo= ${GRADLE_EXTRA:-}
mkdir -p "$ROOT/dist"
cp "$ROOT/tv-home/android/app/build/outputs/apk/release/app-release.apk" "$ROOT/dist/couch-tv-home-fast.apk"
echo "$ROOT/dist/couch-tv-home-fast.apk"
