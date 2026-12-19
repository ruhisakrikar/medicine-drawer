# The Medicine Drawer

A personal Mac app for keeping the remedies, food-therapy recipes and daily practices I follow, set out like a traditional Chinese medicine cabinet.

Not medical advice. It's a record of what I do.

## What it does

- **Drawers:** each entry is a remedy (方), recipe (膳) or practice (养), with ingredients, method, season, what it helps with, and a dated log.
- **Filters:** by kind, what it helps with, season, and any mix of ingredients. Search covers names, herbs and notes.
- **Pantry:** every ingredient across all entries, A to Z.
- **Drafts:** anything typed in the form is saved as a draft straight away, including if the app is quit midway.
- **Numbered steps:** the Method box numbers steps as you type.
- **Backups:** File menu and footer buttons back up to, or restore from, a JSON file.
- **Accessibility:** built to WCAG 2.2 AA. It works by keyboard, labels everything for screen readers, keeps focus inside open entries, and supports light and dark mode.

Data stays on the Mac, in `~/Library/Application Support/The Medicine Drawer/journal.json`, with the previous save kept as `journal.previous.json`. Nothing is sent over the network.

## Project layout

```
app/index.html     the whole interface (HTML, CSS, JS in one file)
app/fonts/         Inter, bundled so it works offline (SIL Open Font License)
main.js            Electron main process: window, menus, saving to disk
preload.js         the small bridge the page uses to load and save
build/             app icon (icon.icns) and the files used to make it
scripts/           update-medicine-drawer.sh, installs a new build on the Mac
```

## Run and build

Needs Node.js 18 or later.

```bash
npm install
npm start
```

`npm start` opens the app in development mode.

To make the Mac app (Apple silicon) and zip it:

```bash
npm run package
npm run zip
```

The app lands in `dist/`. It isn't signed with an Apple developer ID, so after copying it to Applications, sign it locally once:

```bash
for a in /Applications/The\ Medicine\ Drawer*.app; do xattr -cr "$a"; codesign --force --deep -s - "$a"; done
```

Or put the zip and `scripts/update-medicine-drawer.sh` in Downloads and run:

```bash
bash ~/Downloads/update-medicine-drawer.sh
```

That quits the app, replaces it in Applications, signs it and reopens it. Saved entries aren't touched.

## Credits

Inter typeface © The Inter Project Authors, SIL Open Font License 1.1 (`app/fonts/Inter-OFL.txt`).
