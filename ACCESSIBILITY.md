# Accessibility

The Medicine Drawer aims to meet [WCAG 2.2](https://www.w3.org/TR/WCAG22/) at level AA.

## What's in place

- **Keyboard:** every control can be reached and used from the keyboard.
  - A "Skip to drawers" link is the first stop.
  - Focus is always visible.
  - ⌘N opens a new entry and ⌘F jumps to search.
- **Dialogs:** entries open in a native modal `<dialog>`.
  - Focus moves to the entry's title and stays inside the dialog.
  - Esc closes it and returns focus to the drawer that opened it.
- **Screen readers:**
  - Headings and landmarks structure the page.
  - Filter groups and form fieldsets are labelled.
  - Drawers announce their kind and whether they're paused.
  - The filtered count is announced as it changes.
  - Chinese characters that only decorate an English label are hidden from assistive technology, and user-entered Chinese names are marked `lang="zh"`.
- **Forms:**
  - Every field has a visible label.
  - A missing name shows a written error that's linked to the field.
  - Drafts are saved continuously, so nothing typed is lost.
- **Colour and contrast:**
  - Text contrast is at least 5.6:1 and control borders at least 3.5:1, in light and dark mode.
  - State is never shown by colour alone: pressed filters use `aria-pressed`, and paused entries say "Paused".
- **Timing:** the Undo message stays for 8 seconds and pauses while the pointer or keyboard focus is on it.
- **Reflow and motion:**
  - The layout works at 320px wide without sideways scrolling.
  - Motion is reduced when the system asks for it.
  - Forced-colours mode keeps controls outlined.

## How it's tested

Every push runs the Playwright suite in `tests/` on GitHub Actions:

- **Automated audit:** [axe-core](https://github.com/dequelabs/axe-core) checks for WCAG 2.2 A and AA rules on the main page, an open entry, and the form with an error showing, in light and dark mode.
- **Behaviour tests:** keyboard tests cover the skip link, dialog focus and its return, accessible names, and reflow at 320px.

## Known limits

- Automated checks don't prove conformance on their own. A manual pass with VoiceOver is still to be done.
- Screen readers may pause briefly before the kind in a drawer's name ("Ginger tea, recipe") because of how the label is built. It doesn't change what's read.

If something gets in your way, please [open an issue](https://github.com/ruhisakrikar/medicine-drawer/issues).
