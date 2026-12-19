'use strict';

(() => {
  /* ==========================================================================
     Constants
     ========================================================================== */

  const KINDS = {
    remedy: { zh: '方', label: 'Remedy', plural: 'Remedies' },
    recipe: { zh: '膳', label: 'Recipe', plural: 'Recipes' },
    practice: { zh: '养', label: 'Practice', plural: 'Practices' },
  };
  const HELPS = [
    'Sleep',
    'Digestion',
    'Energy',
    'Stress & calm',
    'Skin',
    'Cycle',
    'Immunity',
    'Aches & pain',
  ];
  const SEASONS = [
    { key: 'spring', zh: '春', label: 'Spring' },
    { key: 'summer', zh: '夏', label: 'Summer' },
    { key: 'autumn', zh: '秋', label: 'Autumn' },
    { key: 'winter', zh: '冬', label: 'Winter' },
  ];
  /* January → December */
  const SEASON_BY_MONTH = [0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 0].map(
    (n) => ['winter', 'spring', 'summer', 'autumn'][n],
  );
  const TIMES = { morning: 'Morning', midday: 'Midday', evening: 'Evening', asneeded: 'As needed' };
  const NATURES = { warm: 'Warming 温', neutral: 'Neutral 平', cool: 'Cooling 凉' };
  /* text fields in the form, by id suffix (#f-name, #f-zh, …) and entry property */
  const FORM_FIELDS = [
    'name',
    'zh',
    'purpose',
    'nature',
    'timing',
    'dose',
    'status',
    'ingr',
    'steps',
    'source',
    'tags',
    'notes',
  ];
  const NO_FILTERS = () => ({ kind: 'all', help: '', season: '', ingredients: [] });
  const STORAGE_KEY = 'medicine-drawer-v1';
  const SAVE_DELAY_MS = 150;
  const TOAST_MS = 8000;

  /* ==========================================================================
     Helpers
     ========================================================================== */

  const $ = (id) => document.getElementById(id);
  const $$ = (selector) => [...document.querySelectorAll(selector)];

  const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESCAPES[c]);

  const kindKey = (kind) => (KINDS[kind] ? kind : 'remedy');
  const kindOf = (entry) => KINDS[kindKey(entry.kind)];
  const currentSeason = () => SEASON_BY_MONTH[new Date().getMonth()];
  const lines = (text) =>
    String(text || '')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const uid = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const byNewest = (a, b) => String(b.d).localeCompare(String(a.d)) || (b.ts || 0) - (a.ts || 0);

  /* dates: notes are keyed by local day, "2026-12-03" */
  const dayKey = (date) =>
    [date.getFullYear(), date.getMonth() + 1, date.getDate()]
      .map((n, i) => (i ? String(n).padStart(2, '0') : n))
      .join('-');

  const formatDay = (key) => {
    const [y, m, d] = String(key).split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: new Date().getFullYear() === y ? undefined : 'numeric',
    });
  };

  const timeAgo = (ts) => {
    if (!ts) return '';
    const seconds = (Date.now() - ts) / 1000;
    if (seconds < 3600) return 'just now';
    if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
    if (seconds < 86400 * 30) return `${Math.round(seconds / 86400)}d ago`;
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };

  /* step numbers are shown in the Method box while editing and stored without them */
  const STEP_NUMBER = /^\s*\d+[.)](\s+|$)/;
  const stripStepNumbers = (text) =>
    String(text || '')
      .split('\n')
      .map((line) => line.replace(STEP_NUMBER, ''))
      .join('\n');

  /* number every line that has text (or already had a number), keep blank lines blank */
  function numberSteps(text) {
    let n = 0;
    return String(text || '')
      .split('\n')
      .map((line) => {
        const hadNumber = STEP_NUMBER.test(line);
        const body = line.replace(STEP_NUMBER, '');
        return body.trim() || hadNumber ? `${++n}. ${body}` : body;
      })
      .join('\n');
  }

  /* "3 slices fresh ginger, sliced" → "ginger" */
  const UNITS =
    '(?:g|gram|grams|kg|mg|ml|l|liter|liters|litre|litres|oz|tsp|teaspoons?|tbsp|tablespoons?|' +
    'cups?|slices?|pieces?|pcs|pinch(?:es)?|handfuls?|dash(?:es)?|drops?|sprigs?|stalks?|cloves?|' +
    'bunch(?:es)?|thumb|inch|cm|bowls?|knobs?)';
  const LEADING_UNIT = new RegExp(`^${UNITS}\\.?\\s+(?:of\\s+)?`);

  function ingredientName(line) {
    const name = line
      .toLowerCase()
      .split(/[,(;]/)[0]
      .replace(/^[\s\d/.½¼¾⅓⅔~–-]+(?:to\s+[\d/.]+\s*)?/, '')
      .replace(LEADING_UNIT, '')
      .replace(/^(?:fresh|dried|raw|organic|whole|small|large|a few|few)\s+/g, '')
      .replace(/^(?:fresh|dried|raw)\s+/, '')
      .trim();
    return name.length > 1 ? name : '';
  }
  const ingredientsOf = (entry) => [
    ...new Set(lines(entry.ingr).map(ingredientName).filter(Boolean)),
  ];

  /* ==========================================================================
     State
     ========================================================================== */

  let entries = [];
  let drafts = {}; /* key → { data, id, ts }; key is the entry id, or "new:<id>" */
  let loaded = false;
  let filters = NO_FILTERS();
  let openEntryId = null; /* entry shown in the sheet, or being edited */
  let draftKey = null; /* draft the form is writing to */
  let draftBaseline = ''; /* the form's starting values, so unchanged forms leave no draft */
  let undoPayload = null;
  let toastTimer = null;
  let sheetOpener = null;

  /* ==========================================================================
     Storage: a JSON file on the Mac via the preload bridge, or localStorage
     when the page is opened in a browser
     ========================================================================== */

  const store = window.store;
  const asDrafts = (value) =>
    value && typeof value === 'object' && !Array.isArray(value) ? value : {};

  async function load() {
    try {
      if (store) {
        const data = await store.load();
        entries = Array.isArray(data?.items) ? data.items : [];
        drafts = asDrafts(data?.drafts);
        $('mode').textContent = '';
      } else {
        entries = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        drafts = asDrafts(JSON.parse(localStorage.getItem(`${STORAGE_KEY}-drafts`) || '{}'));
        $('mode').textContent = 'Preview: saving in this browser only.';
      }
    } catch {
      entries = [];
      drafts = {};
      $('mode').textContent = "Couldn't open your saved drawers.";
    }
    loaded = true;
    renderAll();
  }

  const snapshot = () => ({ version: 1, saved: Date.now(), items: entries, drafts });

  function saveToBrowser() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    localStorage.setItem(`${STORAGE_KEY}-drafts`, JSON.stringify(drafts));
  }

  let pendingSave = null;
  function persist() {
    clearTimeout(pendingSave);
    pendingSave = setTimeout(async () => {
      pendingSave = null;
      try {
        if (store) await store.save(snapshot());
        else saveToBrowser();
      } catch {
        toast("Couldn't save. Try again.");
      }
    }, SAVE_DELAY_MS);
  }

  /* if the window closes with a save still waiting, write it synchronously first */
  function flushPendingSave() {
    if (pendingSave === null || !loaded) return;
    clearTimeout(pendingSave);
    pendingSave = null;
    try {
      if (!store) saveToBrowser();
      else if (store.saveSync) store.saveSync(snapshot());
      else store.save(snapshot());
    } catch {
      /* nothing more can be done while the window is closing */
    }
  }

  function putEntry(entry) {
    const index = entries.findIndex((e) => e.id === entry.id);
    if (index < 0) entries.push(entry);
    else entries[index] = entry;
    persist();
    renderAll();
  }

  function deleteEntry(id) {
    entries = entries.filter((e) => e.id !== id);
    persist();
    renderAll();
  }

  const findEntry = (id) => entries.find((e) => e.id === id);

  /* ==========================================================================
     Filters
     ========================================================================== */

  function renderFilterChips() {
    const tabs = [
      ['all', '', 'All'],
      ...Object.entries(KINDS).map(([k, v]) => [k, v.zh, v.plural]),
    ];
    $('tabs').innerHTML = tabs
      .map(
        ([key, zh, label]) =>
          `<button type="button" data-k="${key}" aria-pressed="${key === 'all'}">` +
          `${zh ? `<b aria-hidden="true">${zh}</b>` : ''}${label}</button>`,
      )
      .join('');

    $('helpF').insertAdjacentHTML(
      'beforeend',
      HELPS.map(
        (h) =>
          `<button type="button" class="chip" data-help="${esc(h)}" aria-pressed="false">${esc(h)}</button>`,
      ).join(''),
    );

    $('seasF').insertAdjacentHTML(
      'beforeend',
      SEASONS.map(
        (s) =>
          `<button type="button" class="chip" data-seas="${s.key}" aria-pressed="false">` +
          `<span class="zh" aria-hidden="true">${s.zh}</span>${s.label}` +
          `${s.key === currentSeason() ? '<span class="now">now</span>' : ''}</button>`,
      ).join(''),
    );

    $('fHelps').insertAdjacentHTML(
      'beforeend',
      HELPS.map(
        (h, n) => `<label><input type="checkbox" id="h-${n}" value="${esc(h)}">${esc(h)}</label>`,
      ).join(''),
    );

    $('fSeas').insertAdjacentHTML(
      'beforeend',
      SEASONS.map(
        (s) =>
          `<label><input type="checkbox" id="s-${s.key}" value="${s.key}"><b aria-hidden="true">${s.zh}</b>${s.label}</label>`,
      ).join(''),
    );
  }

  const searchText = () => $('q').value.trim().toLowerCase();
  const anyFilter = () =>
    filters.kind !== 'all' ||
    filters.help ||
    filters.season ||
    filters.ingredients.length ||
    searchText();

  function matchesFilters(entry) {
    const query = searchText();
    if (filters.kind !== 'all' && entry.kind !== filters.kind) return false;
    if (filters.help && !(entry.helps || []).includes(filters.help)) return false;
    if (filters.season && !(entry.seasons || []).includes(filters.season)) return false;
    if (filters.ingredients.length) {
      const has = ingredientsOf(entry);
      if (!filters.ingredients.every((name) => has.includes(name))) return false;
    }
    if (!query) return true;
    const haystack = [
      entry.name,
      entry.zh,
      entry.purpose,
      entry.ingr,
      entry.steps,
      entry.tags,
      entry.notes,
      entry.source,
      (entry.helps || []).join(' '),
      (entry.log || []).map((note) => note.t).join(' '),
    ];
    return haystack.join(' ').toLowerCase().includes(query);
  }

  function syncFilterControls() {
    $$('[data-k]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === filters.kind));
    $$('[data-help]').forEach((b) =>
      b.setAttribute('aria-pressed', b.dataset.help === filters.help),
    );
    $$('[data-seas]').forEach((b) =>
      b.setAttribute('aria-pressed', b.dataset.seas === filters.season),
    );
    $$('#pantry [data-ing]').forEach((b) =>
      b.setAttribute('aria-pressed', filters.ingredients.includes(b.dataset.ing)),
    );
    const count = filters.ingredients.length;
    $('ingLbl').textContent =
      count === 0 ? 'Ingredients' : count === 1 ? filters.ingredients[0] : `${count} ingredients`;
    $('ingBtn').classList.toggle('on', count > 0);
    $('clear').hidden = !anyFilter();
  }

  /* ==========================================================================
     Main page
     ========================================================================== */

  function pantry() {
    const counts = new Map();
    entries.forEach((e) =>
      ingredientsOf(e).forEach((name) => counts.set(name, (counts.get(name) || 0) + 1)),
    );
    return [...counts].sort((a, b) => a[0].localeCompare(b[0]));
  }

  const EMPTY_SLOT =
    '<button type="button" class="dr empty" data-new="1" tabindex="-1" aria-hidden="true">' +
    '<span class="lab"><span class="n"></span></span><span class="pull"></span></button>';
  const ADD_SLOT =
    '<button type="button" class="dr empty" data-new="1"><span class="lab"><span class="n">+ add</span>' +
    '<span class="sr"> a new entry</span></span><span class="pull" aria-hidden="true"></span></button>';
  const LOADING_SLOT =
    '<div class="dr empty" aria-hidden="true"><span class="lab"><span class="n">·</span></span>' +
    '<span class="pull"></span></div>';

  function drawerButton(entry) {
    const kind = kindOf(entry);
    const paused = entry.status === 'resting';
    /* named from its own text, so screen readers hear "Ginger tea, recipe, paused" */
    return (
      `<button type="button" class="dr${paused ? ' rest' : ''}" data-open="${esc(entry.id)}" data-kind="${kindKey(entry.kind)}">` +
      `<span class="lab"><span class="k" aria-hidden="true">${kind.zh}</span>` +
      `<span class="n">${esc(entry.name)}</span>` +
      (entry.zh ? `<span class="c" lang="zh">${esc(entry.zh)}</span>` : '') +
      `<span class="sr">, ${kind.label.toLowerCase()}${paused ? ', paused' : ''}</span>` +
      (paused ? '<span class="ps" aria-hidden="true">Paused</span>' : '') +
      '</span><span class="pull" aria-hidden="true"></span></button>'
    );
  }

  function renderDrawers() {
    const cabinet = $('drawers');
    if (!loaded) {
      cabinet.innerHTML = LOADING_SLOT.repeat(12);
      return;
    }
    const season = currentSeason();
    const inSeason = (e) => (e.seasons || []).includes(season);
    /* in use before paused, in season first, then by kind and name */
    const visible = [...entries]
      .sort(
        (a, b) =>
          (a.status === 'resting') - (b.status === 'resting') ||
          inSeason(b) - inSeason(a) ||
          (a.kind || '').localeCompare(b.kind || '') ||
          a.name.localeCompare(b.name),
      )
      .filter(matchesFilters);

    /* fill the last row with empty drawers; the first is the real "add" button */
    const columns = innerWidth <= 560 ? 2 : innerWidth <= 1000 ? 4 : 6;
    const slots = Math.max(
      anyFilter() ? columns : 12,
      Math.ceil((visible.length + 1) / columns) * columns,
    );
    const empties = slots - visible.length;
    cabinet.innerHTML =
      visible.map(drawerButton).join('') + ADD_SLOT + EMPTY_SLOT.repeat(Math.max(0, empties - 1));

    const total = entries.length;
    let caption;
    if (!total) caption = 'An empty cabinet. Click any drawer to fill it.';
    else if (!anyFilter()) caption = `${plural(total, 'drawer', 'drawers')} · in-season ones first`;
    else if (visible.length) caption = `${visible.length} of ${total} drawers`;
    else caption = 'Nothing here yet. Use + add to start this drawer.';
    $('capL').textContent = caption;

    syncFilterControls();
  }

  function renderRecent() {
    const recent = [...entries].sort((a, b) => (b.updated || 0) - (a.updated || 0)).slice(0, 6);
    $('recent').innerHTML = recent.length
      ? recent
          .map(
            (e) =>
              `<button type="button" class="row" data-open="${esc(e.id)}" data-kind="${kindKey(e.kind)}">` +
              `<span class="k" aria-hidden="true">${kindOf(e).zh}</span>` +
              `<span><b>${esc(e.name)}</b><small>${esc(e.purpose || (e.helps || []).join(', ') || TIMES[e.timing] || '')}</small></span>` +
              `<time>${timeAgo(e.updated)}</time></button>`,
          )
          .join('')
      : '<p class="none">Entries you add or edit show up here.</p>';
  }

  function renderLatestNotes() {
    const notes = entries.flatMap((entry) => (entry.log || []).map((note) => ({ entry, note })));
    notes.sort((a, b) => byNewest(a.note, b.note));
    $('notesAll').innerHTML = notes.length
      ? notes
          .slice(0, 6)
          .map(
            ({ entry, note }) =>
              `<button type="button" class="row" data-open="${esc(entry.id)}">` +
              `<span><q>${esc(note.t)}</q><small>${esc(entry.name)}</small></span>` +
              `<time>${esc(formatDay(note.d))}</time></button>`,
          )
          .join('')
      : '<p class="none">Open a drawer and add a dated note, like "used less ginger, better".</p>';
  }

  function renderPantry() {
    const list = pantry();
    $('pantry').innerHTML = list.length
      ? list
          .map(
            ([name, count]) =>
              `<button type="button" data-ing="${esc(name)}" aria-pressed="${filters.ingredients.includes(name)}">` +
              `${esc(name)}<span aria-hidden="true">${count}</span>` +
              `<span class="sr">, in ${plural(count, 'entry', 'entries')}</span></button>`,
          )
          .join('')
      : '<p class="none">Ingredients you list in your recipes will collect here.</p>';

    /* drop ingredient filters for ingredients that no longer exist */
    filters.ingredients = filters.ingredients.filter((name) => list.some(([n]) => n === name));
    if (!$('ingPop').hidden) renderIngredientPicker();
  }

  function renderDrafts() {
    const list = Object.entries(drafts)
      .filter(([, draft]) => draft?.data)
      .sort((a, b) => (b[1].ts || 0) - (a[1].ts || 0));
    const strip = $('drafts');
    strip.hidden = !list.length;
    strip.innerHTML = list.length
      ? '<h2 id="dftH">Drafts</h2>' +
        list
          .map(([key, draft]) => {
            const name = esc(draft.data.name.trim() || 'Untitled');
            const isEdit = draft.id && findEntry(draft.id);
            return (
              `<span class="dft"><button type="button" data-draft="${esc(key)}">${name}` +
              `<small>${isEdit ? 'edits' : 'new'} · ${timeAgo(draft.ts)}</small></button>` +
              `<button type="button" data-ddel="${esc(key)}" aria-label="Discard draft: ${name}">×</button></span>`
            );
          })
          .join('')
      : '';
  }

  function renderAll() {
    renderRecent();
    renderLatestNotes();
    renderPantry();
    renderDrawers();
    renderDrafts();
  }

  /* ingredient filter popover */
  function renderIngredientPicker() {
    const query = $('ingQ').value.trim().toLowerCase();
    const all = pantry();
    const shown = all.filter(([name]) => !query || name.includes(query));
    $('ingList').innerHTML = shown.length
      ? shown
          .map(
            ([name, count]) =>
              `<label><input type="checkbox" data-ingc="${esc(name)}"${filters.ingredients.includes(name) ? ' checked' : ''}>` +
              `${esc(name)}<small>${count}</small></label>`,
          )
          .join('')
      : `<p class="none">${all.length ? 'No ingredient matches that.' : 'Ingredients from your recipes will show up here.'}</p>`;
  }

  function openIngredientPicker() {
    $('ingPop').hidden = false;
    $('ingBtn').setAttribute('aria-expanded', 'true');
    $('ingQ').value = '';
    renderIngredientPicker();
    setTimeout(() => $('ingQ').focus(), 0);
  }

  function closeIngredientPicker() {
    $('ingPop').hidden = true;
    $('ingBtn').setAttribute('aria-expanded', 'false');
  }

  /* ==========================================================================
     Entry sheet: a native modal <dialog>, so focus stays inside and the page
     behind it is inert
     ========================================================================== */

  const sheet = $('ov');

  function openSheet(labelId) {
    sheet.setAttribute('aria-labelledby', labelId);
    if (sheet.open) return;
    sheetOpener = document.activeElement;
    document.body.classList.add('ovopen');
    document.body.style.overflow = 'hidden';
    sheet.showModal();
  }

  function closeSheet() {
    if (sheet.open) sheet.close();
  }

  /* runs however the sheet closes: ×, Esc, a click outside, or code */
  function onSheetClosed() {
    const wasEditing = !$('form').hidden;
    document.body.classList.remove('ovopen');
    document.body.style.overflow = '';
    openEntryId = null;
    if (wasEditing) leaveForm();
    placeToast();
    const returnTo = sheetOpener && document.contains(sheetOpener) ? sheetOpener : $('drawers');
    sheetOpener = null;
    returnTo.focus({ preventScroll: true });
  }

  function entryDetails(entry) {
    const seasons = (entry.seasons || [])
      .map((key) => SEASONS.find((s) => s.key === key))
      .filter(Boolean)
      .map((s) => `${s.zh} ${s.label}`)
      .join(', ');
    return [
      ['Helps with', (entry.helps || []).join(', ')],
      ['Season', seasons],
      ['When', TIMES[entry.timing]],
      ['Nature', NATURES[entry.nature]],
      ['Amount', entry.dose],
      ['Source', entry.source],
      ['Tags', entry.tags],
    ].filter(([, value]) => value);
  }

  function showEntry(id) {
    const entry = findEntry(id);
    if (!entry) return;
    openEntryId = id;
    const kind = kindOf(entry);
    const details = entryDetails(entry);
    const ingredients = lines(entry.ingr);
    const steps = lines(stripStepNumbers(entry.steps));
    const log = (entry.log || []).map((note, index) => ({ ...note, index })).sort(byNewest);
    const draft = drafts[entry.id];

    const section = (title, body) => `<h3>${title}</h3>${body}`;
    const listOf = (tag, cls, items, wrap = (x) => esc(x)) =>
      `<${tag} class="${cls}">${items.map((x) => `<li>${wrap(x)}</li>`).join('')}</${tag}>`;

    $('view').innerHTML = [
      `<p class="kind"><span class="stamp" data-kind="${kindKey(entry.kind)}" aria-hidden="true">${kind.zh}</span>` +
        `${kind.label}${entry.status === 'resting' ? ' · Paused' : ''}</p>`,
      `<h2 id="vTitle" tabindex="-1">${esc(entry.name)}</h2>`,
      entry.zh && `<p class="czh" lang="zh">${esc(entry.zh)}</p>`,
      entry.purpose && `<p class="why">${esc(entry.purpose)}</p>`,
      draft &&
        `<div class="dnote"><span>You have unsaved edits to this from ${timeAgo(draft.ts)}.</span>` +
          `<button type="button" class="linkb" data-draft="${esc(entry.id)}">Continue editing</button></div>`,
      details.length &&
        `<dl class="facts">${details.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`,
      ingredients.length &&
        section(
          entry.kind === 'practice' ? 'What I need' : 'Ingredients',
          listOf('ul', 'ing', ingredients),
        ),
      steps.length &&
        section(
          'Method',
          listOf('ol', 'steps', steps, (s) => `<span>${esc(s)}</span>`),
        ),
      entry.notes && section('Notes', `<p class="txt">${esc(entry.notes)}</p>`),
      section(
        'Log',
        log.length
          ? `<ul class="notes">${log
              .map(
                (note) =>
                  `<li><time>${esc(formatDay(note.d))}</time><span>${esc(note.t)}</span>` +
                  `<button type="button" data-delnote="${note.index}" aria-label="Delete note from ${esc(formatDay(note.d))}">×</button></li>`,
              )
              .join('')}</ul>`
          : '',
      ),
      '<div class="addnote"><label class="sr" for="noteIn">Add a dated note</label>' +
        '<input id="noteIn" placeholder="Made it today, added goji berries…">' +
        '<button class="btn" type="button" id="noteBtn">Add</button></div>',
      '<div class="acts"><button class="btn" type="button" id="editBtn">Edit</button>' +
        `<button class="btn lite" type="button" id="restBtn">${entry.status === 'resting' ? 'Mark as using' : 'Pause'}</button>` +
        '<button class="btn red" type="button" id="delBtn">Delete</button></div>',
    ]
      .filter(Boolean)
      .join('');

    if (!$('form').hidden && draftKey) leaveForm();
    $('view').hidden = false;
    $('form').hidden = true;
    openSheet('vTitle');
    $('vTitle').focus();
  }

  function addNote() {
    const entry = findEntry(openEntryId);
    const text = $('noteIn').value.trim();
    if (!entry || !text) return;
    putEntry({
      ...entry,
      log: [...(entry.log || []), { d: dayKey(new Date()), t: text, ts: Date.now() }],
      updated: Date.now(),
    });
    showEntry(entry.id);
    setTimeout(() => $('noteIn')?.focus(), 0);
  }

  function deleteNote(index) {
    const entry = findEntry(openEntryId);
    if (!entry) return;
    const log = [...(entry.log || [])];
    log.splice(index, 1);
    putEntry({ ...entry, log, updated: Date.now() });
    showEntry(entry.id);
    toast('Note deleted', entry);
  }

  function togglePaused() {
    const entry = findEntry(openEntryId);
    if (!entry) return;
    putEntry({
      ...entry,
      status: entry.status === 'resting' ? 'active' : 'resting',
      updated: Date.now(),
    });
    showEntry(entry.id);
  }

  function deleteOpenEntry() {
    const entry = findEntry(openEntryId);
    if (!entry) return;
    closeSheet();
    deleteEntry(entry.id);
    toast(`Deleted “${entry.name}”`, entry);
  }

  /* ==========================================================================
     Form and drafts. Every change is saved as a draft straight away, so
     closing the form or quitting the app never loses what was typed.
     ========================================================================== */

  const checkedValues = (selector) => $$(`${selector} input:checked`).map((c) => c.value);

  function fillForm(values) {
    $(`k-${kindKey(values.kind)}`).checked = true;
    FORM_FIELDS.forEach((field) => ($(`f-${field}`).value = values[field] || ''));
    $('f-steps').value = numberSteps(stripStepNumbers(values.steps));
    if (!$('f-timing').value) $('f-timing').value = 'morning';
    if (!$('f-status').value) $('f-status').value = 'active';
    $$('#fHelps input').forEach((c) => (c.checked = (values.helps || []).includes(c.value)));
    $$('#fSeas input').forEach((c) => (c.checked = (values.seasons || []).includes(c.value)));
  }

  function readForm() {
    const values = { kind: document.querySelector('input[name=kind]:checked')?.value || 'remedy' };
    FORM_FIELDS.forEach((field) => (values[field] = $(`f-${field}`).value));
    values.steps = stripStepNumbers(values.steps).replace(/\s+$/, '');
    values.helps = checkedValues('#fHelps');
    values.seasons = checkedValues('#fSeas');
    return values;
  }

  function updateDraftControls() {
    const hasDraft = Boolean(draftKey && drafts[draftKey]);
    $('cancelBtn').textContent = hasDraft ? 'Keep as draft' : 'Cancel';
    $('discBtn').hidden = !hasDraft;
    if (!hasDraft) $('dSave').textContent = '';
  }

  function showNameError(show) {
    const field = $('f-name');
    $('nameErr').hidden = !show;
    if (show) {
      field.setAttribute('aria-invalid', 'true');
      field.setAttribute('aria-describedby', 'nameErr');
    } else {
      field.removeAttribute('aria-invalid');
      field.removeAttribute('aria-describedby');
    }
  }

  /* entry: the entry being edited (or null for a new one); key: the draft to resume */
  function showForm(entry, id, key) {
    openEntryId = id || null;
    draftKey = key || id || `new:${uid()}`;
    $('fTitle').textContent = id ? `Edit ${entry?.name || ''}` : 'Add a drawer';
    $('fKind').textContent = id ? 'Editing' : 'New entry';

    /* a new entry starts from whatever filters are on */
    fillForm({
      kind: filters.kind !== 'all' ? filters.kind : 'remedy',
      timing: 'morning',
      status: 'active',
      helps: filters.help ? [filters.help] : [],
      seasons: filters.season ? [filters.season] : [],
      ...(entry || {}),
    });
    draftBaseline = JSON.stringify(readForm());

    const draft = drafts[draftKey];
    $('dBan').hidden = !draft;
    if (draft) {
      fillForm(draft.data);
      $('dBan').innerHTML =
        `<span>Picked up your unsaved draft from ${esc(timeAgo(draft.ts))}.</span>`;
      $('dSave').textContent = 'Draft saved';
    }

    updateDraftControls();
    showNameError(false);
    $('view').hidden = true;
    $('form').hidden = false;
    openSheet('fTitle');
    $('f-name').focus();
  }

  function saveDraft() {
    if (!draftKey || $('form').hidden) return;
    if ($('f-name').value.trim()) showNameError(false);
    const values = readForm();
    if (JSON.stringify(values) === draftBaseline) delete drafts[draftKey];
    else drafts[draftKey] = { data: values, id: openEntryId, ts: Date.now() };
    persist();
    updateDraftControls();
    if (drafts[draftKey]) $('dSave').textContent = 'Draft saved';
  }

  /* closing the form, any way, keeps what was typed */
  function leaveForm() {
    const kept = draftKey && drafts[draftKey];
    draftKey = null;
    renderDrafts();
    if (kept) toast('Kept as a draft. It’s under Drafts when you want it.');
  }

  function openDraft(key) {
    const draft = drafts[key];
    if (!draft) return;
    const entry = draft.id && findEntry(draft.id);
    if (entry) {
      showForm(entry, entry.id, key);
      return;
    }
    let newKey = key;
    if (!key.startsWith('new:')) {
      /* its entry was deleted: carry the draft on as a new entry */
      newKey = `new:${uid()}`;
      drafts[newKey] = { ...draft, id: null };
      delete drafts[key];
      persist();
    }
    showForm(null, null, newKey);
  }

  function discardDraft(key) {
    const draft = drafts[key];
    if (!draft) return;
    delete drafts[key];
    persist();
    renderDrafts();
    toast('Draft discarded', { restoreDraft: [key, draft] });
  }

  /* back to the entry when editing one, otherwise close */
  function leaveFormView() {
    if (openEntryId && findEntry(openEntryId)) showEntry(openEntryId);
    else closeSheet();
  }

  function submitForm(event) {
    event.preventDefault();
    const name = $('f-name').value.trim();
    if (!name) {
      showNameError(true);
      $('f-name').focus();
      return;
    }
    const previous = findEntry(openEntryId);
    const entry = {
      ...(previous || {}),
      id: previous ? previous.id : uid(),
      kind: document.querySelector('input[name=kind]:checked').value,
      created: previous?.created || Date.now(),
      updated: Date.now(),
    };
    FORM_FIELDS.forEach((field) => (entry[field] = $(`f-${field}`).value.trim()));
    entry.name = name;
    entry.steps = lines(stripStepNumbers(entry.steps)).join('\n');
    entry.helps = checkedValues('#fHelps');
    entry.seasons = checkedValues('#fSeas');

    if (draftKey) delete drafts[draftKey];
    draftKey = null;
    putEntry(entry);
    $('form').reset();
    $('dBan').hidden = true;
    showEntry(entry.id);
  }

  /* ==========================================================================
     Method box: numbers steps as you type
     ========================================================================== */

  function setUpStepEditor(box) {
    const lineAround = (text, caret) => {
      const start = text.lastIndexOf('\n', caret - 1) + 1;
      const end = text.indexOf('\n', caret);
      return { start, end: end < 0 ? text.length : end };
    };
    const prefixLength = (line) => (line.match(STEP_NUMBER) || [''])[0].length;

    /* renumber, keeping the caret in the same place within the step's text */
    const renumber = () => {
      const text = box.value;
      const numbered = numberSteps(text);
      if (numbered === text) return;
      const caret = box.selectionStart;
      const lineIndex = text.slice(0, caret).split('\n').length - 1;
      const oldLines = text.split('\n');
      const newLines = numbered.split('\n');
      const column = caret - (text.lastIndexOf('\n', caret - 1) + 1);
      const offsetInText = Math.max(0, column - prefixLength(oldLines[lineIndex]));
      const lineStart = newLines.slice(0, lineIndex).join('\n').length + (lineIndex ? 1 : 0);
      box.value = numbered;
      const position = lineStart + prefixLength(newLines[lineIndex]) + offsetInText;
      box.setSelectionRange(position, position);
    };

    /* insertText keeps the change on the undo stack */
    const replace = (from, to, text) => {
      box.setSelectionRange(from, to);
      if (!document.execCommand('insertText', false, text)) box.setRangeText(text, from, to, 'end');
    };

    box.addEventListener('focus', () => {
      if (box.value) return;
      box.value = '1. ';
      box.setSelectionRange(3, 3);
    });
    box.addEventListener('blur', () => {
      if (!stripStepNumbers(box.value).trim()) box.value = '';
    });
    box.addEventListener('keydown', (event) => {
      if (event.isComposing || event.metaKey || event.ctrlKey || event.altKey) return;
      const text = box.value;
      const caret = box.selectionStart;
      if (caret !== box.selectionEnd) return;
      const { start, end } = lineAround(text, caret);
      const line = text.slice(start, end);
      const numbered = STEP_NUMBER.test(line);
      const prefix = prefixLength(line);

      if (event.key === 'Enter' && !event.shiftKey) {
        if (numbered && !line.slice(prefix).trim()) {
          /* Return on an empty step ends the list */
          event.preventDefault();
          replace(start, end, '');
        } else if (numbered || !text.trim()) {
          /* new step; renumber() sets the right number */
          event.preventDefault();
          replace(caret, caret, '\n0. ');
        }
      }
      if (event.key === 'Backspace' && numbered && caret === start + prefix && start > 0) {
        /* backspace right after a number joins the step to the one above */
        event.preventDefault();
        replace(start - 1, caret, '');
      }
    });
    box.addEventListener('input', renumber);
  }

  /* ==========================================================================
     Toast with Undo
     ========================================================================== */

  /* the sheet is a modal dialog, so the toast has to live inside it while it's
     open, or Undo can't be reached */
  function placeToast() {
    const host = sheet.open ? sheet : document.body;
    if ($('toast').parentNode !== host) host.appendChild($('toast'));
  }

  function hideToastLater() {
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => $('toast').classList.remove('on'), TOAST_MS);
  }

  function toast(message, undo) {
    placeToast();
    $('tmsg').textContent = message;
    undoPayload = undo || null;
    $('undo').hidden = !undo;
    $('toast').classList.add('on');
    hideToastLater();
  }

  function undo() {
    if (undoPayload?.restoreDraft) {
      const [key, draft] = undoPayload.restoreDraft;
      drafts[key] = draft;
      persist();
      renderDrafts();
    } else if (undoPayload) {
      const entry = undoPayload;
      putEntry(entry);
      if (sheet.open && !$('view').hidden && openEntryId === entry.id) showEntry(entry.id);
    }
    undoPayload = null;
    $('toast').classList.remove('on');
  }

  /* ==========================================================================
     Backups (Mac app only)
     ========================================================================== */

  async function backUp() {
    if (!store) return toast('Backups work in the Mac app.');
    try {
      const file = await store.exportBackup();
      if (file) toast(`Saved backup: ${file}`);
    } catch {
      toast("Couldn't write the backup.");
    }
  }

  async function restore() {
    if (!store) return toast('Restoring works in the Mac app.');
    try {
      const data = await store.importBackup();
      if (!data) return;
      entries = data.items;
      persist();
      renderAll();
      toast(`Restored ${plural(entries.length, 'drawer', 'drawers')}`);
    } catch {
      toast("That file isn't a Medicine Drawer backup.");
    }
  }

  /* ==========================================================================
     Events
     ========================================================================== */

  /* one delegated handler for everything rendered from templates */
  const CLICKS = [
    ['[data-open]', (el) => showEntry(el.dataset.open)],
    ['[data-new]', () => showForm(null)],
    ['[data-draft]', (el) => openDraft(el.dataset.draft)],
    ['[data-ddel]', (el) => discardDraft(el.dataset.ddel)],
    [
      '[data-k]',
      (el) => {
        filters.kind = el.dataset.k;
        renderDrawers();
      },
    ],
    [
      '[data-help]',
      (el) => {
        filters.help = filters.help === el.dataset.help ? '' : el.dataset.help;
        renderDrawers();
      },
    ],
    [
      '[data-seas]',
      (el) => {
        filters.season = filters.season === el.dataset.seas ? '' : el.dataset.seas;
        renderDrawers();
      },
    ],
    [
      '[data-ing]',
      (el) => {
        const name = el.dataset.ing;
        filters.ingredients = filters.ingredients.includes(name)
          ? filters.ingredients.filter((n) => n !== name)
          : [...filters.ingredients, name];
        renderAll();
        const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
        document
          .querySelector('.filters')
          .scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      },
    ],
    ['[data-delnote]', (el) => deleteNote(Number(el.dataset.delnote))],
    ['#noteBtn', addNote],
    ['#editBtn', () => showForm(findEntry(openEntryId), openEntryId)],
    ['#restBtn', togglePaused],
    ['#delBtn', deleteOpenEntry],
  ];

  document.addEventListener('click', (event) => {
    for (const [selector, handle] of CLICKS) {
      const el = event.target.closest(selector);
      if (el) return handle(el);
    }
  });

  document.addEventListener('keydown', (event) => {
    const command = event.metaKey || event.ctrlKey;
    if (event.key === 'Enter' && event.target.id === 'noteIn') {
      event.preventDefault();
      addNote();
    } else if (command && event.key === 'n' && !sheet.open) {
      event.preventDefault();
      showForm(null);
    } else if (command && event.key === 'f' && !sheet.open) {
      event.preventDefault();
      $('q').focus();
    } else if (event.key === 'Escape' && !$('ingPop').hidden) {
      closeIngredientPicker();
      $('ingBtn').focus();
    }
  });

  /* a click outside the sheet closes it, but only if the press also started
     outside, so drag-selecting text inside can't close it by accident */
  let pressedOutside = false;
  const isOutsideSheet = (event) => {
    const box = sheet.getBoundingClientRect();
    return (
      event.target === sheet &&
      (event.clientX < box.left ||
        event.clientX > box.right ||
        event.clientY < box.top ||
        event.clientY > box.bottom)
    );
  };
  sheet.addEventListener('mousedown', (event) => (pressedOutside = isOutsideSheet(event)));
  sheet.addEventListener('click', (event) => {
    if (pressedOutside && isOutsideSheet(event)) closeSheet();
    pressedOutside = false;
  });
  sheet.addEventListener('close', onSheetClosed);
  $('xBtn').addEventListener('click', closeSheet);

  $('cancelBtn').addEventListener('click', leaveFormView);
  $('discBtn').addEventListener('click', () => {
    const key = draftKey;
    if (!key) return;
    draftKey = null;
    discardDraft(key);
    leaveFormView();
  });
  $('form').addEventListener('input', saveDraft);
  $('form').addEventListener('change', saveDraft);
  $('form').addEventListener('submit', submitForm);
  setUpStepEditor($('f-steps'));

  $('addBtn').addEventListener('click', () => showForm(null));
  $('q').addEventListener('input', renderDrawers);
  $('clear').addEventListener('click', () => {
    filters = NO_FILTERS();
    closeIngredientPicker();
    $('q').value = '';
    renderAll();
  });

  $('ingBtn').addEventListener('click', () =>
    $('ingPop').hidden ? openIngredientPicker() : closeIngredientPicker(),
  );
  $('ingQ').addEventListener('input', renderIngredientPicker);
  $('ingList').addEventListener('change', (event) => {
    const box = event.target.closest('[data-ingc]');
    if (!box) return;
    const name = box.dataset.ingc;
    filters.ingredients = box.checked
      ? [...new Set([...filters.ingredients, name])]
      : filters.ingredients.filter((n) => n !== name);
    renderDrawers();
  });
  $('ingClr').addEventListener('click', () => {
    filters.ingredients = [];
    renderIngredientPicker();
    renderDrawers();
  });
  $('ingDone').addEventListener('click', closeIngredientPicker);
  document.addEventListener('mousedown', (event) => {
    if (!$('ingPop').hidden && !event.target.closest('.ingbox')) closeIngredientPicker();
  });

  $('undo').addEventListener('click', undo);
  $('toast').addEventListener('mouseenter', () => clearTimeout(toastTimer));
  $('toast').addEventListener('mouseleave', hideToastLater);
  $('toast').addEventListener('focusin', () => clearTimeout(toastTimer));
  $('toast').addEventListener('focusout', hideToastLater);

  $('expBtn').addEventListener('click', backUp);
  $('impBtn').addEventListener('click', restore);
  $('revBtn').addEventListener('click', () =>
    store ? store.reveal() : toast('Your data file lives inside the Mac app.'),
  );

  let resizeTimer;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(renderDrawers, 150);
  });
  addEventListener('beforeunload', flushPendingSave);
  addEventListener('pagehide', flushPendingSave);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flushPendingSave();
  });

  /* ==========================================================================
     Start
     ========================================================================== */

  renderFilterChips();
  renderAll();
  load();
})();
