# The Medicine Drawer

[![CI](https://github.com/ruhisakrikar/medicine-drawer/actions/workflows/ci.yml/badge.svg)](https://github.com/ruhisakrikar/medicine-drawer/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/ruhisakrikar/medicine-drawer)](https://github.com/ruhisakrikar/medicine-drawer/releases/latest)
[![MIT licence](https://img.shields.io/badge/licence-MIT-2a6553)](LICENSE)

A personal Mac app for the remedies, food-therapy recipes and daily practices I follow, laid out like a traditional Chinese medicine cabinet.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/cabinet-dark.png">
  <img alt="The cabinet: a grid of labelled drawers, with filters for kind, what it helps with, season and ingredients above it." src="docs/screenshots/cabinet-light.png">
</picture>

It's a journal, not a reference: it holds what I actually do, and stays out of the way. Not medical advice.

## Features

- **Drawers.** Each entry is a remedy (方), recipe (膳) or practice (养), with ingredients, method, timing, season, what it helps with, and a dated log of notes.
- **Filters that combine.** Filter by kind, what it helps with, season and any mix of ingredients (searchable, A–Z), and search across names, herbs and notes.
- **Pantry.** Every ingredient across every entry, in one alphabetical list.
- **Drafts.** The form saves as you type, so quitting midway loses nothing. Drafts come back from a row above the cabinet.
- **Numbered steps.** The Method box numbers steps as you type and renumbers them as you edit. Steps are stored without the numbers.
- **Undo.** Deleting an entry, a note or a draft can be undone.
- **Backups.** Back up to, or restore from, a single JSON file.
- **Accessible.** Built to WCAG 2.2 AA and tested with axe-core on every push. See [ACCESSIBILITY.md](ACCESSIBILITY.md).

<table>
  <tr>
    <td width="50%"><img alt="An open entry for ginger and red date tea, showing what it helps with, timing, ingredients, numbered method and notes." src="docs/screenshots/entry.png"></td>
    <td width="50%"><img alt="The entry form with the name, kind, what it helps with and season filled in." src="docs/screenshots/form.png"></td>
  </tr>
  <tr>
    <td align="center">An entry</td>
    <td align="center">Adding one</td>
  </tr>
</table>

<p align="center">
  <img alt="Typing into the Method box: each new line is numbered automatically, and inserting a step renumbers the rest." src="docs/screenshots/numbered-steps.gif" width="640">
</p>

## Install

1. Download the latest `.zip` from [Releases](https://github.com/ruhisakrikar/medicine-drawer/releases/latest) and unzip it. It's built for Apple silicon Macs.
2. Drag **The Medicine Drawer** into Applications.
3. The app isn't notarised with an Apple developer ID, so macOS will say it's damaged until it's signed locally. Run this once in Terminal:

   ```bash
   for a in /Applications/The\ Medicine\ Drawer*.app; do xattr -cr "$a"; codesign --force --deep -s - "$a"; done
   ```

To update later, quit the app, replace it in Applications and run the same line. Or put the new zip and [`scripts/update-medicine-drawer.sh`](scripts/update-medicine-drawer.sh) in Downloads and run `bash ~/Downloads/update-medicine-drawer.sh`. Your entries aren't touched either way.

## Privacy

Everything stays on the Mac, in `~/Library/Application Support/The Medicine Drawer/journal.json`, with the previous save kept alongside as `journal.previous.json`. The app makes no network requests, and its Content Security Policy blocks them.

## Development

Needs Node.js 20 or later.

```bash
npm install
npm start
```

| Command           | What it does                                                                     |
| ----------------- | -------------------------------------------------------------------------------- |
| `npm start`       | Opens the app in development mode                                                |
| `npm test`        | Runs the Playwright suite (cabinet, filters, drafts, steps, Undo, accessibility) |
| `npm run lint`    | ESLint                                                                           |
| `npm run format`  | Prettier                                                                         |
| `npm run check`   | Lint, format check and tests, as CI runs them                                    |
| `npm run package` | Builds the Mac app into `dist/`                                                  |
| `npm run zip`     | Zips the built app for a release                                                 |

The tests drive the interface in Chromium through its browser storage fallback, so they run anywhere without Electron.

### Project structure

```
app/
  index.html        markup
  styles.css        styles, light and dark
  app.js            interface logic
  fonts/            Inter, bundled so the app works offline
main.js             Electron main process: window, menus, saving to disk
preload.js          the small bridge the page uses to load and save
tests/              Playwright tests
build/              app icon and the files used to make it
scripts/            installer for new builds
docs/screenshots/   images for this README
.github/workflows/  CI
```

## Roadmap

- One-click "did this today" logging from the cabinet
- "What can I make with what I have": match the pantry against recipes, with a shopping list for the rest
- Optional backups to iCloud Drive

## Licence

[MIT](LICENSE) © Ruhi Sakrikar. The bundled Inter typeface is © The Inter Project Authors, under the [SIL Open Font License 1.1](app/fonts/Inter-OFL.txt).
