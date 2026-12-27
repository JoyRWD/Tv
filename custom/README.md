# The fast build for a TCL Google TV

This is [couch-tv](https://github.com/Seagey/couch-tv) 0.13.45 (MIT licence, by Seagey and contributors), changed to
start sooner and answer the remote quicker on one TCL Smart TV Pro (Android TV 14). It looks the same.

| Change | Where | What it does |
|---|---|---|
| Smaller, joined page | `custom/fast-web.mjs` | 44 script files (4.13 MB) become 3 (1.41 MB) and 3 stylesheets become 1. English only: the other languages' words are left out |
| Quicker movement | `custom/fast.css` | The highlight and the rows move in about half the time |
| Scenes change every 60 s, not 20 | `config.example.json` | A third of the full-screen fades |
| Your own dock | `home.app_order`, `home.inputs` | Only your apps in the dock, in your order. A console tile found by name, or the inputs menu when the TV does not name it |
| Five extra scenes, a start-up progress bar | from couch-tv's main | Not yet in a release |
| Clock redraws only when it changes | upstream commit `9678f137` | From couch-tv's main, not yet in a release |

The Updates screen is off in this build: the official releases are signed with another key and could not install over it.

## Install or update (Mac, same Wi-Fi as the TV)

    TV_IP=<the TV's address> sh custom/install-tcl.sh

It uses `dist/couch-tv-home-fast.apk`, or `APK=<file>`.

## Go back to the official app

    curl -L -o couch-tv-home.apk https://github.com/Seagey/couch-tv/releases/latest/download/couch-tv-home.apk
    TV_IP=<the TV's address> APK=couch-tv-home.apk sh custom/install-tcl.sh

## Build it, or move to a newer couch-tv

    git remote add upstream https://github.com/Seagey/couch-tv.git
    git fetch upstream --tags && git merge v<new version>
    COUCHTV_KEYSTORE=<your couch-tv-fast.keystore> sh custom/build.sh

Keep the keystore file. A build signed with another key only installs after the old one is removed, which clears the
home's settings. It is not in this repository on purpose. `LANGS=en,en-GB,es` keeps more languages.
