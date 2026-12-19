#!/bin/bash
# Installs the newest Medicine Drawer download from ~/Downloads into /Applications.
# Your entries live in ~/Library/Application Support, not in the app, so they are not touched.

NAME="The Medicine Drawer"
DL="$HOME/Downloads"

echo "Closing $NAME if it's open..."
osascript -e "quit app \"$NAME\"" >/dev/null 2>&1
sleep 2

# Newest zip in Downloads, or (if Safari already unzipped it) the newest unzipped app.
ZIP=$(ls -t "$DL"/The-Medicine-Drawer-*.zip 2>/dev/null | head -1)
TMP=$(mktemp -d)
APP=""
if [ -n "$ZIP" ]; then
  echo "Using $(basename "$ZIP")"
  ditto -x -k "$ZIP" "$TMP"
  APP=$(find "$TMP" -maxdepth 3 -name "$NAME.app" -type d | head -1)
else
  APP=$(find "$DL" -maxdepth 3 -name "$NAME*.app" -type d -print0 2>/dev/null | xargs -0 ls -dt 2>/dev/null | head -1)
  [ -n "$APP" ] && echo "Using $APP"
fi

if [ -z "$APP" ]; then
  echo "Couldn't find a Medicine Drawer download in your Downloads folder. Nothing was changed."
  rm -rf "$TMP"
else
  echo "Replacing the app in Applications..."
  rm -rf "/Applications/$NAME.app" "/Applications/$NAME "[0-9]*.app
  ditto "$APP" "/Applications/$NAME.app"
  xattr -cr "/Applications/$NAME.app"
  codesign --force --deep -s - "/Applications/$NAME.app" 2>/dev/null
  rm -rf "$TMP"
  echo "Done. Opening $NAME."
  open "/Applications/$NAME.app"
fi
