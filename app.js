/* My 2026 Tree — front end.
 * Everything is kept in this browser, through `Store` (IndexedDB). There is
 * no server (docs/design.md).
 */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  // the interface language (i18n.js); visitors' own words are never translated
  const tr = (key, vars) => window.I18N.t(key, vars);
  // Canvas text has no CSS fallback chain, so Chinese needs its faces named:
  // a kai (brush) face beside Caveat, a song face beside Fraunces.
  const HAND_CJK = "'LXGW WenKai Screen', 'Kaiti SC', STKaiti, KaiTi, 'Kaiti TC'";
  const SERIF_CJK = "'Songti SC', STSong, 'Noto Serif SC', 'Source Han Serif SC', SimSun";
  const SANS_CJK = "'PingFang SC', 'Hiragino Sans GB', 'Microsoft YaHei', 'Noto Sans SC'";
  const dayFormat = (opts) => new Intl.DateTimeFormat(window.I18N.locale, opts);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */
  function hash(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function seeded(seed) {
    let s = seed >>> 0;
    return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  const cssUrl = (u) => `url("${String(u).replace(/["\\\n\r]/g, encodeURIComponent)}")`;
  const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

  /* ------------------------------------------------------------------ */
  /* Sample content (preview only)                                       */
  /* ------------------------------------------------------------------ */
  function samplePhoto(seed, label) {
    const rnd = seeded(seed);
    const palettes = [
      ["#2b4a6f", "#e9a86b"], ["#3d2b4f", "#f1c27d"], ["#20453a", "#e7d39a"],
      ["#5a2a2a", "#f4b183"], ["#1f3550", "#9fd0e8"], ["#40402a", "#f2d88c"],
    ];
    const [a, b] = palettes[seed % palettes.length];
    const w = 1200, h = rnd() > 0.4 ? 900 : 1500;
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d");
    const grad = g.createLinearGradient(0, 0, w * 0.4, h);
    grad.addColorStop(0, a); grad.addColorStop(1, b);
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { // bokeh
      g.beginPath();
      g.fillStyle = `rgba(255,${200 + rnd() * 55 | 0},${150 + rnd() * 80 | 0},${0.05 + rnd() * 0.18})`;
      g.arc(rnd() * w, rnd() * h * 0.7, 20 + rnd() * 90, 0, Math.PI * 2); g.fill();
    }
    const people = 2 + (rnd() * 4 | 0); // simple silhouettes
    for (let i = 0; i < people; i++) {
      const x = w * (0.15 + 0.7 * (i + 0.5) / people) + (rnd() - 0.5) * 40;
      const sc = 0.8 + rnd() * 0.35, base = h;
      g.fillStyle = `rgba(10,14,20,${0.55 + rnd() * 0.2})`;
      g.beginPath(); g.arc(x, base - 430 * sc, 70 * sc, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.ellipse(x, base - 120 * sc, 150 * sc, 240 * sc, 0, Math.PI, 0); g.fill();
      g.fillRect(x - 150 * sc, base - 120 * sc, 300 * sc, 120 * sc);
    }
    g.fillStyle = "rgba(255,255,255,.8)"; g.font = "600 34px system-ui, sans-serif";
    g.fillText(tr("samplePhoto").toUpperCase() + " · " + label.toUpperCase(), 40, 64);
    const t = document.createElement("canvas"); const ts = 320; t.width = t.height = ts;
    const m = Math.min(w, h);
    t.getContext("2d").drawImage(c, (w - m) / 2, (h - m) / 2.6, m, m, 0, 0, ts, ts);
    return { photo: c.toDataURL("image/jpeg", 0.82), thumb: t.toDataURL("image/jpeg", 0.8) };
  }

  // Invented examples, nothing from a real person. Index 0 is a full card, 2 has
  // no hope, 3 no memory, 7 no thank-you (see SAMPLE_PICK_CARDS).
  const SAMPLE_CARDS = [
    { name: "Mia", memory: "Learning to swim at thirty-one. The first length without stopping felt like flying.", hope: "A slower morning every weekend, with nowhere to be.", thanksTo: "Mum", thanksWhy: "For the long phone calls, and for never once saying 'I told you so'." },
    { name: "Leo", memory: "The road trip along the coast, windows down, the same five songs on repeat.", hope: "Finally finishing the book I started in March.", thanksTo: "Sam", thanksWhy: "For driving the night stretch so I could sleep." },
    { name: "Ana", memory: "Moving into my own place and eating dinner on the floor because there was no table yet.", hope: "", thanksTo: "My sister", thanksWhy: "For carrying boxes up four floors and still laughing at the end." },
    { name: "Ben", memory: "", hope: "More walks, fewer screens, and a dog. Mostly the dog.", thanksTo: "Everyone who came to the birthday dinner", thanksWhy: "I didn't know how much I needed that evening." },
    { name: "Yui", memory: "Grandma teaching me her dumpling recipe, measuring nothing and getting it perfect.", hope: "Making them for her next year, the same way.", thanksTo: "Grandma", thanksWhy: "For the recipe, and for the patience." },
    { name: "Noah", memory: "Running my first 10K in the rain and not caring one bit.", hope: "A half marathon, and the knees to go with it.", thanksTo: "Lily", thanksWhy: "For the 6 a.m. texts that got me out of bed." },
    { name: "Ivy", memory: "The night the whole family stayed up watching meteors on the roof.", hope: "", thanksTo: "Dad", thanksWhy: "For waking us up at 2 a.m. and being right about it." },
    { name: "Kai", memory: "Saying yes to the trip I almost talked myself out of.", hope: "Saying yes a little more often.", thanksTo: "", thanksWhy: "" },
    { name: "Zoe", memory: "", hope: "Learning enough Spanish to order dinner without pointing.", thanksTo: "My flatmate", thanksWhy: "For the soup when I was sick, and for pretending it was no trouble." },
    { name: "Max", memory: "Planting tomatoes on the balcony and actually getting tomatoes.", hope: "A bigger balcony. Or more pots.", thanksTo: "My neighbour", thanksWhy: "For watering them the week I was away." },
    { name: "Ella", memory: "Holding my best friend's baby for the first time.", hope: "Being the aunt who always shows up.", thanksTo: "Jo", thanksWhy: "For letting me be part of it." },
    { name: "Ray", memory: "The quiet Sunday I spent alone at the museum, and liked it.", hope: "More days like that, on purpose.", thanksTo: "Me", thanksWhy: "For getting through the hard months in spring." },
  ];
  const SAMPLE_PHOTOS = [
    { label: "Beach", caption: "The last warm evening of the summer. Nobody wanted to go home.", name: "Mia" },
    { label: "Kitchen", caption: "First attempt at bread. It looked better than it tasted.", name: "" },
    { label: "Mountain", caption: "Three hours up, ten minutes at the top, worth every step.", name: "Leo" },
    { label: "Dinner", caption: "Birthday dinner, everyone talking at once.", name: "Ben" },
    { label: "Snow", caption: "The first snow, and the cat's first time seeing it.", name: "Yui" },
    { label: "Walk", caption: "The park on the way home, the long way round.", name: "" },
    { label: "Concert", caption: "Front row, finally. Voice gone by the second encore.", name: "Noah" },
    { label: "Garden", caption: "Balcony tomatoes, all four of them.", name: "Max" },
  ];

  // Made-up examples, for a demo video or a screenshot only: `?samples=1`
  // hangs all of them, and Replay and the finale play them like real ones.
  // Nobody else sees them (docs/gameplay.md 2.1): a tree of strangers' memories
  // is not "my tree". They are labelled as examples and can't be edited.
  function buildSamples() {
    const t0 = Date.parse("2026-12-01T09:00:00Z") / 1000;
    const out = [];
    SAMPLE_CARDS.forEach((c, i) => {
      out.push({ id: "sample-card-" + i, kind: "card", sample: true, createdAt: t0 + i * 3600 * 7, ...c });
    });
    SAMPLE_PHOTOS.forEach((p, i) => {
      const img = samplePhoto(i + 3, p.label);
      out.push({ id: "sample-photo-" + i, kind: "photo", sample: true, createdAt: t0 + i * 3600 * 9 + 1800, caption: p.caption, name: p.name, ...img });
    });
    return out.sort((a, b) => a.createdAt - b.createdAt);
  }
  const qs = new URLSearchParams(location.search);
  const demo = qs.get("samples") === "1";
  const samples = () => (demo ? buildSamples() : []);
  // The picture on an empty hook: one of the sample photos, drawn once per hook.
  const hookThumbs = new Map();
  function hookThumb(id) {
    if (!hookThumbs.has(id)) hookThumbs.set(id, samplePhoto(3 + (parseInt(id.slice(5), 10) || 0), tr("yourPhoto")).thumb);
    return hookThumbs.get(id);
  }

  /* What a new tree starts with instead (docs/gameplay.md 2.1): a welcome card
     written by the tree, and a few empty hooks waiting. Not entries: nothing
     is stored, they're worked out from how many real ornaments there are.
     The welcome card goes once the first ornament is up; the first
     FIRST_SLOTS places on the tree are a hook until something hangs there, so
     each new ornament takes the place of one. */
  const FIRST_SLOTS = 6;
  const WELCOME = {
    id: "welcome", kind: "card", sample: true, welcome: true, createdAt: 0,
    name: tr("welcomeName"),
    memory: tr("welcomeText"),
  };
  // the same card object stays on the tree; only its words follow the language
  function localizeWelcome() { WELCOME.name = tr("welcomeName"); WELCOME.memory = tr("welcomeText"); }
  function extras(real) {
    if (demo) return [];
    const out = real === 0 ? [WELCOME] : [];
    for (let i = out.length + real; i < FIRST_SLOTS; i++) out.push({ id: "hook-" + i, kind: "hook", sample: true, createdAt: 0 });
    return out;
  }


  // The tree's name, on the page and at the start of the finale.
  const TREE_TITLE = "My 2026 Tree";
  // The most a tree holds (docs/design.md, decision 13). The tree grows until
  // it has this many, so the last one makes it full size.
  const MAX_ORNAMENTS = 50;

  /* ------------------------------------------------------------------ */
  /* Store: this browser's own IndexedDB                                 */
  /* ------------------------------------------------------------------ */
  /* The tree lives only in this browser (docs/design.md section 3). One
     IndexedDB store, "entries", one record per ornament: the words, and for a
     photo the two JPEG Blobs (photoBlob 1600 px, thumbBlob 320 px square).
     Not localStorage: its 5-10 MB would be full after a dozen photos.

     The rest of the page sees the same entry shape the company version's server
     returned (id, kind, createdAt in seconds, name, …, thumb, photo),
     with thumb and photo as object URLs made from the Blobs, so the drawing
     code didn't have to change.

     What stays in localStorage is small: the draft of a card that failed to
     save, the look and the music. */
  class StoreError extends Error {}
  const DB_NAME = "memorytree", DB_STORE = "entries";
  const WORD_FIELDS = ["name", "date", "memory", "hope", "thanksTo", "thanksWhy", "caption"];

  let dbPromise = null;
  function db() {
    if (!dbPromise) dbPromise = new Promise((resolve, reject) => {
      if (!("indexedDB" in window)) { reject(new StoreError(tr("errNoDb"))); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const d = req.result;
        if (!d.objectStoreNames.contains(DB_STORE)) d.createObjectStore(DB_STORE, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new StoreError(tr("errBlocked")));
    });
    return dbPromise;
  }
  // One transaction, as a promise. fn usually makes one request and returns it
  // (its result is what the promise gives); it may also make several and
  // return nothing, as an import does. All or nothing: if anything fails, or fn
  // throws, the whole transaction is rolled back. A full disk shows up here as
  // QuotaExceededError, which gets a message the visitor can act on.
  async function tx(mode, fn) {
    const d = await db();
    return new Promise((resolve, reject) => {
      const t = d.transaction(DB_STORE, mode);
      let req;
      try { req = fn(t.objectStore(DB_STORE)); }
      catch (err) {
        try { t.abort(); } catch { /* already finished */ }
        reject(new StoreError(tr("errSave")));
        return;
      }
      let result;
      if (req) req.onsuccess = () => { result = req.result; };
      t.oncomplete = () => resolve(result);
      const fail = () => {
        const e = t.error || (req && req.error);
        reject(e && e.name === "QuotaExceededError"
          ? new StoreError(tr("errFull"))
          : new StoreError(tr("errSave")));
      };
      t.onerror = fail; t.onabort = fail;
    });
  }

  // Object URLs for the photos, made once per record and let go when it's
  // taken down, so the browser can free the memory.
  const blobUrls = new Map(); // id -> [thumb, photo]
  function toEntry(rec) {
    const { photoBlob, thumbBlob, ...e } = rec;
    if (rec.kind === "photo") {
      let urls = blobUrls.get(rec.id);
      if (!urls) {
        urls = [URL.createObjectURL(thumbBlob), URL.createObjectURL(photoBlob)];
        blobUrls.set(rec.id, urls);
      }
      [e.thumb, e.photo] = urls;
    }
    return e;
  }
  function dropUrls(id) {
    for (const u of blobUrls.get(id) || []) URL.revokeObjectURL(u);
    blobUrls.delete(id);
  }
  const newId = () => (crypto.randomUUID ? crypto.randomUUID()
    : Date.now().toString(36) + Math.random().toString(36).slice(2));
  const clean = (v) => String(v || "").trim().slice(0, 600);

  // Ask the browser not to clear this site's storage when space runs low.
  // Asked once something real is on the tree; browsers may say no, and that's
  // fine: the tree still works, export is the backup.
  let persistAsked = false;
  function askPersist() {
    if (persistAsked || !navigator.storage || !navigator.storage.persist) return;
    persistAsked = true;
    navigator.storage.persist().catch(() => {});
  }

  async function addRecord(rec) {
    const count = await tx("readonly", (s) => s.count());
    if (count >= MAX_ORNAMENTS) throw new StoreError(tr("treeFull", { max: MAX_ORNAMENTS }));
    await tx("readwrite", (s) => s.add(rec));
    askPersist();
    return toEntry(rec);
  }

  const Store = {
    async list() {
      const recs = await tx("readonly", (s) => s.getAll());
      const mine = recs.map(toEntry);
      return [...samples(), ...mine];
    },
    async addCard(card) {
      const rec = { id: newId(), kind: "card", createdAt: Date.now() / 1000 };
      for (const k of ["name", "date", "memory", "hope", "thanksTo", "thanksWhy"]) rec[k] = clean(card[k]);
      return addRecord(rec);
    },
    async addPhoto({ photoBlob, thumbBlob, caption, name, date }) {
      return addRecord({
        id: newId(), kind: "photo", createdAt: Date.now() / 1000,
        name: clean(name), date: clean(date), caption: clean(caption),
        photoBlob, thumbBlob,
      });
    },
    async edit(id, values) {
      const rec = await tx("readonly", (s) => s.get(id));
      if (!rec) throw new StoreError(tr("errGone"));
      for (const k of WORD_FIELDS) if (k in values) rec[k] = clean(values[k]);
      await tx("readwrite", (s) => s.put(rec));
      return toEntry(rec);
    },
    async withdraw(id) {
      await tx("readwrite", (s) => s.delete(id));
      dropUrls(id);
    },
    async count() {
      return tx("readonly", (s) => s.count());
    },
    exportFile: () => exportTree(),
    readFile: (file) => readTreeFile(file),
    replaceAll: (parsed) => replaceTree(parsed),
  };

  /* ------------------------------------------------------------------ */
  /* Export / import: the whole tree as one .tree file                   */
  /* ------------------------------------------------------------------ */
  /* docs/export-import.md has the why. The file is
       "MTREE1\n" | header length (uint32, little-endian) | header JSON | photos
     The header holds the words and, for each photo, where its two JPEGs sit
     in the photo part (offsets count from the end of the header). The JPEGs
     are the stored Blobs, end to end: no base64, no zip, nothing copied.
     A file can come from anyone, so reading one checks every field before
     anything is touched, and replacing is a single transaction. */
  const TREE_MAGIC = "MTREE1\n";
  const TREE_VERSION = 1;
  const TREE_HEAD_MAX = 1024 * 1024;                  // the words of 50 ornaments are far less
  const PHOTO_MAX = 8 * 1024 * 1024, THUMB_MAX = 2 * 1024 * 1024;
  // the localStorage choices that travel with the tree (raw JSON strings)
  const TREE_SETTINGS = ["tree2026.song", "tree2026.voice", "tree2026.photoStyle", "tree2026.treeStyle", "tree2026.music", "tree2026.intro"];
  const CARD_FIELDS = ["name", "date", "memory", "hope", "thanksTo", "thanksWhy"];
  const PHOTO_FIELDS = ["name", "date", "caption"];
  class TreeFileError extends Error {}

  async function exportTree() {
    const recs = (await tx("readonly", (s) => s.getAll()))
      .sort((a, b) => a.createdAt - b.createdAt);
    const parts = [];
    let offset = 0;
    const put = (blob) => { const at = { offset, size: blob.size }; parts.push(blob); offset += blob.size; return at; };
    const out = recs.map((r) => {
      const e = { id: r.id, kind: r.kind, createdAt: r.createdAt };
      for (const k of r.kind === "photo" ? PHOTO_FIELDS : CARD_FIELDS) e[k] = r[k] || "";
      if (r.kind === "photo") { e.photo = put(r.photoBlob); e.thumb = put(r.thumbBlob); }
      return e;
    });
    const settings = {};
    for (const k of TREE_SETTINGS) {
      try { const v = localStorage.getItem(k); if (v != null) settings[k] = v; } catch { /* no storage: no settings */ }
    }
    const head = new TextEncoder().encode(JSON.stringify({
      app: "memorytree", version: TREE_VERSION, exportedAt: new Date().toISOString(), settings, entries: out,
    }));
    const len = new Uint8Array(4);
    new DataView(len.buffer).setUint32(0, head.length, true);
    const day = new Date();
    const stamp = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
    const blob = new Blob([TREE_MAGIC, len, head, ...parts], { type: "application/octet-stream" });
    return { blob, name: `memory-tree-${stamp}.tree`, count: recs.length };
  }

  const bad = (msg = tr("fileDamaged")) => { throw new TreeFileError(msg); };
  const bytesOf = async (file, from, to) => new Uint8Array(await file.slice(from, to).arrayBuffer());

  // Read and check a .tree file. Touches nothing: returns what replaceTree needs.
  async function readTreeFile(file) {
    const pre = TREE_MAGIC.length + 4;
    if (!file || file.size < pre) bad(tr("fileNotTree"));
    const top = await bytesOf(file, 0, pre);
    if (new TextDecoder().decode(top.subarray(0, TREE_MAGIC.length)) !== TREE_MAGIC) bad(tr("fileNotTree"));
    const headLen = new DataView(top.buffer).getUint32(TREE_MAGIC.length, true);
    if (headLen > TREE_HEAD_MAX || pre + headLen > file.size) bad();
    let head;
    try { head = JSON.parse(new TextDecoder().decode(await bytesOf(file, pre, pre + headLen))); }
    catch { bad(); }
    if (!head || typeof head !== "object" || head.app !== "memorytree") bad(tr("fileNotTree"));
    if (head.version !== TREE_VERSION) {
      bad(Number(head.version) > TREE_VERSION
        ? tr("fileNewer")
        : tr("fileUnknown"));
    }
    if (!Array.isArray(head.entries)) bad();
    if (head.entries.length > MAX_ORNAMENTS) bad(tr("fileTooMany", { max: MAX_ORNAMENTS }));

    const base = pre + headLen;
    const ids = new Set();
    const recs = [];
    // one JPEG out of the photo part: in bounds, not too big, really a JPEG.
    // Copied into a fresh Blob, so what's stored doesn't lean on the picked file.
    const jpeg = async (at, max) => {
      if (!at || typeof at !== "object") bad();
      const { offset, size } = at;
      if (!Number.isSafeInteger(offset) || !Number.isSafeInteger(size) || offset < 0 || size < 3 || size > max) bad();
      if (base + offset + size > file.size) bad();
      const b = await bytesOf(file, base + offset, base + offset + size);
      if (b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) bad();
      return new Blob([b], { type: "image/jpeg" });
    };
    for (const e of head.entries) {
      if (!e || typeof e !== "object") bad();
      if (typeof e.id !== "string" || !e.id || e.id.length > 100 || ids.has(e.id)) bad();
      if (typeof e.createdAt !== "number" || !Number.isFinite(e.createdAt) || e.createdAt < 0) bad();
      if (e.kind !== "card" && e.kind !== "photo") bad();
      ids.add(e.id);
      const rec = { id: e.id, kind: e.kind, createdAt: e.createdAt };
      for (const k of e.kind === "photo" ? PHOTO_FIELDS : CARD_FIELDS) rec[k] = clean(typeof e[k] === "string" ? e[k] : "");
      if (e.kind === "photo") {
        rec.photoBlob = await jpeg(e.photo, PHOTO_MAX);
        rec.thumbBlob = await jpeg(e.thumb, THUMB_MAX);
      }
      recs.push(rec);
    }
    // settings: only the known keys, only short values that parse as JSON
    const settings = {};
    if (head.settings && typeof head.settings === "object") {
      for (const k of TREE_SETTINGS) {
        const v = head.settings[k];
        if (typeof v !== "string" || v.length > 200) continue;
        try { JSON.parse(v); settings[k] = v; } catch { /* skip it */ }
      }
    }
    return { recs, settings };
  }

  // Swap the whole tree for the one read from a file: clear and refill in one
  // transaction, so a failure part way (a full disk, say) leaves the old tree
  // exactly as it was.
  async function replaceTree({ recs, settings }) {
    try {
      await tx("readwrite", (s) => { s.clear(); for (const r of recs) s.add(r); });
    } catch (err) {
      const full = err instanceof StoreError && /no room/.test(err.message);
      throw new TreeFileError(full
        ? tr("noRoom")
        : tr("restoreFailed"));
    }
    for (const id of [...blobUrls.keys()]) dropUrls(id);
    for (const [k, v] of Object.entries(settings)) {
      try { localStorage.setItem(k, v); } catch { /* the tree itself is what matters */ }
    }
    if (recs.length) askPersist();
    return recs.length;
  }

  /* ------------------------------------------------------------------ */
  /* State                                                               */
  /* ------------------------------------------------------------------ */
  let entries = [];
  const orns = new Map();          // id -> { e, el, h, ht, th, sz, z, x, y, back }
  // What Replay and the finale play: everything the visitor hung, never the
  // examples (except in a demo, where they stand in for real ones).
  const inPool = (e) => !e.sample || demo;
  let busy = false, introDone = false;
  let showing = false;   // Replay is playing (see "Replay")
  // Phones and tablets: the scene (glows, two snow layers) repainted at full
  // Retina size every frame kept the GPU busy enough to heat an iPhone. There
  // the canvases are drawn at 1.5x at most, and the idle scene at ~30 fps.
  const LOW_POWER = matchMedia("(pointer: coarse)").matches;
  const canvasDpr = () => Math.min(LOW_POWER ? 1.5 : 2, window.devicePixelRatio || 1);

  const stage = $("stage");
  const topEl = document.querySelector(".top");
  const ornLayer = $("ornaments");
  const starEl = $("star");
  const treeCanvas = $("treeCanvas"), tctx = treeCanvas.getContext("2d");
  // the same size and transform as the tree canvas, but stacked above the
  // ornaments: a present's surprise card opens here so no ornament covers it
  const giftFront = $("giftFront"), gctx = giftFront.getContext("2d");
  let giftFrontUsed = false;
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, k) => a + (b - a) * k;

  /* ------------------------------------------------------------------ */
  /* Sound effects (synthesized, no files)                               */
  /* ------------------------------------------------------------------ */
  let audio = null, sfxOut = null;
  function ac() {
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();
    return audio;
  }
  function sfx() {
    const a = ac();
    if (!sfxOut) { sfxOut = a.createGain(); sfxOut.gain.value = 1; sfxOut.connect(a.destination); }
    return sfxOut;
  }
  function chime(notes = [880, 1318.5], vol = 0.12) {
    try {
      const a = ac(), t0 = a.currentTime;
      notes.forEach((f, i) => {
        const o = a.createOscillator(), g = a.createGain();
        o.type = "sine"; o.frequency.value = f;
        g.gain.setValueAtTime(0, t0 + i * 0.09);
        g.gain.linearRampToValueAtTime(vol, t0 + i * 0.09 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.09 + 1.6);
        o.connect(g).connect(sfx());
        o.start(t0 + i * 0.09); o.stop(t0 + i * 0.09 + 1.7);
      });
    } catch { /* sound is optional */ }
  }
  function tick() {
    try {
      const a = ac(), t0 = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = "triangle"; o.frequency.value = 2200;
      g.gain.setValueAtTime(0.03, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.06);
      o.connect(g).connect(sfx()); o.start(t0); o.stop(t0 + 0.07);
    } catch { /* optional */ }
  }
  function thump() {
    try {
      const a = ac(), t0 = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(190, t0); o.frequency.exponentialRampToValueAtTime(70, t0 + 0.16);
      g.gain.setValueAtTime(0.28, t0); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);
      o.connect(g).connect(sfx()); o.start(t0); o.stop(t0 + 0.3);
    } catch { /* optional */ }
  }

  /* ------------------------------------------------------------------ */
  /* Background music: public-domain carols played by a small synth      */
  /* ------------------------------------------------------------------ */
  const Music = (() => {
    const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
    const midi = (s) => { const m = /^([A-G])([#b]?)(\d)$/.exec(s); return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0); };
    const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
    // chord tones as semitones above C
    const CH = { C: [0, 4, 7], Dm: [2, 5, 9], D: [2, 6, 9], D7: [2, 6, 9], Em: [4, 7, 11], F: [5, 9, 12], G: [7, 11, 14], G7: [7, 11, 14], Am: [9, 12, 16] };
    const SONGS = {
      jingle: {
        title: "Jingle Bells", bpm: 150, bar: 4, sleigh: true,
        mel: "E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:.5 | E5:4 | F5:1 F5:1 F5:1.5 F5:.5 | F5:1 E5:1 E5:1 E5:.5 E5:.5 | E5:1 D5:1 D5:1 E5:1 | D5:2 G5:2 | " +
             "E5:1 E5:1 E5:2 | E5:1 E5:1 E5:2 | E5:1 G5:1 C5:1.5 D5:.5 | E5:4 | F5:1 F5:1 F5:1.5 F5:.5 | F5:1 E5:1 E5:1 E5:.5 E5:.5 | G5:1 G5:1 F5:1 D5:1 | C5:4",
        ch: "C C C C F C D7 G C C C C F C G7 C",
      },
      deck: {
        title: "Deck the Halls", bpm: 128, bar: 4, sleigh: true,
        mel: "G5:1.5 F5:.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5:1 B4:1 C5:2 | " +
             "G5:1.5 F5:.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | D5:.5 E5:.5 F5:.5 D5:.5 E5:1.5 D5:.5 | C5:1 B4:1 C5:2 | " +
             "D5:1.5 E5:.5 F5:1 D5:1 | E5:1.5 F5:.5 G5:1 D5:1 | E5:.5 F#5:.5 G5:1 A5:.5 B5:.5 C6:1 | B5:1 A5:1 G5:2 | " +
             "G5:1.5 F5:.5 E5:1 D5:1 | C5:1 D5:1 E5:1 C5:1 | A5:.5 A5:.5 A5:.5 A5:.5 G5:1.5 F5:.5 | E5:1 D5:1 C5:2",
        ch: "C C G7 C C C G7 C Dm C D G C C F C",
      },
      wish: {
        title: "We Wish You a Merry Christmas", bpm: 144, bar: 3, sleigh: true, pickup: "D5:1",
        mel: "G5:1 G5:.5 A5:.5 G5:.5 F#5:.5 | E5:1 E5:1 E5:1 | A5:1 A5:.5 B5:.5 A5:.5 G5:.5 | F#5:1 D5:1 D5:1 | " +
             "B5:1 B5:.5 C6:.5 B5:.5 A5:.5 | G5:1 E5:1 D5:.5 D5:.5 | E5:1 A5:1 F#5:1 | G5:2 D5:1 | " +
             "G5:1 G5:1 G5:1 | F#5:2 F#5:1 | G5:1 F#5:1 E5:1 | D5:2 A5:1 | " +
             "B5:1 A5:.5 A5:.5 G5:.5 G5:.5 | D6:1 D5:1 D5:.5 D5:.5 | E5:1 A5:1 F#5:1 | G5:3",
        ch: "G C Am D Em C D G G D C D G G D G",
      },
      silent: {
        title: "Silent Night", bpm: 78, bar: 3,
        mel: "G5:1.5 A5:.5 G5:1 | E5:3 | G5:1.5 A5:.5 G5:1 | E5:3 | D6:2 D6:1 | B5:3 | C6:2 C6:1 | G5:3 | " +
             "A5:2 A5:1 | C6:1.5 B5:.5 A5:1 | G5:1.5 A5:.5 G5:1 | E5:3 | A5:2 A5:1 | C6:1.5 B5:.5 A5:1 | G5:1.5 A5:.5 G5:1 | E5:3 | " +
             "D6:2 D6:1 | F6:1.5 D6:.5 B5:1 | C6:3 | E6:3 | C6:1.5 G5:.5 E5:1 | G5:1.5 F5:.5 D5:1 | C5:3",
        ch: "C C C C G G C C F F C C F F C C G G C C C G7 C",
      },
    };
    const VOICES = {
      musicbox: { label: "Music box", parts: [[1, 1], [2, 0.2], [5.4, 0.07]], decay: 1.9, gain: 1 },
      piano: { label: "Soft piano", piano: true, decay: 2.4, gain: 1.2 },
      bells: { label: "Bells & sleigh", parts: [[1, 1], [2.76, 0.32], [5.4, 0.14], [8.93, 0.05]], decay: 2.6, gain: 0.8, sleigh: true },
    };

    // Times are in beats while building, then turned into seconds (`s`, `len`)
    // with a ritardando over the last two bars. Each song opens with one soft
    // bar of its first chord, so the ear hears the new key and tempo first.
    function build(song) {
      const ev = [], bar = song.bar, chords = song.ch.split(/\s+/);
      const parse = (str) => str.replace(/\|/g, " ").trim().split(/\s+/).map((tok) => { const [n, d] = tok.split(":"); return { n, d: +d }; });
      let t = bar; // after the intro bar
      const notes = [];
      const add = (list) => { for (const x of list) { if (x.n !== "R") notes.push({ t, m: midi(x.n), d: x.d, v: 1 }); t += x.d; } };
      if (song.pickup) add(parse(song.pickup));
      const start = t;
      add(parse(song.mel));
      const len = t;
      notes[notes.length - 1].hold = true; // the last melody note rings out
      ev.push(...notes);

      // intro: a quiet bass note and a slow upward roll of the first chord
      const iv0 = CH[chords[0]];
      ev.push({ t: 0, m: 48 + (iv0[0] % 12), d: bar, v: 0.3 });
      iv0.forEach((x, i) => ev.push({ t: i * 0.5, m: 60 + x, d: bar - i * 0.5, v: 0.24 }));

      chords.forEach((c, b) => {
        const iv = CH[c], bt = start + b * bar, tones = iv.map((x) => 60 + x);
        const fromEnd = chords.length - 1 - b;
        ev.push({ t: bt, m: 48 + (iv[0] % 12), d: bar, v: 0.55, hold: fromEnd === 0 });
        if (fromEnd === 0) {
          // the last chord is rolled upward and left to ring, instead of keeping the beat
          tones.forEach((m, i) => ev.push({ t: bt + 0.25 + i * 0.35, m, d: bar, v: 0.28, hold: true }));
        } else {
          // a light accompaniment: one chord tone per beat, so the tune stays clear
          const pat = bar === 4 ? [[1, 1], [2, 2], [3, 1]] : [[1, 1], [2, 2]];
          for (const [o, i] of pat) ev.push({ t: bt + o, m: tones[i], d: 1, v: 0.26 });
        }
        if (song.sleigh) {
          // sleigh bells thin out over the last two bars and end on one soft shake
          if (fromEnd === 0) ev.push({ t: bt, sleigh: true, v: 0.4 });
          else if (fromEnd === 1) for (let k = 0; k < bar; k += 2) ev.push({ t: bt + k, sleigh: true, v: 0.6 });
          else for (let k = 0; k < bar; k++) ev.push({ t: bt + k, sleigh: true, v: k % 2 ? 0.6 : 1 });
        }
      });

      // the first bar and a half of the tune swells in from a softer level
      const swell = bar * 1.5;
      for (const e of ev) if (e.t >= start && e.t < start + swell) e.v *= 0.65 + 0.35 * (e.t - start) / swell;

      // ritardando: each beat of the last two bars gets a little longer, up to 30%
      const beat = 60 / song.bpm, rit = len - 2 * bar, slow = 0.3;
      const sec = (b) => beat * (b + (b > rit ? slow * (b - rit) ** 2 / (2 * (len - rit)) : 0));
      for (const e of ev) { e.s = sec(e.t); e.len = sec(e.t + (e.d || 0)) - e.s; }
      ev.sort((a, b) => a.s - b.s);
      return { ev, end: sec(len) };
    }

    let master = null, out = null, noise = null, timer = null;
    let bus = null; // each playback has its own channel, cut at once on stop
    let cur = null, pos = 0, t0 = 0, playlist = [], pi = 0;
    let songKey = lsGet("tree2026.song", "medley");
    let voiceKey = lsGet("tree2026.voice", "piano");
    if (!SONGS[songKey] && songKey !== "medley") songKey = "medley";
    if (!VOICES[voiceKey]) voiceKey = "piano";
    const LEVEL = 0.55;
    const ducked = new Set();   // why the music is quieter right now: "dialog", "santa"

    function setup() {
      const a = ac();
      if (master) return;
      master = a.createGain(); master.gain.value = 0; master.connect(a.destination);
      // a small room reverb from decaying noise
      const conv = a.createConvolver(), len = a.sampleRate * 2.4, buf = a.createBuffer(2, len, a.sampleRate);
      for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3); }
      conv.buffer = buf;
      const wet = a.createGain(); wet.gain.value = 0.22;
      conv.connect(wet).connect(master);
      out = a.createGain(); out.connect(master); out.connect(conv);
      noise = a.createBuffer(1, a.sampleRate * 0.3, a.sampleRate);
      const nd = noise.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    }

    // Each note rings only a little past its written length, so notes don't pile up.
    // The final notes of a song (`hold`) ring out for longer and fade on their own.
    function voiceNote(v, f, t, vel, len, dest, hold) {
      const a = audio, g = a.createGain();
      const peak = 0.14 * vel * v.gain;
      const decay = hold ? v.decay * 1.8 : v.decay;
      const ring = hold ? decay : vel < 1 ? Math.min(v.decay * 0.55, len + 0.25) : Math.min(v.decay, len + 0.9);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(peak, t + (v.piano ? 0.012 : 0.004));
      g.gain.exponentialRampToValueAtTime(0.0001, t + ring);
      g.connect(dest);
      if (v.piano) {
        const lp = a.createBiquadFilter(); lp.type = "lowpass";
        lp.frequency.setValueAtTime(Math.min(9500, f * 9), t);
        lp.frequency.exponentialRampToValueAtTime(Math.max(800, f * 2.4), t + decay);
        lp.connect(g);
        for (const [mul, amp, type] of [[1, 1, "triangle"], [2, 0.32, "sine"], [3, 0.12, "sine"], [4, 0.04, "sine"]]) {
          const o = a.createOscillator(), og = a.createGain();
          o.type = type; o.frequency.value = f * mul; og.gain.value = amp;
          o.connect(og).connect(lp); o.start(t); o.stop(t + decay + 0.05);
        }
      } else {
        for (const [mul, amp] of v.parts) {
          const o = a.createOscillator(), og = a.createGain();
          o.type = "sine"; o.frequency.value = f * mul;
          og.gain.setValueAtTime(amp, t);
          og.gain.exponentialRampToValueAtTime(0.0001, t + decay / (mul > 1.5 ? Math.sqrt(mul) * 1.4 : 1));
          o.connect(og).connect(g); o.start(t); o.stop(t + decay + 0.05);
        }
      }
    }
    function sleighNote(t, vel, dest) {
      const a = audio, s = a.createBufferSource(), bp = a.createBiquadFilter(), g = a.createGain();
      s.buffer = noise; bp.type = "bandpass"; bp.frequency.value = 8200; bp.Q.value = 1.2;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05 * vel, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      s.connect(bp).connect(g).connect(dest); s.start(t); s.stop(t + 0.2);
    }

    function startSong(key, at) { cur = build(SONGS[key]); pos = 0; t0 = at; }
    function pump() {
      const a = audio, ahead = a.currentTime + 0.3;
      while (cur) {
        if (pos >= cur.ev.length) {
          const end = t0 + cur.end;
          if (end > ahead) break;
          // let the last chord ring before the next intro; a longer breath
          // before the medley starts over or a single song repeats
          const wrap = pi + 1 >= playlist.length;
          pi = (pi + 1) % playlist.length;
          startSong(playlist[pi], end + (playlist.length === 1 ? 2.2 : wrap ? 3.2 : 1.6));
          continue;
        }
        const e = cur.ev[pos], when = t0 + e.s;
        if (when > ahead) break;
        if (when > a.currentTime - 0.05) {
          const v = VOICES[voiceKey];
          if (e.sleigh) { if (v.sleigh) sleighNote(when, e.v, bus); }
          else voiceNote(v, hz(e.m), when, e.v, e.len, bus, e.hold);
        }
        pos++;
      }
    }
    function level() { return ducked.size ? LEVEL * 0.3 : LEVEL; }
    function play() {
      try {
        setup();
        if (timer) return;
        playlist = songKey === "medley" ? ["jingle", "wish", "deck", "silent"] : [songKey];
        pi = 0;
        bus = audio.createGain();
        bus.gain.setValueAtTime(0.0001, audio.currentTime);
        bus.gain.exponentialRampToValueAtTime(1, audio.currentTime + 0.6);
        bus.connect(out);
        startSong(playlist[0], audio.currentTime + 0.25);
        timer = setInterval(pump, 60); pump();
        master.gain.cancelScheduledValues(audio.currentTime);
        master.gain.setTargetAtTime(level(), audio.currentTime, 0.2);
      } catch { /* sound is optional */ }
    }
    function stop() {
      if (!timer) return;
      clearInterval(timer); timer = null; cur = null;
      const b = bus; bus = null;
      b.gain.cancelScheduledValues(audio.currentTime);
      b.gain.setTargetAtTime(0, audio.currentTime, 0.04); // silences notes already queued
      setTimeout(() => b.disconnect(), 500);
    }
    function restart() { if (!timer) return; stop(); play(); }
    return {
      SONGS, VOICES,
      get playing() { return !!timer; },
      get song() { return songKey; },
      get voice() { return voiceKey; },
      play, stop,
      setSong(k) { songKey = k; lsSet("tree2026.song", k); restart(); },
      setVoice(k) { voiceKey = k; lsSet("tree2026.voice", k); },
      duck(on, why = "dialog") {
        if (on) ducked.add(why); else ducked.delete(why);
        if (master && timer) master.gain.setTargetAtTime(level(), audio.currentTime, 0.25);
      },
    };
  })();

  /* ------------------------------------------------------------------ */
  /* The tree: a cone that turns. Everything is placed by (height, angle) */
  /* ------------------------------------------------------------------ */
  const TREE_STYLES = ["storybook", "lights", "paper", "lowpoly"];
  let treeStyle = "storybook";
  const TILT = 0.15;                 // how much we look down on the tree
  let W = 0, H = 0, DPR = 1, U = 1;
  let grow = 0.7, growTarget = 0.7;   // the tree grows as ornaments arrive
  let rot = 0;
  const intro = { reveal: 1, lights: 1, dir: "up", fx: null };

  function geo() {
    const baseY = 0.82 * H, treeH = 0.7 * H * grow, R = 0.4 * W * grow;
    return { cx: W / 2, baseY, apexY: baseY - treeH, treeH, R, groundY: baseY + R * 0.3 };
  }
  function project(h, phi, G, out = 1) {
    const r = G.R * h * out;
    return { x: G.cx + r * Math.sin(phi), y: G.apexY + h * G.treeH + r * Math.cos(phi) * TILT, z: Math.cos(phi) };
  }

  // glow sprites, one per colour
  const sprites = new Map();
  function sprite(rgb) {
    let s = sprites.get(rgb);
    if (s) return s;
    s = document.createElement("canvas"); s.width = s.height = 64;
    const g = s.getContext("2d"), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.14, `rgba(${rgb},1)`);
    gr.addColorStop(0.4, `rgba(${rgb},.32)`); gr.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    sprites.set(rgb, s);
    return s;
  }

  // string lights spiralling round the cone (the spiral intro's spark follows the same turns)
  const GARLAND_TURNS = 5;
  const lights = [];
  (() => {
    const rnd = seeded(9), n = 84, turns = GARLAND_TURNS;
    for (let k = 0; k < n; k++) {
      const h = 0.08 + 0.9 * (k + 0.5) / n;
      lights.push({ h, th: h * turns * TAU, ph: rnd() * TAU, sp: 0.6 + rnd() * 1.4, ci: k % 4 });
    }
  })();
  const LIGHT_COLORS = {
    storybook: ["255,96,86", "255,206,92", "112,196,255", "150,226,120"],
    paper: ["255,226,160", "255,212,140", "255,238,204", "255,198,128"],
    lowpoly: ["255,222,150", "255,204,128", "255,238,196", "255,190,120"],
  };
  let ripples = [];
  function rippleBoost(x, y, now) {
    let b = 0;
    for (const r of ripples) {
      const age = (now - r.t0) / 1000;
      const d = Math.hypot(x - r.x, y - r.y), front = age * W * 0.55, w = W * 0.07;
      b += Math.exp(-((d - front) ** 2) / (2 * w * w)) * Math.max(0, 1 - age / 1.6);
    }
    return b;
  }
  function drawLights(c, G, now) {
    const t = now / 1000, cols = LIGHT_COLORS[treeStyle];
    const cartoon = treeStyle === "storybook";
    for (const L of lights) {
      const phi = L.th + rot, z = Math.cos(phi);
      if (z < -0.25 || (intro.dir === "down" ? L.h : 1 - L.h) > intro.lights * 1.08) continue;
      const p = project(L.h, phi, G, 1.02);
      const tw = 0.62 + 0.38 * Math.sin(t * L.sp * 2 + L.ph);
      const a = clamp((z + 0.25) / 0.5, 0, 1) * Math.min(1.6, tw + rippleBoost(p.x, p.y, now) * 1.4);
      const rgb = cols[L.ci];
      const r = (cartoon ? 3.1 : 2.2) * U * (0.8 + 0.2 * (z + 1) / 2);
      c.globalAlpha = Math.min(1, a * 0.85);
      const gs = r * (cartoon ? 6 : 8);
      c.drawImage(sprite(rgb), p.x - gs, p.y - gs, gs * 2, gs * 2);
      c.globalAlpha = 1;
      if (cartoon) { // a little round bulb with a shine
        c.fillStyle = `rgb(${rgb})`; c.beginPath(); c.ellipse(p.x, p.y + r * 0.3, r, r * 1.25, 0, 0, TAU); c.fill();
        c.fillStyle = "rgba(255,255,255,.75)"; c.beginPath(); c.arc(p.x - r * 0.35, p.y - r * 0.1, r * 0.32, 0, TAU); c.fill();
      } else {
        c.fillStyle = `rgba(255,248,228,${Math.min(1, 0.45 + a)})`;
        c.beginPath(); c.arc(p.x, p.y, r * 0.8, 0, TAU); c.fill();
      }
    }
  }

  /* --- ground, skirt, basket, presents --------------------------------- */
  function drawGroundGlow(c, G) {
    c.save(); c.translate(G.cx, G.groundY); c.scale(1, 0.28);
    const r = G.R * 1.6, gr = c.createRadialGradient(0, 0, 0, 0, 0, r);
    gr.addColorStop(0, "rgba(244,196,106,.3)"); gr.addColorStop(0.55, "rgba(236,242,246,.07)"); gr.addColorStop(1, "rgba(236,242,246,0)");
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill();
    c.restore();
  }
  function drawSkirt(c, G) {
    const cy = G.baseY + G.R * 0.1, rx = G.R * 1.16, ry = G.R * 0.2;
    const gr = c.createRadialGradient(G.cx, cy, 0, G.cx, cy, rx);
    gr.addColorStop(0, "#d4554a"); gr.addColorStop(1, "#8f2b25");
    c.save(); c.translate(G.cx, cy); c.scale(1, ry / rx);
    c.fillStyle = gr; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
    c.strokeStyle = "rgba(255,230,200,.13)"; c.lineWidth = 2 * U; // felt stitches
    c.setLineDash([5 * U, 5 * U]); c.beginPath(); c.arc(0, 0, rx * 0.8, 0, TAU); c.stroke(); c.setLineDash([]);
    c.restore();
    // fluffy white trim
    const n = 34;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU, x = G.cx + Math.cos(a) * rx, y = cy + Math.sin(a) * ry;
      c.fillStyle = Math.sin(a) > 0 ? "#f4f1ea" : "#d9d5cc";
      c.beginPath(); c.arc(x, y, G.R * 0.055, 0, TAU); c.fill();
    }
  }
  // Storybook: the tree stands in a soft, lumpy drift of snow.
  const SNOW_SPARKS = (() => {
    const rnd = seeded(33);
    return Array.from({ length: 14 }, () => ({ u: rnd() * 1.7 - 0.85, v: 0.25 + rnd() * 0.65, s: 0.6 + rnd() * 0.6 }));
  })();
  const SB_DRIFT = { rx: 1.14, ry: 0.16, dome: 0.09 }; // drift size, in tree radii
  function drawSnowMound(c, G) {
    const cy = G.groundY, rx = G.R * SB_DRIFT.rx, ry = G.R * SB_DRIFT.ry, dome = G.R * SB_DRIFT.dome;
    const line = "rgba(58,82,112,.55)";
    c.fillStyle = "rgba(0,0,0,.32)"; // shadow on the ground
    c.beginPath(); c.ellipse(G.cx, cy + ry * 0.35, rx * 1.02, ry * 0.95, 0, 0, TAU); c.fill();
    const mound = new Path2D(), S = 120;
    for (let s = 0; s <= S; s++) { // back edge, left to right, with a few soft lumps
      const u = -1 + (2 * s) / S, k = 1 - u * u;
      const lump = G.R * 0.025 * Math.sin(u * 9.5 + 0.7) * k + G.R * 0.018 * Math.sin(u * 23) * k;
      const y = cy - ry * Math.sqrt(k) - dome * k - lump;
      if (s) mound.lineTo(G.cx + u * rx, y); else mound.moveTo(G.cx + u * rx, y);
    }
    for (let s = S; s >= 0; s--) { // front edge, right to left, slightly scalloped
      const u = -1 + (2 * s) / S, k = 1 - u * u;
      mound.lineTo(G.cx + u * rx, cy + ry * Math.sqrt(k) + G.R * (0.03 * Math.abs(Math.sin(u * 5.5 + 0.4)) + 0.012 * Math.sin(u * 17)) * Math.sqrt(k));
    }
    mound.closePath();
    const fill = c.createLinearGradient(0, cy - ry - dome, 0, cy + ry);
    fill.addColorStop(0, "#f7fbff"); fill.addColorStop(0.55, "#e2ecf6"); fill.addColorStop(1, "#b4c6dc");
    c.fillStyle = fill; c.fill(mound);
    c.save(); c.clip(mound);
    const side = c.createLinearGradient(G.cx - rx, 0, G.cx + rx, 0); // same light as the tree: from the left
    side.addColorStop(0, "rgba(255,255,255,.35)"); side.addColorStop(0.45, "rgba(255,255,255,0)");
    side.addColorStop(0.6, "rgba(70,96,140,0)"); side.addColorStop(1, "rgba(70,96,140,.3)");
    c.fillStyle = side; c.fill(mound);
    c.strokeStyle = "rgba(90,120,160,.28)"; c.lineWidth = 2 * U; c.lineCap = "round"; // drift lines
    for (const [u0, u1, v] of [[-0.85, -0.45, 0.45], [-0.3, 0.15, 0.75], [0.4, 0.8, 0.5], [-0.6, -0.2, 0.9], [0.25, 0.55, 0.95]]) {
      c.beginPath();
      c.moveTo(G.cx + u0 * rx, cy + ry * v * 0.6);
      c.quadraticCurveTo(G.cx + ((u0 + u1) / 2) * rx, cy + ry * (v * 0.6 - 0.25), G.cx + u1 * rx, cy + ry * v * 0.6);
      c.stroke();
    }
    c.fillStyle = "rgba(255,255,255,.9)"; // a few glints
    for (const p of SNOW_SPARKS) {
      const x = G.cx + p.u * rx, y = cy + ry * (p.v - 0.3), r = 1.4 * U * p.s;
      c.beginPath(); c.moveTo(x, y - r * 2); c.lineTo(x + r * 0.5, y); c.lineTo(x, y + r * 2); c.lineTo(x - r * 0.5, y); c.closePath(); c.fill();
      c.beginPath(); c.moveTo(x - r * 2, y); c.lineTo(x, y + r * 0.5); c.lineTo(x + r * 2, y); c.lineTo(x, y - r * 0.5); c.closePath(); c.fill();
    }
    c.restore();
    c.strokeStyle = line; c.lineWidth = 2 * U; c.lineJoin = "round"; c.stroke(mound);
  }
  const PRESENTS = [
    { x: -1.02, w: 0.34, h: 0.2, box: ["#c4473e", "#8e2a24"], rib: "#f3d68b" },
    { x: -0.66, w: 0.24, h: 0.28, box: ["#e9c77d", "#b98e3f"], rib: "#c4473e" },
    { x: 0.7, w: 0.3, h: 0.17, box: ["#7f9fb4", "#4f6f84"], rib: "#f8f0e3" },
    { x: 1.02, w: 0.24, h: 0.25, box: ["#2f6b52", "#1b4535"], rib: "#f3d68b" },
    { x: 0.2, w: 0.22, h: 0.14, box: ["#f8f0e3", "#d6c7ad"], rib: "#c4473e", front: true },
  ];
  // Presents: same places under the tree, drawn to match each tree style.
  const GIFT_COLORS = {
    storybook: [["#e4574b", "#ffd65c", "dots"], ["#ffcf5a", "#e4574b", "stripes"], ["#6ec6e8", "#fff4e0", "dots"], ["#58b27e", "#ffd65c", "stripes"], ["#fff4e0", "#e4574b", "stars"]],
    lights: [["255,110,96"], ["255,206,110"], ["120,200,255"], ["150,230,150"], ["255,240,214"]],
    paper: [["#c9473d", "#f3e3c2"], ["#e2b65a", "#2e6a50"], ["#5f8fa8", "#f3e3c2"], ["#2f6b52", "#e2b65a"], ["#efe6d4", "#c9473d"]],
    // muted, warm tones that sit with the sage-green tree
    lowpoly: [[[190, 92, 80], [238, 214, 160]], [[222, 184, 108], [186, 88, 78]], [[120, 150, 170], [240, 230, 210]], [[92, 138, 108], [236, 206, 140]], [[236, 226, 206], [186, 88, 78]]],
  };
  /* Presents come alive a little ---------------------------------------- */
  // A click makes a present hop: the box squashes, jumps, its lid pops a bit
  // higher than the box and shakes its snow off, then it lands and wobbles to
  // rest. Hovering one gives it a small nudge, and every so often one of them
  // jiggles by itself, as if something inside moved. This plays whatever the
  // system's reduced-motion setting says: it's part of the scene, not chrome.
  //
  // About two clicks in five are a surprise instead, picked at random from five:
  //   stars  a little fountain of gold stars bursts out as the lid pops, with a bell
  //   chain  the landing bumps the others, and they hop one after another outwards
  //   peek   the lid stays up while a reindeer or a snowman peeks out, looks
  //          around, blinks, and ducks back in
  //   nest   a smaller present rises out, its own lid pops, and an even smaller
  //          one peeks out of that, each with a higher ding, then all sink back
  //   card   a folded card rises out, opens to a fixed greeting, then folds and
  //          sinks back. Always one of GREETINGS, never a visitor's card: the
  //          host's "Draw a card" is where visitors' words get revealed.
  // peek, nest and card are "open" moves: the lid is held up while something
  // comes out. `?egg=stars|chain|peek|nest|card` in the address makes every
  // click that surprise (for trying them out).
  const giftFx = PRESENTS.map(() => null); // { kind, t0, dur, dir, egg, critter, msg, shook, chained, rang, rang2 }
  const giftRects = [];                     // where each present was drawn, in tree-canvas units
  const giftStars = [];                     // the fountain's bits, in tree-canvas units
  let giftQueue = [];                       // hops waiting their turn in a chain: { i, at }
  let nextJiggle = performance.now() + 9000, lastGiftT = 0;
  // an open move's length comes from its egg
  const GIFT_FX = { hop: 820, jiggle: 760, nudge: 480, peek: 2400, nest: 3000, card: 4600 };
  // 0.4 now there are five: each one turns up about one click in twelve
  const EGGS = ["stars", "chain", "peek", "nest", "card"], EGG_ODDS = 0.4;
  const OPEN_EGGS = ["peek", "nest", "card"];
  const forcedEgg = EGGS.find((e) => e === new URLSearchParams(location.search).get("egg"));
  const bigFx = (k) => k === "hop" || k === "open";
  function startGiftFx(i, kind, egg = null) {
    const cur = giftFx[i];
    // a hop is never cut short by a smaller move, and an open move by nothing
    if (cur && performance.now() - cur.t0 < cur.dur && bigFx(cur.kind) && (!bigFx(kind) || cur.kind === "open")) return;
    giftFx[i] = {
      kind, t0: performance.now(), dur: GIFT_FX[kind === "open" ? egg : kind], dir: Math.random() < 0.5 ? -1 : 1,
      egg, critter: Math.random() < 0.5 ? "deer" : "snowman",
      msg: (() => { const g = tr("greetings"); return g[Math.floor(Math.random() * g.length)]; })(),
    };
  }
  // a click: a hop, or now and then a surprise
  function popGift(i) {
    const egg = forcedEgg || (Math.random() < EGG_ODDS ? EGGS[Math.floor(Math.random() * EGGS.length)] : null);
    startGiftFx(i, OPEN_EGGS.includes(egg) ? "open" : "hop", egg);
  }
  // an open move's timing, as fractions of its length: the lid going up and
  // coming down, and what's inside coming out and going back in
  const OPEN_T = {
    peek: { up: [0.06, 0.18], down: [0.78, 0.87], out: [0.18, 0.32], back: [0.68, 0.78] },
    nest: { up: [0.05, 0.14], down: [0.82, 0.9], out: [0.14, 0.28], back: [0.72, 0.82] },
    card: { up: [0.04, 0.11], down: [0.86, 0.93], out: [0.1, 0.22], back: [0.8, 0.88] },
  };
  const ease = (q, a, b) => { const u = clamp((q - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); };
  const easeBack = (q, a, b) => { const u = clamp((q - a) / (b - a), 0, 1) - 1; return 1 + 2.7 * u * u * u + 1.7 * u * u; };
  // the pose at this moment: the box's lift, squash and tilt, the lid's own
  // extra lift and tilt (lifts are fractions of the box's height), and how far
  // out a peeking critter is
  function giftPose(fx, now) {
    const p = { y: 0, sx: 1, sy: 1, rot: 0, lid: 0, lidRot: 0, peek: 0, q: 0 };
    if (!fx) return p;
    const q = p.q = clamp((now - fx.t0) / fx.dur, 0, 1);
    const bump = (a, b) => (q > a && q < b ? Math.sin(Math.PI * (q - a) / (b - a)) : 0);
    const settle = (a, n, amp) => (q > a ? amp * Math.sin(((q - a) / (1 - a)) * Math.PI * n) * (1 - (q - a) / (1 - a)) : 0);
    if (fx.kind === "hop") {
      const squash = bump(0, 0.16) + 0.6 * bump(0.5, 0.66), stretch = bump(0.14, 0.4);
      p.sy = 1 - 0.14 * squash + 0.07 * stretch;
      p.sx = 1 + 0.1 * squash - 0.04 * stretch;
      p.y = -0.24 * bump(0.14, 0.52);
      p.lid = -0.3 * bump(0.2, 0.66);
      p.lidRot = 0.14 * fx.dir * bump(0.2, 0.66);
      p.rot = settle(0.6, 3, 0.05 * fx.dir);
    } else if (fx.kind === "open") {
      const T = OPEN_T[fx.egg], land = T.down[1];
      const squash = bump(0, 0.07) + 0.6 * bump(land, land + 0.06);
      p.sy = 1 - 0.12 * squash; p.sx = 1 + 0.08 * squash;
      p.y = -0.1 * bump(0.05, 0.17);
      const up = ease(q, ...T.up) * (1 - ease(q, ...T.down));
      p.lid = -(1 + 0.04 * Math.sin(q * Math.PI * 9)) * up; // held up, bobbing a little
      p.lidRot = (fx.egg === "card" ? 0.7 : 0.32) * fx.dir * up; // tipped well aside for the card
      p.rot = settle(land + 0.03, 2, 0.04 * fx.dir);
      p.peek = easeBack(q, ...T.out) * (1 - ease(q, ...T.back));
    } else if (fx.kind === "jiggle") {
      p.rot = settle(0, 6, 0.045 * fx.dir);
      p.lid = -0.07 * bump(0.08, 0.3) - 0.045 * bump(0.42, 0.6);
      p.sy = 1 - 0.03 * bump(0.05, 0.25);
    } else {
      p.rot = settle(0, 4, 0.03 * fx.dir);
      p.lid = -0.04 * bump(0.05, 0.35);
    }
    return p;
  }
  // where the lid meets the box, as a y in the present's own frame
  function lidLine(x, y, w, h) {
    if (treeStyle === "lights") return y + h * 0.22;
    if (treeStyle === "lowpoly") return y + w * 0.16 + h * 0.26 * 0.85;
    return y + h * 0.28;
  }
  function paintGift(c, x, y, w, h, col, now, i) {
    if (treeStyle === "storybook") giftStorybook(c, x, y, w, h, col, i);
    else if (treeStyle === "lights") giftLights(c, x, y, w, h, col[0], now, i);
    else if (treeStyle === "paper") giftPaper(c, x, y, w, h, col, i);
    else giftLowpoly(c, x, y, w, h, col, i);
  }
  // The same painting twice: the box below the lid line stays put, the lid
  // above it lifts by `lift` px and tips by `rot` on its own. `inside(ly)`
  // draws whatever comes out in between, hidden while it's below the rim.
  // i < 0 is one of the nest's little presents (no snow, no hit area).
  function paintGiftOpen(c, x, y, w, h, col, now, i, lift, rot, inside) {
    const ly = lidLine(x, y, w, h), bx = x + w / 2, far = Math.max(w, h) * 4;
    const above = () => { c.beginPath(); c.rect(x - far, ly - far, w + far * 2, far); c.clip(); };
    c.save();
    c.beginPath(); c.rect(x - far, ly, w + far * 2, far); c.clip();
    paintGift(c, x, y, w, h, col, now, i);
    c.restore();
    if (inside) { c.save(); above(); inside(ly); c.restore(); }
    c.save();
    c.translate(bx, ly + lift); c.rotate(rot); c.translate(-bx, -ly);
    above();
    paintGift(c, x, y, w, h, col, now, i);
    c.restore();
  }
  // The nest: a smaller present rises out of present i, its lid pops, and a
  // smaller one still peeks out of it. Drawn inside present i's opening (ly).
  function drawNest(c, fx, p, x, w, h, ly, now, i) {
    const q = p.q, cols = GIFT_COLORS[treeStyle];
    const w2 = w * 0.62, h2 = h * 0.62, w3 = w2 * 0.62, h3 = h2 * 0.62;
    const x2 = x + (w - w2) / 2, base2 = ly + h2 - p.peek * (h2 + h * 0.2);
    const up2 = ease(q, 0.36, 0.42) * (1 - ease(q, 0.6, 0.66));
    const out3 = easeBack(q, 0.4, 0.5) * (1 - ease(q, 0.56, 0.62));
    if (!fx.rang && p.peek > 0.5) { fx.rang = true; chime([783.99, 1174.66], 0.04); }
    if (!fx.rang2 && out3 > 0.5) { fx.rang2 = true; chime([1174.66, 1760], 0.035); }
    c.save();
    const pivot = x2 + w2 / 2;
    c.translate(pivot, base2); c.rotate(0.08 * fx.dir * Math.sin(q * Math.PI * 7) * Math.min(1, p.peek)); c.translate(-pivot, -base2);
    paintGiftOpen(c, x2, base2 - h2, w2, h2, cols[(i + 1) % cols.length], now, -1,
      -up2 * Math.max(h2 * 0.8, h3 * 1.6), 0.3 * -fx.dir * up2, (ly2) => {
        if (out3 < 0.001) return;
        const base3 = ly2 + h3 - out3 * (h3 + h2 * 0.06);
        paintGift(c, x2 + (w2 - w3) / 2, base3 - h3, w3, h3, cols[(i + 2) % cols.length], now, -1);
      });
    c.restore();
  }
  // The card: rises folded and small, then grows as its cover flips up over
  // the top (the near edge swings out toward you mid-flip). The top page has
  // a holly sprig, the bottom one fx.msg, written by hand, over a gold swash;
  // a few sparkles twinkle round it while it's open. Then it folds and sinks
  // back. Its bottom middle rides up out of the box's opening (ly).
  const CARD_LOOK = {
    storybook: { cover: ["#d4554a", "#a8352d"], gold: "#f3c95c", ink: "#8e2a24", line: "rgba(70,32,16,.55)", shade: "rgba(0,0,0,.28)" },
    paper: { cover: ["#c9473d", "#a83a31"], gold: "#e2b65a", ink: "#8e2a24", line: null, shade: "rgba(0,0,0,.4)" },
    lowpoly: { cover: ["rgb(200,98,86)", "rgb(170,80,70)"], gold: "rgb(236,206,140)", ink: "rgb(150,62,54)", line: null, shade: "rgba(0,0,0,.22)" },
  };
  function drawGiftCard(c, fx, p, cx, ly, h, R, now) {
    const q = p.q, u = ease(q, 0.24, 0.36) * (1 - ease(q, 0.72, 0.8)); // how open it is
    if (!fx.rang && u > 0.5) { fx.rang = true; chime([783.99, 987.77, 1174.66, 1567.98], 0.035); }
    const k = 0.34 + 0.66 * u, cw = R * 0.86 * k, ph = R * 0.3 * k, rr = cw * 0.03;
    const bottom = ly + ph * 1.05 - p.peek * (ph * 1.05 + h * 0.5 + R * 0.04);
    const hy = bottom - ph, x0 = cx - cw / 2;            // the fold, and the card's left edge
    const ang = u * Math.PI, ext = ph * Math.cos(ang);   // the cover's reach: > 0 down over the front, < 0 up
    const spread = 1 + 0.16 * Math.sin(ang);             // its free edge, nearer to you mid-flip, looks wider
    const glow = treeStyle === "lights", L = CARD_LOOK[treeStyle] || CARD_LOOK.storybook;
    const roundPoly = (pts, r) => {
      const n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], path = new Path2D();
      path.moveTo(...mid(pts[n - 1], pts[0]));
      for (let j = 0; j < n; j++) { const a = pts[j], b = pts[(j + 1) % n]; path.arcTo(a[0], a[1], ...mid(a, b), Array.isArray(r) ? r[j] : r); } // r: one radius, or one per corner
      path.closePath();
      return path;
    };
    const star = (x, y, r, pts = 5, inner = 0.45) => {
      const path = new Path2D();
      for (let j = 0; j < pts * 2; j++) { const rad = j % 2 ? r * inner : r, an = (j / (pts * 2)) * TAU - Math.PI / 2; path.lineTo(x + Math.cos(an) * rad, y + Math.sin(an) * rad); }
      path.closePath();
      return path;
    };
    // a face of the card: filled (with a soft shadow) or, in the lights scene, outlined in light
    const face = (path, fill, shadow = true) => {
      if (glow) {
        c.save(); c.globalCompositeOperation = "lighter";
        c.restore();
        c.fillStyle = "rgba(14,18,30,.92)"; c.fill(path); // dark inside, so the lid's lights don't show through
        c.save(); c.globalCompositeOperation = "lighter";
        c.shadowColor = "rgba(255,220,150,.95)"; c.shadowBlur = 8 * U;
        c.strokeStyle = "rgba(255,236,190,.9)"; c.lineWidth = 1.4 * U; c.stroke(path);
        c.restore();
        return;
      }
      c.save();
      if (shadow) { c.shadowColor = L.shade; c.shadowBlur = 10 * U; c.shadowOffsetY = 3 * U; }
      c.fillStyle = fill; c.fill(path);
      c.restore();
      if (L.line) { c.strokeStyle = L.line; c.lineWidth = 1.4 * U; c.stroke(path); }
    };
    const paper = (y0, y1) => {
      const g = c.createLinearGradient(0, Math.min(y0, y1), 0, Math.max(y0, y1));
      g.addColorStop(0, "#fffaf0"); g.addColorStop(1, "#f3e8d2");
      return g;
    };
    // a thin inset border, the same on every face
    const inset = (path) => {
      if (glow) return;
      c.save(); c.clip(path);
      c.strokeStyle = L.gold; c.globalAlpha = 0.85; c.lineWidth = Math.max(1, cw * 0.007);
      c.stroke(path);
      c.restore();
    };
    c.save();
    c.translate(cx, bottom); c.rotate(0.05 * fx.dir * Math.sin(q * Math.PI * 4) * (1 - u * 0.7)); c.translate(-cx, -bottom);

    // the bottom page, and the greeting on it
    const low = roundPoly([[x0, hy], [x0 + cw, hy], [x0 + cw, bottom], [x0, bottom]], [0, 0, rr, rr]); // square along the fold
    face(low, paper(hy, bottom));
    const ta = ease(u, 0.75, 1);
    if (ta > 0) {
      c.save();
      c.globalAlpha = ta;
      c.textAlign = "center"; c.textBaseline = "middle";
      const font = (s) => `600 ${s}px Caveat, "Bradley Hand", "Segoe Print", ${HAND_CJK}, cursive`;
      let fs = ph * 0.46;
      c.font = font(fs);
      const fit = (cw * 0.8) / c.measureText(fx.msg).width;
      if (fit < 1) c.font = font(fs *= fit);
      const ty = hy + ph * 0.44;
      if (glow) { c.globalCompositeOperation = "lighter"; c.shadowColor = "rgba(255,220,150,.95)"; c.shadowBlur = 8 * U; c.fillStyle = "rgba(255,240,210,.95)"; }
      else c.fillStyle = L.ink;
      c.fillText(fx.msg, cx, ty);
      // a gold swash under it, with a dot at each end
      const sw = Math.min(cw * 0.32, c.measureText(fx.msg).width * 0.55), sy = ty + fs * 0.55;
      c.strokeStyle = glow ? "rgba(255,236,190,.85)" : L.gold; c.lineWidth = Math.max(1, ph * 0.025); c.lineCap = "round";
      c.beginPath(); c.moveTo(cx - sw, sy); c.bezierCurveTo(cx - sw * 0.4, sy + ph * 0.07, cx + sw * 0.4, sy - ph * 0.07, cx + sw, sy); c.stroke();
      c.fillStyle = c.strokeStyle;
      for (const sd of [-1, 1]) { c.beginPath(); c.arc(cx + sd * sw * 1.08, sy, ph * 0.022, 0, TAU); c.fill(); }
      c.restore();
    }
    inset(roundPoly([[x0 + cw * 0.03, hy + cw * 0.03], [x0 + cw * 0.97, hy + cw * 0.03], [x0 + cw * 0.97, bottom - cw * 0.03], [x0 + cw * 0.03, bottom - cw * 0.03]], rr * 0.6));

    // the cover: a quad from the fold to its free edge
    if (Math.abs(ext) > 0.5) {
      const fy = hy + ext, half = (cw / 2) * spread;
      const lid = roundPoly([[x0, hy], [x0 + cw, hy], [cx + half, fy], [cx - half, fy]], [0, 0, rr, rr]);
      const front = ext > 0, sq = Math.abs(Math.cos(ang)); // how flat it looks, for what's drawn on it
      if (front) {
        const g = c.createLinearGradient(0, hy, 0, fy);
        g.addColorStop(0, L.cover[0]); g.addColorStop(1, L.cover[1]);
        face(lid, g);
      } else face(lid, paper(fy, hy), false);
      if (!glow) {
        c.save(); c.clip(lid);
        // the free edge, coming toward you, catches the light mid-flip
        c.fillStyle = `rgba(255,255,255,${0.18 * Math.sin(ang)})`; c.fill(lid);
        // what's printed on the face, squashed by the flip
        c.translate(cx, hy + ext / 2); c.scale(spread * 0.92, sq);
        if (front) {
          c.fillStyle = "rgba(255,255,255,.28)"; // snowy dots
          const rnd = seeded(7);
          for (let j = 0; j < 16; j++) { c.beginPath(); c.arc((rnd() - 0.5) * cw * 0.9, (rnd() - 0.5) * ph * 0.85, ph * (0.015 + rnd() * 0.02), 0, TAU); c.fill(); }
          c.fillStyle = L.gold; c.fill(star(0, ph * 0.03, ph * 0.3));
          c.fillStyle = "rgba(255,255,255,.35)"; c.fill(star(-ph * 0.04, -ph * 0.01, ph * 0.1));
        } else {
          // a holly sprig: two pointed leaves and three berries, with a few gold specks
          for (const sd of [-1, 1]) {
            c.save(); c.rotate(sd * 0.35);
            const lw = ph * 0.34, lh = ph * 0.13, leaf = new Path2D();
            leaf.moveTo(0, 0);
            leaf.quadraticCurveTo(sd * lw * 0.5, -lh * 1.6, sd * lw, 0);
            leaf.quadraticCurveTo(sd * lw * 0.5, lh * 1.6, 0, 0);
            c.fillStyle = sd < 0 ? "#3f8a63" : "#2f6b52"; c.fill(leaf);
            c.strokeStyle = "rgba(255,255,255,.3)"; c.lineWidth = Math.max(1, ph * 0.012);
            c.beginPath(); c.moveTo(sd * lw * 0.1, 0); c.lineTo(sd * lw * 0.85, 0); c.stroke();
            c.restore();
          }
          for (const [bx, by] of [[-0.06, 0.02], [0.06, 0.03], [0, -0.06]]) {
            c.fillStyle = "#c4473e"; c.beginPath(); c.arc(bx * ph, by * ph, ph * 0.065, 0, TAU); c.fill();
            c.fillStyle = "rgba(255,255,255,.55)"; c.beginPath(); c.arc(bx * ph - ph * 0.02, by * ph - ph * 0.02, ph * 0.02, 0, TAU); c.fill();
          }
          c.fillStyle = L.gold;
          for (const [gx, gy] of [[-0.36, -0.2], [0.4, 0.16], [-0.3, 0.22], [0.33, -0.24]]) c.fill(star(gx * cw, gy * ph, ph * 0.04, 4, 0.35));
        }
        c.restore();
        inset(roundPoly([[x0 + cw * 0.03, hy + Math.sign(ext) * cw * 0.03], [x0 + cw * 0.97, hy + Math.sign(ext) * cw * 0.03],
          [cx + half - cw * 0.03 * spread, fy - Math.sign(ext) * cw * 0.03], [cx - half + cw * 0.03 * spread, fy - Math.sign(ext) * cw * 0.03]], rr * 0.6));
      } else face(star(cx, hy + ext / 2, Math.min(ph * (ext > 0 ? 0.3 : 0.22), Math.abs(ext) * 0.35))); // lights: a star in light on either face
      // the fold's crease, shaded on both sides once it's open
      if (!glow && ext < 0) {
        const g = c.createLinearGradient(0, hy - ph * 0.12, 0, hy + ph * 0.12);
        g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.5, "rgba(0,0,0,.12)"); g.addColorStop(1, "rgba(0,0,0,0)");
        c.fillStyle = g; c.fillRect(x0 + rr, hy - ph * 0.12, cw - rr * 2, ph * 0.24);
      }
    }
    // sparkles round the open card
    if (ta > 0) {
      c.save();
      if (glow) c.globalCompositeOperation = "lighter";
      const t = now / 1000, top = hy - ph;
      for (const [sx, sy, ph0] of [[x0 - cw * 0.05, top + ph * 0.3, 0], [x0 + cw * 1.05, top + ph * 0.6, 1.7], [x0 + cw * 0.92, top - ph * 0.12, 3.1], [x0 + cw * 0.08, bottom + ph * 0.1, 4.4]]) {
        const tw = 0.5 + 0.5 * Math.sin(t * 6 + ph0);
        c.globalAlpha = ta * (0.35 + 0.65 * tw);
        c.fillStyle = glow ? "rgba(255,240,210,.95)" : "#fff4cf";
        c.shadowColor = "rgba(255,210,120,.9)"; c.shadowBlur = 6 * U;
        c.fill(star(sx, sy, ph * (0.07 + 0.04 * tw), 4, 0.3));
      }
      c.restore();
    }
    c.restore();
  }

  // the critter's head, its centre at (0, 0) and radius s: filled in the
  // storybook, paper and lowpoly scenes, drawn as glowing lines in the lights one
  function drawCritter(c, kind, s, blink) {
    const glow = treeStyle === "lights";
    const shape = (path, fill, line) => {
      if (glow) {
        c.save(); c.globalCompositeOperation = "lighter";
        c.shadowColor = "rgba(255,220,150,.95)"; c.shadowBlur = 8 * U;
        c.strokeStyle = "rgba(255,236,190,.9)"; c.lineWidth = 1.4 * U; c.stroke(path);
        c.restore();
        return;
      }
      c.save();
      if (treeStyle === "paper") { c.shadowColor = "rgba(0,0,0,.35)"; c.shadowBlur = 5 * U; c.shadowOffsetY = 2 * U; }
      c.fillStyle = fill; c.fill(path);
      c.restore();
      if (line && treeStyle === "storybook") { c.strokeStyle = "rgba(70,32,16,.55)"; c.lineWidth = 1.4 * U; c.stroke(path); }
    };
    const P = (fn) => { const p = new Path2D(); fn(p); return p; };
    const eyes = () => {
      for (const sd of [-1, 1]) {
        const ex = sd * s * 0.36, ey = -s * 0.08;
        if (blink) shape(P((p) => p.rect(ex - s * 0.13, ey - s * 0.02, s * 0.26, s * 0.05)), "#2a1a10");
        else {
          shape(P((p) => p.ellipse(ex, ey, s * 0.12, s * 0.15, 0, 0, TAU)), "#2a1a10");
          if (!glow) { c.fillStyle = "#fff"; c.beginPath(); c.arc(ex + s * 0.04, ey - s * 0.05, s * 0.045, 0, TAU); c.fill(); }
        }
      }
    };
    if (kind === "deer") {
      // antlers, then ears, then the head and its muzzle
      c.save(); c.lineCap = "round"; c.lineJoin = "round";
      for (const sd of [-1, 1]) {
        const a = P((p) => {
          p.moveTo(sd * s * 0.35, -s * 0.8); p.quadraticCurveTo(sd * s * 0.55, -s * 1.5, sd * s * 0.95, -s * 1.75);
          p.moveTo(sd * s * 0.5, -s * 1.25); p.lineTo(sd * s * 0.15, -s * 1.6);
          p.moveTo(sd * s * 0.72, -s * 1.55); p.lineTo(sd * s * 1.2, -s * 1.45);
        });
        if (glow) shape(a);
        else { c.strokeStyle = "#7a4f2c"; c.lineWidth = s * 0.16; c.stroke(a); }
      }
      c.restore();
      for (const sd of [-1, 1]) shape(P((p) => p.ellipse(sd * s * 0.95, -s * 0.5, s * 0.36, s * 0.16, sd * -0.5, 0, TAU)), "#9a6a43", true);
      shape(P((p) => p.arc(0, 0, s, 0, TAU)), "#a8744a", true);
      shape(P((p) => p.ellipse(0, s * 0.45, s * 0.55, s * 0.4, 0, 0, TAU)), "#dcbb92");
      eyes();
      shape(P((p) => p.arc(0, s * 0.3, s * 0.2, 0, TAU)), "#e0453a", true);
      if (!glow) { c.fillStyle = "rgba(255,255,255,.7)"; c.beginPath(); c.arc(-s * 0.06, s * 0.24, s * 0.06, 0, TAU); c.fill(); }
    } else {
      // a snowman: round white head, coal eyes, a carrot nose and a little top hat
      shape(P((p) => p.arc(0, 0, s, 0, TAU)), "#f8f6f0", true);
      if (!glow) { c.fillStyle = "rgba(150,175,195,.25)"; c.beginPath(); c.arc(s * 0.25, s * 0.2, s * 0.8, -0.4, 2.2); c.fill(); }
      eyes();
      shape(P((p) => { p.moveTo(0, s * 0.12); p.lineTo(s * 0.75, s * 0.28); p.lineTo(0, s * 0.36); p.closePath(); }), "#ef8a2c", true);
      shape(P((p) => p.rect(-s * 0.8, -s * 0.95, s * 1.6, s * 0.18)), "#2b2b33", true);
      shape(P((p) => p.rect(-s * 0.52, -s * 1.7, s * 1.04, s * 0.78)), "#2b2b33", true);
      shape(P((p) => p.rect(-s * 0.52, -s * 1.12, s * 1.04, s * 0.14)), "#c4473e");
    }
  }

  // the stars' fountain: launched from a box's opening, falling back in a few arcs
  function launchStars(x, y, R) {
    const cols = treeStyle === "lights" ? ["255,224,150", "255,250,230", "255,170,120"] : ["#ffd45c", "#fff4cf", "#f3b23a", "#ffffff"];
    for (let k = 0; k < 36; k++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.4, v = R * (1 + Math.random() * 0.9);
      giftStars.push({
        x: x + (Math.random() - 0.5) * R * 0.05, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: R * (0.02 + Math.random() * 0.026), rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 8,
        star: Math.random() < 0.7, col: cols[k % cols.length], t: 0, life: 1.3 + Math.random() * 0.7,
      });
    }
    chime([1046.5, 1318.5, 1568, 2093], 0.045);
  }
  function drawGiftStars(c, dt, R) {
    const glow = treeStyle === "lights";
    for (let k = giftStars.length - 1; k >= 0; k--) {
      const s = giftStars[k];
      s.t += dt;
      if (s.t >= s.life) { giftStars.splice(k, 1); continue; }
      s.vy += R * 2.4 * dt; s.vx *= Math.pow(0.4, dt);
      s.x += s.vx * dt; s.y += s.vy * dt; s.rot += s.vr * dt;
      const a = Math.min(1, (s.life - s.t) / (s.life * 0.4));
      c.save();
      c.translate(s.x, s.y); c.rotate(s.rot);
      c.globalAlpha = a;
      if (glow) { c.globalCompositeOperation = "lighter"; c.shadowColor = `rgba(${s.col},1)`; c.shadowBlur = 10 * U; c.fillStyle = `rgba(${s.col},.95)`; }
      else { c.shadowColor = "rgba(255,210,120,.8)"; c.shadowBlur = 6 * U; c.fillStyle = s.col; }
      c.beginPath();
      if (s.star) for (let j = 0; j < 10; j++) { const rr = j % 2 ? s.r * 0.45 : s.r, an = (j / 10) * TAU - Math.PI / 2; c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
      else c.arc(0, 0, s.r * 0.45, 0, TAU);
      c.closePath(); c.fill();
      c.restore();
    }
  }

  function drawPresents(c, G, now) {
    const dt = lastGiftT ? Math.min(0.05, (now - lastGiftT) / 1000) : 0;
    lastGiftT = now;
    // chained hops whose turn has come
    giftQueue = giftQueue.filter((g) => (now >= g.at ? ((g.force && (giftFx[g.i] = null)), startGiftFx(g.i, "hop"), false) : true));
    // now and then, one present jiggles on its own
    if (now > nextJiggle) {
      nextJiggle = now + 10000 + Math.random() * 10000;
      const idle = giftFx.map((f, i) => (f ? -1 : i)).filter((i) => i >= 0);
      if (idle.length && introDone && !busy && !dialogsOpen() && !document.hidden)
        startGiftFx(idle[Math.floor(Math.random() * idle.length)], "jiggle");
    }
    PRESENTS.forEach((gf, i) => {
      const w = gf.w * G.R, h = gf.h * G.R;
      const x = G.cx + gf.x * G.R - w / 2, y = G.groundY + (gf.front ? G.R * 0.05 : 0) - h;
      const col = GIFT_COLORS[treeStyle][i];
      const wide = treeStyle === "lowpoly" ? w * 0.3 : w * 0.1; // the lowpoly box's side face sticks out right
      giftRects[i] = { x: x - w * 0.1, y: y - h * 0.4, w: w * 1.2 + wide, h: h * 1.4 };

      let fx = giftFx[i];
      if (fx && now - fx.t0 >= fx.dur) fx = giftFx[i] = null;
      const p = giftPose(fx, now);
      const bx = x + w / 2, by = y + h; // everything pivots on the middle of the box's base
      const ly = lidLine(x, y, w, h);
      const s = Math.min(w * 0.3, h * 0.6); // a peeking critter's head
      // an open move holds the lid high enough to clear what comes out
      const open = fx && fx.kind === "open" ? fx.egg : null;
      const liftPx = p.lid * (open === "peek" ? Math.max(h, s * 3.2) : open === "nest" ? h * 1.9 : open === "card" ? h * 1.1 : h);

      if (fx && bigFx(fx.kind)) {
        // the lid's snow comes off as it pops
        if (!fx.shook && p.q > (open ? 0.1 : 0.22)) {
          fx.shook = true;
          const sn = treeSnow.get(treeStyle + ":lid:" + i);
          if (sn) { knockSnow(sn, sn.w * 0.3); knockSnow(sn, sn.w * 0.7); }
          if (fx.egg === "stars") launchStars(bx, ly + p.y * h, G.R);
        }
        if (fx.egg === "chain" && !fx.chained && p.q > 0.56) {
          // the landing bumps the rest, outwards from this one by where they stand
          fx.chained = true;
          const order = PRESENTS.map((_, j) => j).sort((a, b) => PRESENTS[a].x - PRESENTS[b].x), me = order.indexOf(i);
          order.forEach((j, r) => { if (j !== i) giftQueue.push({ i: j, at: now + 60 + (Math.abs(r - me) - 1) * 150 }); });
        }
        if (open === "peek" && !fx.rang && p.peek > 0.5) { fx.rang = true; chime([783.99, 1174.66], 0.04); }
      }

      if (treeStyle !== "lights") {
        const lp = treeStyle === "lowpoly"; // a wider, lighter shadow so the boxes sit softly
        const air = 1 - Math.min(0.35, -p.y * 1.4); // the shadow shrinks and fades as the box leaves the floor
        c.save();
        c.globalAlpha = air;
        c.fillStyle = lp ? "rgba(0,0,0,.22)" : "rgba(0,0,0,.35)";
        c.beginPath(); c.ellipse(x + w / 2 + (lp ? w * 0.12 : 0), y + h, w * (lp ? 0.76 : 0.66) * air * p.sx, h * (lp ? 0.15 : 0.12) * air, 0, 0, TAU); c.fill();
        c.restore();
      }
      if (!fx) { paintGift(c, x, y, w, h, col, now, i); return; }

      c.save();
      c.translate(bx, by + p.y * h); c.rotate(p.rot); c.scale(p.sx, p.sy); c.translate(-bx, -by);
      if (Math.abs(p.lid) < 0.002 && Math.abs(p.lidRot) < 0.002) paintGift(c, x, y, w, h, col, now, i);
      else {
        // a critter or the nest comes out between box and lid; the card comes
        // out in front of the lid, which it has tipped aside
        paintGiftOpen(c, x, y, w, h, col, now, i, liftPx, p.lidRot, p.peek > 0.001 && open !== "card" ? () => {
          if (open === "nest") { drawNest(c, fx, p, x, w, h, ly, now, i); return; }
          c.translate(bx + w * 0.04 * fx.dir, ly + s * 1.15 - p.peek * s * 2.25);
          c.rotate(0.16 * Math.sin(p.q * Math.PI * 5) * Math.min(1, p.peek)); // looks one way, then the other
          drawCritter(c, fx.critter, s, (p.q > 0.45 && p.q < 0.475) || (p.q > 0.53 && p.q < 0.555));
        } : null);
        if (open === "card" && p.peek > 0.001) {
          // on the front canvas, in this present's frame (same transform as here)
          const far = G.R * 4, fc = gctx;
          fc.save();
          fc.setTransform(c.getTransform());
          fc.beginPath(); fc.rect(x - far, ly - far, w + far * 2, far); fc.clip(); // hidden while it's inside the box
          drawGiftCard(fc, fx, p, bx, ly, h, G.R, now);
          fc.restore();
          giftFrontUsed = true;
        }
      }
      c.restore();
    });
    if (giftStars.length) drawGiftStars(c, dt, G.R);
  }
  // the present under a page point (the front-most where two overlap), or -1
  function giftAt(px, py) {
    const k = treeScale();
    if (!k || !introDone || document.body.classList.contains("pre-intro")) return -1;
    const cx = (px - treeRect.left) * k, cy = (py - treeRect.top) * k;
    let hit = -1;
    giftRects.forEach((r, i) => { if (r && cx > r.x && cx < r.x + r.w && cy > r.y && cy < r.y + r.h) hit = i; });
    return hit;
  }

  function bowLoops(c, bx, by, bs, fill, stroke) {
    for (const side of [-1, 1]) {
      c.save(); c.translate(bx, by); c.scale(side, 1);
      c.beginPath(); c.moveTo(0, 0);
      c.bezierCurveTo(bs * 0.3, -bs * 0.9, bs * 1.25, -bs * 0.75, bs * 0.95, -bs * 0.05);
      c.bezierCurveTo(bs * 0.8, bs * 0.25, bs * 0.3, bs * 0.15, 0, 0);
      c.fillStyle = fill; c.fill();
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.4 * U; c.stroke(); }
      c.fillStyle = "rgba(0,0,0,.18)";
      c.beginPath(); c.ellipse(bs * 0.55, -bs * 0.3, bs * 0.18, bs * 0.1, -0.5, 0, TAU); c.fill();
      c.restore();
    }
    c.fillStyle = fill; c.beginPath(); c.arc(bx, by, bs * 0.2, 0, TAU); c.fill();
    if (stroke) { c.strokeStyle = stroke; c.lineWidth = 1.4 * U; c.stroke(); }
  }
  function giftStorybook(c, x, y, w, h, [box, rib, pat], i) {
    const line = "rgba(70,32,16,.55)", r = Math.min(w, h) * 0.12;
    const body = new Path2D(); body.roundRect(x, y + h * 0.24, w, h * 0.76, [0, 0, r, r]);
    c.fillStyle = box; c.fill(body);
    c.save(); c.clip(body);
    c.fillStyle = "rgba(255,255,255,.32)";
    if (pat === "dots") {
      const st = w * 0.2;
      for (let yy = y + h * 0.3, row = 0; yy < y + h; yy += st, row++) for (let xx = x + (row % 2) * st / 2; xx < x + w + st; xx += st) { c.beginPath(); c.arc(xx, yy, w * 0.04, 0, TAU); c.fill(); }
    } else if (pat === "stripes") {
      c.lineWidth = w * 0.07; c.strokeStyle = "rgba(255,255,255,.3)";
      for (let k = -h; k < w + h; k += w * 0.2) { c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + h, y); c.stroke(); }
    } else {
      c.fillStyle = "rgba(228,87,75,.35)";
      for (let k = 0; k < 7; k++) { const sx = x + ((k * 37) % 100) / 100 * w, sy = y + h * 0.35 + ((k * 53) % 100) / 100 * h * 0.6; c.font = `${w * 0.16}px serif`; c.fillText("★", sx, sy); }
    }
    c.fillStyle = "rgba(0,0,0,.1)"; c.fillRect(x + w * 0.7, y, w * 0.3, h); // shade side
    c.restore();
    c.strokeStyle = line; c.lineWidth = 1.6 * U; c.stroke(body);
    const lid = new Path2D(); lid.roundRect(x - w * 0.05, y + h * 0.08, w * 1.1, h * 0.2, r * 0.8);
    c.fillStyle = box; c.fill(lid);
    c.fillStyle = "rgba(255,255,255,.22)"; c.fillRect(x - w * 0.03, y + h * 0.1, w * 1.06, h * 0.05);
    c.strokeStyle = line; c.stroke(lid);
    c.fillStyle = rib; c.strokeStyle = line;
    const rb = new Path2D(); rb.rect(x + w * 0.42, y + h * 0.08, w * 0.16, h * 0.92);
    c.fill(rb); c.stroke(rb);
    lidSnow(c, i, x - w * 0.05, y + h * 0.08, w * 1.1, Math.min(w, h) * 0.2);
    bowLoops(c, x + w / 2, y + h * 0.08, Math.min(w, h) * 0.42, rib, line);
    c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 2 * U; c.lineCap = "round";
    c.beginPath(); c.moveTo(x + w * 0.1, y + h * 0.4); c.lineTo(x + w * 0.1, y + h * 0.55); c.stroke();
  }
  function giftLights(c, x, y, w, h, rgb, now, i) {
    const t = now / 1000;
    c.save();
    c.globalCompositeOperation = "lighter";
    c.fillStyle = `rgba(${rgb},.07)`; c.fillRect(x, y + h * 0.22, w, h * 0.78);
    c.shadowColor = `rgba(${rgb},.95)`; c.shadowBlur = 8 * U;
    c.strokeStyle = `rgba(${rgb},.9)`; c.lineWidth = 1.6 * U; c.lineJoin = "round";
    c.strokeRect(x, y + h * 0.22, w, h * 0.78);
    c.strokeRect(x - w * 0.05, y + h * 0.08, w * 1.1, h * 0.14);
    c.strokeStyle = "rgba(255,236,190,.9)";
    c.beginPath(); c.moveTo(x + w / 2, y + h * 0.08); c.lineTo(x + w / 2, y + h); c.stroke();
    c.restore();
    lidSnow(c, i, x - w * 0.05, y + h * 0.08, w * 1.1, Math.min(w, h) * 0.16);
    c.save();
    c.globalCompositeOperation = "lighter";
    c.shadowColor = `rgba(${rgb},.95)`; c.shadowBlur = 8 * U;
    c.lineWidth = 1.6 * U; c.strokeStyle = "rgba(255,236,190,.9)";
    c.beginPath(); // bow
    c.ellipse(x + w / 2 - w * 0.12, y + h * 0.02, w * 0.12, h * 0.07, -0.5, 0, TAU);
    c.ellipse(x + w / 2 + w * 0.12, y + h * 0.02, w * 0.12, h * 0.07, 0.5, 0, TAU);
    c.stroke();
    c.restore();
    // tiny bulbs along the edges, twinkling
    const per = 2 * (w + h * 0.78), n = Math.max(8, Math.round(per / (7 * U)));
    c.save(); c.globalCompositeOperation = "lighter";
    for (let k = 0; k < n; k++) {
      let d = (k / n) * per, px, py;
      if (d < w) { px = x + d; py = y + h * 0.22; } else if ((d -= w) < h * 0.78) { px = x + w; py = y + h * 0.22 + d; }
      else if ((d -= h * 0.78) < w) { px = x + w - d; py = y + h; } else { d -= w; px = x; py = y + h - d; }
      c.globalAlpha = 0.45 + 0.45 * Math.sin(t * 2.2 + k * 1.7 + i);
      c.drawImage(sprite(rgb), px - 5 * U, py - 5 * U, 10 * U, 10 * U);
    }
    c.restore();
  }
  function giftPaper(c, x, y, w, h, [box, rib], i) {
    const shadowed = (fn) => { c.save(); c.shadowColor = "rgba(0,0,0,.4)"; c.shadowBlur = 7 * U; c.shadowOffsetY = 3 * U; fn(); c.restore(); };
    shadowed(() => { c.fillStyle = box; c.fillRect(x, y + h * 0.24, w, h * 0.76); });
    c.fillStyle = "rgba(255,255,255,.1)"; c.fillRect(x, y + h * 0.24, w * 0.5, h * 0.76); // folded paper: two tones
    const rnd = seeded(60 + i); // printed specks like gift wrap
    c.fillStyle = "rgba(255,255,255,.28)";
    for (let k = 0; k < 9; k++) { c.beginPath(); c.arc(x + w * (0.08 + rnd() * 0.84), y + h * (0.32 + rnd() * 0.62), w * 0.025, 0, TAU); c.fill(); }
    shadowed(() => { c.fillStyle = box; c.fillRect(x - w * 0.05, y + h * 0.08, w * 1.1, h * 0.2); });
    c.fillStyle = "rgba(255,255,255,.16)"; c.fillRect(x - w * 0.05, y + h * 0.08, w * 0.55, h * 0.2);
    shadowed(() => { c.fillStyle = rib; c.fillRect(x + w * 0.43, y + h * 0.08, w * 0.14, h * 0.92); });
    lidSnow(c, i, x - w * 0.05, y + h * 0.08, w * 1.1, Math.min(w, h) * 0.2);
    // origami bow: two folded triangles
    const bx = x + w / 2, by = y + h * 0.08, bs = Math.min(w, h) * 0.42;
    for (const side of [-1, 1]) {
      shadowed(() => {
        c.fillStyle = rib;
        c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + side * bs, by - bs * 0.6); c.lineTo(bx + side * bs * 0.85, by + bs * 0.25); c.closePath(); c.fill();
      });
      c.fillStyle = "rgba(0,0,0,.14)";
      c.beginPath(); c.moveTo(bx, by); c.lineTo(bx + side * bs * 0.92, by - bs * 0.15); c.lineTo(bx + side * bs * 0.85, by + bs * 0.25); c.closePath(); c.fill();
    }
    c.fillStyle = rib; c.fillRect(bx - bs * 0.15, by - bs * 0.18, bs * 0.3, bs * 0.32);
  }
  // A cartoon box: a lid wider than the body, rounded corners and a big
  // puffy bow, still shaded in a few flat facets to match the tree.
  function giftLowpoly(c, x, y, w, h, [base, ribc], i) {
    const rgb = (v, k) => `rgb(${v.map((n) => Math.min(255, Math.round(n * k))).join(",")})`;
    const ox = w * 0.24, oy = w * 0.16, rr = Math.min(w, h) * 0.07;
    // a polygon with its corners rounded off
    const poly = (pts, fill, r = rr) => {
      const n = pts.length, mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      c.fillStyle = fill; c.beginPath(); c.moveTo(...mid(pts[n - 1], pts[0]));
      for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; c.arcTo(p[0], p[1], ...mid(p, q), r); }
      c.closePath(); c.fill();
    };
    // a box whose front is [X0..X1] x [Y0..Y1], drawn as one rounded shape with three faces
    const box = (X0, X1, Y0, Y1, col) => {
      poly([[X0, Y1], [X0, Y0], [X0 + ox, Y0 - oy], [X1 + ox, Y0 - oy], [X1 + ox, Y1 - oy], [X1, Y1]], rgb(col, 0.86), rr * 1.4);
      poly([[X0, Y0], [X1, Y0], [X1, Y1], [X0, Y1]], rgb(col, 0.97));
      poly([[X0, Y0], [X0 + ox, Y0 - oy], [X1 + ox, Y0 - oy], [X1, Y0]], rgb(col, 1.08));
    };
    // ribbon pieces on a box: down the front, down the side, and across the top both ways
    const rw = w * 0.16, mx = x + w / 2, q = 0.16;
    const ribbon = (X0, X1, Y0, Y1, top) => {
      poly([[mx - rw / 2, Y0], [mx + rw / 2, Y0], [mx + rw / 2, Y1], [mx - rw / 2, Y1]], rgb(ribc, 0.97), rr * 0.4);
      const d1 = 0.5 - q, d2 = 0.5 + q;
      poly([[X1 + ox * d1, Y0 - oy * d1], [X1 + ox * d2, Y0 - oy * d2], [X1 + ox * d2, Y1 - oy * d2], [X1 + ox * d1, Y1 - oy * d1]], rgb(ribc, 0.84), rr * 0.4);
      if (!top) return;
      poly([[mx - rw / 2, Y0], [mx + rw / 2, Y0], [mx + rw / 2 + ox, Y0 - oy], [mx - rw / 2 + ox, Y0 - oy]], rgb(ribc, 1.06), rr * 0.4);
      poly([[X0 + ox * d1, Y0 - oy * d1], [X1 + ox * d1, Y0 - oy * d1], [X1 + ox * d2, Y0 - oy * d2], [X0 + ox * d2, Y0 - oy * d2]], rgb(ribc, 1.06), rr * 0.4);
    };
    const lh = h * 0.26, lo = w * 0.06, top = y + oy, lidY = top - lh * 0.15;
    box(x, x + w, lidY + lh, y + h, base);                  // body
    ribbon(x, x + w, lidY + lh, y + h, false);
    box(x - lo, x + w + lo, lidY, lidY + lh, base);         // lid, a little wider
    ribbon(x - lo, x + w + lo, lidY, lidY + lh, true);
    poly([[x - lo, lidY + lh - lh * 0.12], [x + w + lo, lidY + lh - lh * 0.12], [x + w + lo, lidY + lh], [x - lo, lidY + lh]], "rgba(0,0,0,.12)", rr * 0.3); // lid's soft lower edge

    // snow on the top face: along its middle, filling down to the front edge
    lidSnow(c, i, x - lo + ox * 0.18, lidY - oy * 0.55, w + lo * 2 + ox * 0.64, Math.min(w, h) * 0.18, oy * 0.5);
    // the bow: two round loops, two short tails and a knot
    const bx = mx + ox / 2, by = lidY - oy / 2, bs = Math.min(w, h) * 0.44;
    for (const sd of [-1, 1]) {
      const p = (u, v) => [bx + sd * u * bs, by + v * bs];
      poly([p(0.05, 0.12), p(0.4, 0.2), p(0.55, 0.62), p(0.28, 0.55)], rgb(ribc, 0.86), bs * 0.1);                            // tail
      poly([p(0, 0), p(0.22, -0.62), p(0.7, -0.78), p(1, -0.42), p(0.9, 0.04), p(0.42, 0.16)], rgb(ribc, sd < 0 ? 1.04 : 0.95), bs * 0.22); // loop
      poly([p(0.2, -0.15), p(0.5, -0.45), p(0.72, -0.4), p(0.5, -0.1)], rgb(ribc, sd < 0 ? 0.88 : 0.82), bs * 0.12);          // loop's inner hollow
    }
    poly([[bx - bs * 0.2, by - bs * 0.16], [bx + bs * 0.2, by - bs * 0.16], [bx + bs * 0.18, by + bs * 0.18], [bx - bs * 0.18, by + bs * 0.18]], rgb(ribc, 1.0), bs * 0.1); // knot
  }


  /* --- A. Storybook: soft layered tiers with scalloped edges ----------- */
  const SB_TIERS = [[0, 0.33], [0.2, 0.56], [0.4, 0.79], [0.6, 1]];
  const SB_COLS = [["#5bbb86", "#33865e"], ["#4eac79", "#2c7953"], ["#43a06f", "#266d4a"], ["#3a9365", "#205f41"]];
  const SB_SPREAD = [1.08, 1.13, 1.18, 1.24]; // lower tiers flare wider for a chubbier outline
  const SB_MARKS = (() => {
    const rnd = seeded(21);
    return SB_TIERS.map((_, i) => Array.from({ length: 30 + i * 14 }, () => ({ f: 0.2 + rnd() * 0.72, th: rnd() * TAU, dark: rnd() < 0.4, tw: (rnd() - 0.5) * 0.6 })));
  })();
  const SB_RIBBON = { turns: 2.1, off: 1.9 }; // winds the opposite way to the lights
  function storybookRibbon(c, G, yT, yB, rT, rB, ht, hb) {
    const hw = G.treeH * 0.017, N = 70, runs = [];
    let run = null;
    for (let k = 0; k <= N; k++) {
      const f = k / N, h = lerp(ht, hb, f);
      const phi = -h * SB_RIBBON.turns * TAU + SB_RIBBON.off + rot, z = Math.cos(phi);
      if (z < 0.02) { run = null; continue; }
      const r = lerp(rT, rB, f) * 0.98;
      const pt = { x: G.cx + r * Math.sin(phi), y: yT + (yB - yT) * f + r * z * TILT, w: hw * (0.55 + 0.45 * z) };
      if (!run) runs.push(run = []);
      run.push(pt);
    }
    const sheen = c.createLinearGradient(G.cx - rB, 0, G.cx + rB, 0);
    sheen.addColorStop(0, "#ffe08a"); sheen.addColorStop(0.42, "#f6c552"); sheen.addColorStop(1, "#b5822a");
    for (const pts of runs) {
      if (pts.length < 2) continue;
      const band = new Path2D();
      pts.forEach((p, k) => (k ? band.lineTo(p.x, p.y - p.w) : band.moveTo(p.x, p.y - p.w)));
      for (let k = pts.length - 1; k >= 0; k--) band.lineTo(pts[k].x, pts[k].y + pts[k].w);
      band.closePath();
      c.fillStyle = "rgba(4,30,18,.3)"; // its shadow on the needles
      c.save(); c.translate(0, hw * 0.55); c.fill(band); c.restore();
      c.fillStyle = sheen; c.fill(band);
      c.strokeStyle = "rgba(110,60,10,.75)"; c.lineWidth = 1.5 * U; c.lineJoin = "round"; c.stroke(band);
      c.strokeStyle = "rgba(255,248,214,.55)"; c.lineWidth = 1.1 * U; // centre crease
      c.beginPath(); pts.forEach((p, k) => (k ? c.lineTo(p.x, p.y - p.w * 0.3) : c.moveTo(p.x, p.y - p.w * 0.3))); c.stroke();
    }
  }
  function bodyStorybook(c, G) {
    for (let i = SB_TIERS.length - 1; i >= 0; i--) {
      const [ht, hb] = SB_TIERS[i];
      const yT = G.apexY + ht * G.treeH, yB = G.apexY + hb * G.treeH;
      const rT = i === 0 ? 0 : G.R * ht * 0.5, rB = G.R * hb * SB_SPREAD[i];
      const amp = (yB - yT) * 0.12, M = 8 + i * 3;
      const path = new Path2D();
      path.moveTo(G.cx - rT, yT);
      if (rT) path.quadraticCurveTo(G.cx, yT - amp * 0.6, G.cx + rT, yT);
      path.quadraticCurveTo(G.cx + rB * 0.86, yB - (yB - yT) * 0.3, G.cx + rB, yB);
      const S = 96;
      for (let s = 1; s <= S; s++) {
        const phi = Math.PI / 2 - (Math.PI * s) / S;
        const bump = amp * Math.abs(Math.sin((M * (phi - rot)) / 2));
        path.lineTo(G.cx + rB * Math.sin(phi), yB + rB * Math.cos(phi) * TILT + bump * (0.35 + 0.65 * Math.cos(phi)));
      }
      path.quadraticCurveTo(G.cx - rB * 0.86, yB - (yB - yT) * 0.3, G.cx - rT, yT);
      path.closePath();
      if (i < SB_TIERS.length - 1) { // soft shadow on the tier below
        c.save(); c.translate(0, (yB - yT) * 0.09); c.fillStyle = "rgba(4,22,14,.45)"; c.fill(path); c.restore();
      }
      const fill = c.createLinearGradient(0, yT, 0, yB + amp);
      fill.addColorStop(0, SB_COLS[i][0]); fill.addColorStop(1, SB_COLS[i][1]);
      c.fillStyle = fill; c.fill(path);
      const light = c.createLinearGradient(G.cx - rB, 0, G.cx + rB, 0);
      light.addColorStop(0, "rgba(255,250,210,.2)"); light.addColorStop(0.45, "rgba(255,250,210,0)");
      light.addColorStop(0.6, "rgba(0,24,12,0)"); light.addColorStop(1, "rgba(0,24,12,.34)");
      c.fillStyle = light; c.fill(path);
      c.save(); c.clip(path);
      c.strokeStyle = "rgba(6,34,20,.28)"; c.lineWidth = 9 * U; c.stroke(path); // inner shade along the edges
      // leaf strokes that turn with the tree: light flicks and darker needle marks
      c.lineCap = "round";
      for (const m of SB_MARKS[i]) {
        const phi = m.th + rot, z = Math.cos(phi);
        if (z < 0.05) continue;
        const r = lerp(rT, rB, m.f) * 0.9;
        const x = G.cx + r * Math.sin(phi), y = yT + (yB - yT) * m.f + r * z * TILT;
        const s = G.R * 0.036 * (0.6 + 0.4 * z), tw = m.tw - Math.sin(phi) * 0.5;
        c.save(); c.translate(x, y); c.rotate(tw);
        c.lineWidth = (m.dark ? 2 : 2.3) * U;
        c.strokeStyle = m.dark ? `rgba(14,60,36,${0.5 * z})` : `rgba(200,246,206,${0.62 * z})`;
        c.beginPath(); c.moveTo(-s, -s * 0.4); c.quadraticCurveTo(0, s * 0.55, s, -s * 0.4); c.stroke();
        c.restore();
      }
      storybookRibbon(c, G, yT, yB, rT, rB, ht, hb);
      c.restore();
      c.strokeStyle = "rgba(10,40,26,.88)"; c.lineWidth = 2.4 * U; c.lineJoin = "round"; c.stroke(path);
    }
  }

  /* --- B. Lights: a tree drawn only with points of light ---------------- */
  let particles = null;
  function buildParticles() {
    const rnd = seeded(11);
    particles = [];
    const warm = "255,214,150", gold = "255,190,90", white = "255,240,214", red = "255,110,96", green = "150,230,150";
    // 3 garlands of nG lights plus nS scattered ones. Much past this the
    // garlands blur into solid ribbons and the frame cost starts to show.
    const nG = 255, nS = 495;
    for (let s = 0; s < 3; s++) for (let k = 0; k < nG; k++) {
      const q = (k + 0.5) / nG;
      // g: which garland this light sits on, so a wave can run along it
      particles.push({ h: 0.02 + 0.98 * q, th: q * 6 * TAU + (s * TAU) / 3, s: 0.9 + rnd() * 0.5, col: s === 1 ? gold : warm, ph: rnd() * TAU, sp: 1 + rnd() * 2, g: s });
    }
    for (let k = 0; k < nS; k++) {
      const pick = rnd();
      const p = { h: Math.sqrt(0.004 + rnd() * 0.996), th: rnd() * TAU, s: 0.6 + rnd() * 0.9, col: pick < 0.7 ? white : pick < 0.86 ? gold : pick < 0.95 ? red : green, ph: rnd() * TAU, sp: 1 + rnd() * 3 };
      // About one in sixteen becomes a big "hero" bulb: twice the size, a slow
      // deep breath instead of a flicker, and now and then a short star glint.
      if (rnd() < 0.065) {
        p.hero = true; p.s = 1.7 + rnd() * 0.5; p.sp = 0.5 + rnd() * 0.5;
        p.gp = 7 + rnd() * 7; p.go = rnd() * p.gp; // glint period and offset, in seconds
      }
      particles.push(p);
    }
    for (let k = 0; k < 90; k++) particles.push({ h: 1, o: 1.06, th: (k / 90) * TAU, s: 0.8, col: warm, ph: rnd() * TAU, sp: 1.5 });
  }
  // a four-point star glint (long upright cross, short diagonals), one per colour
  const flares = new Map();
  function flare(rgb) {
    let f = flares.get(rgb);
    if (f) return f;
    const S = 128, m = S / 2;
    f = document.createElement("canvas"); f.width = f.height = S;
    const g = f.getContext("2d");
    const ray = (ang, len, wid) => {
      g.save(); g.translate(m, m); g.rotate(ang);
      const gr = g.createLinearGradient(-len, 0, len, 0);
      gr.addColorStop(0, `rgba(${rgb},0)`); gr.addColorStop(0.5, "rgba(255,255,255,1)"); gr.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = gr;
      g.beginPath(); g.moveTo(-len, 0); g.lineTo(0, -wid); g.lineTo(len, 0); g.lineTo(0, wid); g.closePath(); g.fill();
      g.restore();
    };
    ray(0, m, 2.2); ray(Math.PI / 2, m, 2.2);
    ray(Math.PI / 4, m * 0.45, 1.4); ray(-Math.PI / 4, m * 0.45, 1.4);
    const core = g.createRadialGradient(m, m, 0, m, m, m * 0.22);
    core.addColorStop(0, "rgba(255,255,255,.9)"); core.addColorStop(1, `rgba(${rgb},0)`);
    g.fillStyle = core; g.fillRect(0, 0, S, S);
    flares.set(rgb, f);
    return f;
  }
  const CORE_RGB = "255,240,214";
  function bodyLights(c, G, now) {
    if (!particles) buildParticles();
    const t = now / 1000;
    const inner = c.createRadialGradient(G.cx, G.apexY + G.treeH * 0.62, 0, G.cx, G.apexY + G.treeH * 0.62, G.R * 1.2);
    inner.addColorStop(0, "rgba(255,200,120,.16)"); inner.addColorStop(1, "rgba(255,200,120,0)");
    c.fillStyle = inner; c.fillRect(0, 0, W, H);
    c.globalCompositeOperation = "lighter";
    for (const p of particles) {
      const phi = p.th + rot, z = Math.cos(phi);
      const q = project(p.h, phi, G, p.o || 1);
      const depth = 0.34 + 0.86 * (z + 1) / 2; // the back half dimmer, not lost; the front past 1, so its twinkle stays bright
      const tw = p.hero ? 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * p.sp + p.ph)) : 0.7 + 0.3 * Math.sin(t * p.sp + p.ph);
      // A pulse of light climbs each garland: h runs from the top (0) to the
      // base (1), so adding h to the phase moves the crest upwards over time.
      // The high power keeps each crest short, with dark gaps between them.
      const wave = p.g == null ? 0 : Math.pow(Math.max(0, Math.sin(t * 1.7 + p.h * 15 + p.g * 2.1)), 10);
      const size = p.s * U * (0.75 + 0.5 * (z + 1) / 2) * (1 + 0.45 * wave);
      const a = clamp(depth * tw * (1 + rippleBoost(q.x, q.y, now)), 0, 1);
      c.globalAlpha = a;
      c.drawImage(sprite(p.col), q.x - size * 3.2, q.y - size * 3.2, size * 6.4, size * 6.4);
      if (wave > 0.04) { // a white-hot core on the crest
        c.globalAlpha = clamp(wave * depth, 0, 1);
        c.drawImage(sprite(CORE_RGB), q.x - size * 2, q.y - size * 2, size * 4, size * 4);
      }
      if (p.hero && z > -0.1) {
        const k = (t + p.go) % p.gp, GL = 0.7; // each glint lasts GL seconds
        if (k < GL) {
          const e = Math.sin((Math.PI * k) / GL), r = size * 9 * e;
          c.globalAlpha = clamp(e * depth * a * 1.4, 0, 1);
          c.drawImage(flare(p.col), q.x - r, q.y - r, r * 2, r * 2);
        }
      }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }

  /* --- C. Paper cut: layers of paper with gentle parallax --------------- */
  let paper = null;
  function tieredPath(cx, baseY, th, R) {
    const apexY = baseY - th, tiers = [0.3, 0.53, 0.76, 1];
    const right = [];
    tiers.forEach((hb, k) => {
      right.push({ x: cx + R * hb, y: apexY + hb * th, tip: true });
      if (k < tiers.length - 1) right.push({ x: cx + R * hb * 0.6, y: apexY + hb * th - th * 0.03 });
    });
    const p = new Path2D();
    p.moveTo(cx, apexY);
    for (const q of right) p.lineTo(q.x, q.y);
    const n = 9, yb = baseY;
    for (let k = 0; k < n; k++) {
      const x0 = cx + R - (2 * R * k) / n, x1 = cx + R - (2 * R * (k + 1)) / n;
      p.quadraticCurveTo((x0 + x1) / 2, yb + th * 0.05, x1, yb);
    }
    for (let k = right.length - 2; k >= 0; k--) p.lineTo(2 * cx - right[k].x, right[k].y);
    p.closePath();
    return p;
  }
  function buildPaper() {
    const save = grow; grow = 1; const G = geo(); grow = save;
    const PD = Math.min(1.5, DPR);
    const x0 = G.cx - G.R * 1.3, y0 = G.apexY - H * 0.04, w = G.R * 2.6, h = G.groundY + H * 0.08 - y0;
    const mk = () => { const cv = document.createElement("canvas"); cv.width = Math.ceil(w * PD); cv.height = Math.ceil(h * PD); const g = cv.getContext("2d"); g.scale(PD, PD); g.translate(-x0, -y0); return [cv, g]; };
    const grain = (g, path, light) => {
      const rnd = seeded(31);
      g.save(); g.clip(path);
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${light})` : "rgba(0,0,0,.06)";
        g.fillRect(x0 + rnd() * w, y0 + rnd() * h, 1.4, 1.4);
      }
      g.restore();
    };
    const starPath = (g, x, y, r) => {
      g.beginPath();
      for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.closePath();
    };
    const specs = [
      { wf: 1.1, hf: 1, col: "#1a4535", depth: -1.6 },
      { wf: 0.96, hf: 0.95, col: "#235b43", depth: -0.6 },
      { wf: 0.8, hf: 0.87, col: "#2e7253", depth: 0.5, holes: 10 },
      { wf: 0.62, hf: 0.76, col: "#3c8a64", depth: 1.6, holes: 7 },
    ];
    const layers = specs.map((sp, i) => {
      const [tmp, tg] = mk();
      const path = tieredPath(G.cx, G.baseY - i * H * 0.012, G.treeH * sp.hf, G.R * sp.wf);
      tg.fillStyle = sp.col; tg.fill(path);
      grain(tg, path, 0.05);
      tg.strokeStyle = "rgba(255,255,255,.12)"; tg.lineWidth = 1.2; tg.stroke(path);
      if (sp.holes) { // punched stars and dots
        const rnd = seeded(40 + i);
        tg.globalCompositeOperation = "destination-out";
        let made = 0;
        for (let tries = 0; made < sp.holes && tries < 400; tries++) {
          const x = G.cx + (rnd() - 0.5) * G.R * sp.wf * 1.6, y = G.apexY + G.treeH * (0.2 + rnd() * 0.75);
          if (!tg.isPointInPath(path, (x - x0) * PD, (y - y0) * PD)) continue;
          const r = G.R * (0.025 + rnd() * 0.03);
          if (rnd() > 0.45) starPath(tg, x, y, r); else { tg.beginPath(); tg.arc(x, y, r * 0.5, 0, TAU); }
          tg.fill(); made++;
        }
        tg.globalCompositeOperation = "source-over";
      }
      const [cv, g] = mk();
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 16 * PD; g.shadowOffsetY = 6 * PD;
      g.drawImage(tmp, 0, 0);
      return { cv, depth: sp.depth };
    });
    // snowy paper hills in front of the base
    const [gc, gg] = mk();
    const mound = (x, y, rx, ry, col, seed) => {
      const rnd = seeded(seed), p = new Path2D(), n = 40;
      for (let k = 0; k <= n; k++) { // soft bumpy top, smooth underside
        const a = Math.PI + (k / n) * Math.PI;
        const bump = 1 + 0.08 * Math.sin(k * 0.9 + rnd() * 0.6);
        k ? p.lineTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry * bump) : p.moveTo(x + Math.cos(a) * rx, y + Math.sin(a) * ry * bump);
      }
      p.ellipse(x, y, rx, ry * 0.35, 0, 0, Math.PI);
      gg.save(); gg.shadowColor = "rgba(0,0,0,.35)"; gg.shadowBlur = 12; gg.shadowOffsetY = -2;
      gg.fillStyle = col; gg.fill(p); gg.restore();
      grain(gg, p, 0.4);
    };
    mound(G.cx - G.R * 0.1, G.groundY - G.R * 0.02, G.R * 1.22, G.R * 0.2, "#dfe7ea", 3);
    mound(G.cx + G.R * 0.12, G.groundY + G.R * 0.06, G.R * 1.0, G.R * 0.14, "#f1f5f6", 4);
    paper = { W, H, x0, y0, w, h, layers, ground: gc };
  }
  function withGrow(c, G, fn) {
    c.save(); c.translate(G.cx, G.baseY); c.scale(grow, grow); c.translate(-G.cx, -G.baseY); fn(); c.restore();
  }
  function bodyPaper(c, G) {
    if (!paper || paper.W !== W || paper.H !== H) buildPaper();
    // A plain sin(rot) sways at ~57 s per cycle and lingers near each end, so
    // the tree looked frozen for long stretches. Sway twice as often along a
    // softened triangle wave: near-constant speed, with only a brief rounded turn.
    const ph = rot * 2, sway = Math.asin(0.97 * Math.sin(ph)) / Math.asin(0.97);
    withGrow(c, G, () => {
      for (const L of paper.layers) {
        const dx = sway * W * 0.016 * L.depth, dy = (1 - Math.cos(ph)) * W * 0.003 * L.depth;
        c.drawImage(L.cv, paper.x0 + dx, paper.y0 + dy, paper.w, paper.h);
      }
    });
  }
  function paperGround(c, G) {
    withGrow(c, G, () => c.drawImage(paper.ground, paper.x0, paper.y0, paper.w, paper.h));
  }

  /* --- D. Low-poly: a faceted 3D tree, lit from the upper left ---------- */
  // Five overlapping tiers with saw-tooth hems. Facets lean warm where the light
  // hits and cool in shade, and each tier casts a soft shadow on the one below.
  const LP_TIERS = [[0, 0.27], [0.16, 0.44], [0.33, 0.62], [0.5, 0.81], [0.68, 1]];
  const LP_COLS = [[92, 184, 124], [80, 170, 114], [68, 156, 102], [58, 142, 94], [50, 128, 86]];
  const LP_M = 14; // facets around; even, so the hem alternates tip / notch
  const LP_JIT = (() => { const rnd = seeded(5); return LP_TIERS.map(() => Array.from({ length: LP_M * 3 }, () => [rnd(), rnd(), rnd()])); })();
  const LIGHT_DIR = (() => { const v = [-0.55, 0.55, 0.63], l = Math.hypot(...v); return v.map((x) => x / l); })();
  const VIEW_DIR = (() => { const v = [0, TILT, 1], l = Math.hypot(...v); return v.map((x) => x / l); })();
  const lpRgb = (r, g, b) => `rgb(${clamp(Math.round(r), 0, 255)},${clamp(Math.round(g), 0, 255)},${clamp(Math.round(b), 0, 255)})`;
  // add a projected triangle / polygon to a path, always wound the same way so overlaps don't cancel out
  function lpAddPoly(path, pts) {
    let area = 0;
    for (let k = 0; k < pts.length; k++) { const p = pts[k], q = pts[(k + 1) % pts.length]; area += p.x * q.y - q.x * p.y; }
    const list = area < 0 ? [...pts].reverse() : pts;
    path.moveTo(list[0].x, list[0].y);
    for (let k = 1; k < list.length; k++) path.lineTo(list[k].x, list[k].y);
    path.closePath();
  }
  function lpTier(G, i) {
    const [ht, hb] = LP_TIERS[i], jit = LP_JIT[i], hm = (ht + hb) / 2;
    const rT = i === 0 ? 0 : G.R * ht * 0.42, rM = G.R * hm * 0.84, rB = G.R * hb * 1.08;
    const ring = (h, r, off, row) => Array.from({ length: LP_M }, (_, j) => {
      const J = jit[row * LP_M + j], tip = row === 2 && j % 2 === 0;
      const phi = ((j + off + (J[0] - 0.5) * 0.3) / LP_M) * TAU + rot;
      const rr = r * (row !== 2 ? 0.95 + J[1] * 0.1 : tip ? 1.02 + J[1] * 0.08 : 0.84 + J[1] * 0.06);
      const hh = h + (row !== 2 ? (J[2] - 0.5) * 0.02 : tip ? 0.03 + J[2] * 0.014 : -0.012);
      const X = rr * Math.sin(phi), Z = rr * Math.cos(phi), Y = -hh * G.treeH;
      return { X, Y, Z, x: G.cx + X, y: G.apexY + hh * G.treeH + Z * TILT };
    });
    const A = ring(ht, rT, 0, 0), B = ring(hm, rM, 0.5, 1), C = ring(hb, rB, 0, 2);
    const tris = [];
    for (let j = 0; j < LP_M; j++) {
      const j1 = (j + 1) % LP_M;
      tris.push([A[j], A[j1], B[j]], [B[j], A[j1], B[j1]], [B[j], B[j1], C[j1]], [B[j], C[j1], C[j]]);
    }
    const shaded = [], light = new Array(tris.length).fill(null), path = new Path2D();
    tris.forEach((t3, k) => {
      const [p, q, r] = t3;
      const ux = q.X - p.X, uy = q.Y - p.Y, uz = q.Z - p.Z, vx = r.X - p.X, vy = r.Y - p.Y, vz = r.Z - p.Z;
      let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const cxm = (p.X + q.X + r.X) / 3, czm = (p.Z + q.Z + r.Z) / 3;
      if (nx * cxm + nz * czm + ny * G.R * 0.3 < 0) { nx = -nx; ny = -ny; nz = -nz; }
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (nx * VIEW_DIR[0] + ny * VIEW_DIR[1] + nz * VIEW_DIR[2] <= -0.05) return;
      const d = Math.max(0, nx * LIGHT_DIR[0] + ny * LIGHT_DIR[1] + nz * LIGHT_DIR[2]);
      light[k] = d;
      const s = (0.34 + 0.72 * d) * (0.93 + 0.14 * jit[k % jit.length][2]), [r0, g0, b0] = LP_COLS[i];
      // warm (yellow-green) in the light, cool (blue-green) in the shade
      shaded.push({ t3, z: czm, col: lpRgb(r0 * s + 26 * d - 8, g0 * s + 6 * d, b0 * s + 18 * (1 - d) - 12 * d) });
      lpAddPoly(path, t3);
    });
    shaded.sort((a, b) => a.z - b.z);
    return { shaded, path };
  }
  function bodyLowpoly(c, G) {
    const tiers = LP_TIERS.map((_, i) => lpTier(G, i));
    c.lineJoin = "round"; c.lineWidth = 0.8;
    for (let i = tiers.length - 1; i >= 0; i--) {
      const T = tiers[i];
      for (const s of T.shaded) {
        const [p, q, r] = s.t3;
        c.fillStyle = s.col; c.strokeStyle = s.col;
        c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.lineTo(r.x, r.y); c.closePath(); c.fill(); c.stroke();
      }
      if (i > 0) { // the tier above casts a soft shadow just under its hem
        c.save(); c.clip(T.path);
        c.translate(G.R * 0.025, G.treeH * 0.04);
        c.fillStyle = "rgba(8,30,24,.3)"; c.fill(tiers[i - 1].path);
        c.restore();
      }
    }
  }

  function drawScene(now) {
    const c = tctx;
    c.setTransform(DPR, 0, 0, DPR, 0, 0);
    c.clearRect(0, 0, W, H);
    if (giftFrontUsed) { gctx.setTransform(1, 0, 0, 1, 0, 0); gctx.clearRect(0, 0, giftFront.width, giftFront.height); giftFrontUsed = false; }
    const G = geo();
    c.save();
    const op = intro.dir === "fade" && intro.reveal < 1 ? intro.reveal.toFixed(3) : "1";
    if (treeCanvas.style.opacity !== op) treeCanvas.style.opacity = op;
    const reveal = (cx, x0, w) => { // the intro's wipe, on either canvas
      if (intro.reveal >= 1 || intro.dir === "fade") return;
      const bottom = G.groundY + H * 0.08, top = G.apexY - H * 0.04;
      if (intro.dir === "down") { cx.beginPath(); cx.rect(x0, 0, w, top + intro.reveal * (bottom - top)); cx.clip(); }
      else { cx.beginPath(); cx.rect(x0, bottom - intro.reveal * (bottom - top), w, H); cx.clip(); }
    };
    reveal(c, 0, W);
    drawGroundGlow(c, G);
    if (treeStyle === "lowpoly") drawSkirt(c, G);
    if (treeStyle === "storybook") drawSnowMound(c, G);
    if (treeStyle === "storybook") bodyStorybook(c, G);
    else if (treeStyle === "lowpoly") bodyLowpoly(c, G);
    else if (treeStyle === "paper") bodyPaper(c, G);
    else bodyLights(c, G, now);
    if (treeStyle !== "lights") drawLights(c, G, now);
    if (intro.fx && intro.fx.type === "spiral" && now >= intro.fx.t0) drawSpark(c, G);
    if (treeStyle === "paper") paperGround(c, G);
    drawPresents(c, G, now);
    c.restore();
    sweepTreeSnow();
  }

  /* ------------------------------------------------------------------ */
  /* Snow                                                                */
  /* ------------------------------------------------------------------ */
  // Three depths: far (tiny, slow, behind everything), mid (the main snow, a few
  // of them six-armed crystals; these settle on the ground chosen below) and
  // near (a handful of big, soft out-of-focus flakes drifting in front of the tree).
  const snow = $("snow"), sctx = snow.getContext("2d");
  const snowFront = $("snowFront"), fctx = snowFront.getContext("2d");
  let flakes = [], nearFlakes = [];
  let snowClock = 0;

  // pre-rendered sprites: a soft round flake, a six-armed crystal and a bokeh disc
  function flakeSprite(size, paint) {
    const c = document.createElement("canvas"); c.width = c.height = size;
    paint(c.getContext("2d"), size / 2); return c;
  }
  const SPR_DOT = flakeSprite(32, (c, h) => {
    const g = c.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, "rgba(246,250,252,1)"); g.addColorStop(0.45, "rgba(240,246,250,.85)"); g.addColorStop(1, "rgba(240,246,250,0)");
    c.fillStyle = g; c.fillRect(0, 0, h * 2, h * 2);
  });
  const SPR_CRYSTAL = flakeSprite(64, (c, h) => {
    c.translate(h, h); c.strokeStyle = "rgba(246,250,252,.95)"; c.lineCap = "round";
    c.shadowColor = "rgba(220,236,245,.9)"; c.shadowBlur = 3;
    for (let i = 0; i < 6; i++) {
      c.save(); c.rotate((i * TAU) / 6);
      c.lineWidth = 2.6; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -h * 0.82); c.stroke();
      c.lineWidth = 2;
      for (const [y, l] of [[0.38, 0.22], [0.6, 0.16]]) {
        c.beginPath(); c.moveTo(0, -h * y); c.lineTo(-h * l, -h * (y + l)); c.moveTo(0, -h * y); c.lineTo(h * l, -h * (y + l)); c.stroke();
      }
      c.restore();
    }
    c.fillStyle = "rgba(250,252,253,1)"; c.beginPath(); c.arc(0, 0, h * 0.09, 0, TAU); c.fill();
  });
  const SPR_BOKEH = flakeSprite(96, (c, h) => {
    const g = c.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, "rgba(240,246,250,.55)"); g.addColorStop(0.6, "rgba(240,246,250,.32)");
    g.addColorStop(0.85, "rgba(240,246,250,.12)"); g.addColorStop(1, "rgba(240,246,250,0)");
    c.fillStyle = g; c.fillRect(0, 0, h * 2, h * 2);
  });

  function newFlake(layer, anywhere) {
    const y = anywhere ? Math.random() * innerHeight : -20 - Math.random() * 40;
    const x = Math.random() * innerWidth, ph = Math.random() * TAU;
    if (layer === "far") return { layer, x, y, ph, r: 0.5 + Math.random() * 0.7, vy: 7 + Math.random() * 8, sway: 3, a: 0.18 + Math.random() * 0.22 };
    if (layer === "near") return { layer, x, y, ph, r: 9 + Math.random() * 13, vy: 46 + Math.random() * 34, sway: 26, a: 0.24 + Math.random() * 0.22 };
    const crystal = Math.random() < 0.09;
    return {
      layer, x, y, ph, crystal,
      r: crystal ? 3.2 + Math.random() * 2.6 : 1 + Math.random() * 1.9,
      vy: 18 + Math.random() * 22, sway: 10, a: crystal ? 0.35 + Math.random() * 0.35 : 0.45 + Math.random() * 0.45,
      rot: Math.random() * TAU, spin: (Math.random() - 0.5) * 0.9,
    };
  }

  function buildSnow() {
    const dpr = canvasDpr();
    for (const cv of [snow, snowFront]) { cv.width = innerWidth * dpr; cv.height = innerHeight * dpr; }
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0); fctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const area = innerWidth * innerHeight;
    const nFar = Math.min(110, Math.round(area / 12000));
    const nMid = Math.min(120, Math.round(area / 11000));
    const nNear = innerWidth < 640 ? 3 : Math.min(9, Math.round(area / 150000));
    flakes = [
      ...Array.from({ length: nFar }, () => newFlake("far", true)),
      ...Array.from({ length: nMid }, () => newFlake("mid", true)),
    ];
    nearFlakes = Array.from({ length: nNear }, () => newFlake("near", true));
  }

  /* Where the snow settles ------------------------------------------- */
  // Each surface is a height map along a top edge. Page surfaces (in viewport
  // coordinates, drawn on the front snow canvas): a long, faint windowsill the
  // button bar stands on, little caps on the bar and the round buttons, and
  // thin lines under the title and the counter. The present lids are tree
  // surfaces (see "Snow on the tree scene" below).
  // Snow follows rounded ends (thinning where an edge curves away), grows slowly
  // to a few pixels, and is shaken off when a surface goes away.
  const CAP_STEP = 3;
  // One look for every bit of settled snow, on the page or in the tree scene.
  // Both canvases measure in CSS pixels (the stage's units are its own width, see
  // fitStage), so these are plain pixel values and read the same in either place.
  const SNOW_TOP = "rgba(246,250,252,.96)";   // the lit top of the snow
  const SNOW_BOTTOM = "rgba(206,222,232,.9)"; // where it meets the surface
  const SNOW_DEEP = "rgba(170,192,206,.85)";  // the foot of a bank that runs off-screen
  const SNOW_SKIRT = 1.5;                     // how far it wraps over the edge it sits on
  const SILL_GAP = 4;                         // air between the button bar and the sill under it
  const snowFill = (c, topY, footY, deep) => {
    const g = c.createLinearGradient(0, topY, 0, footY);
    g.addColorStop(0, SNOW_TOP); g.addColorStop(1, deep ? SNOW_DEEP : SNOW_BOTTOM);
    return g;
  };
  const snowShadow = (c) => { c.shadowColor = "rgba(0,0,0,.25)"; c.shadowBlur = 3; c.shadowOffsetY = 1; };
  const dockMain = $("dockCollect");
  const surfaces = new Map(); // key -> { h:Float32Array, ...spec }
  let shakes = [];
  const small = () => innerWidth < 640;
  // A phone on its side: wide but short. The tree is sized by the height and
  // the controls move off to the right (style.css, 手机横屏). Kept in step with
  // the media query there.
  const PHONE_LAND = matchMedia("(orientation: landscape) and (max-height: 520px)");
  const phoneLand = () => PHONE_LAND.matches;
  // A phone held upright (the 窄视口 block in style.css): the controls take a
  // fixed, symmetric arrangement there instead of layoutDock's stages.
  const PHONE_PORT = matchMedia("(max-width: 560px)");

  // pill-shaped top edge: how far it has curved down at local x, and how much snow fits there
  const pillEdge = (w, r) => (lx) => {
    const d = Math.min(lx, w - lx);
    if (d <= 0) return { dy: r, room: 0 };
    if (d >= r) return { dy: 0, room: 1 };
    return { dy: r - Math.sqrt(r * r - (r - d) * (r - d)), room: Math.pow(d / r, 1.6) };
  };
  // flat edge that only thins out over `fade` px at each end
  const flatEdge = (w, fade) => (lx) => {
    const d = Math.min(lx, w - lx);
    return { dy: 0, room: d <= 0 ? 0 : Math.min(1, Math.pow(d / fade, 0.8)) };
  };
  function pillSpec(key, el, max) {
    if (!el || el.hidden) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0) return null;
    const rad = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || r.height / 2, r.height / 2);
    return { key, x: r.left, y: r.top, w: r.width, max, edge: pillEdge(r.width, rad) };
  }
  // the box the glyphs of `el` actually cover (all of its line boxes), not the element's box
  function textBox(el) {
    if (!el || !el.offsetParent) return null;
    const rg = document.createRange();
    rg.selectNodeContents(el);
    const lines = [...rg.getClientRects()].filter((r) => r.width > 1);
    if (!lines.length) return null;
    let left = Infinity, right = -Infinity, bottom = -Infinity;
    for (const r of lines) {
      left = Math.min(left, r.left); right = Math.max(right, r.right); bottom = Math.max(bottom, r.bottom);
    }
    return { left, right, bottom, w: right - left };
  }
  function addTextLine(list, key, box, y, max) {
    if (box.w > 8) list.push({ key, x: box.left, y, w: box.w, max, edge: flatEdge(box.w, 14) });
  }

  function groundSpecs() {
    if (document.body.classList.contains("pre-intro")) return [];
    const dockEl = dockMain;
    const dock = pillSpec("dock", dockEl, small() ? 7.5 : 10);
    if (!dock) return [];
    const list = [dock];
    const dr = dockEl.getBoundingClientRect();
    // the sill runs under the bar, well past both ends, SILL_GAP px below the
    // bar's bottom edge so the bar has a little air above the snow
    // On a phone on its side the bar sits in the bottom-right corner, so the
    // sill is centred under the bar, not under the tree.
    const land = phoneLand();
    const w = land ? Math.min(innerWidth * 0.4, dr.width + 120)
                   : Math.min(innerWidth - 24, Math.max(dr.width + 240, innerWidth * (small() ? 0.94 : 0.72)));
    const sx = land ? Math.min(innerWidth - 12 - w, Math.max(12, (dr.left + dr.right - w) / 2)) : (innerWidth - w) / 2;
    list.push({ key: "sill", x: sx, y: dr.bottom + SILL_GAP, w, max: small() ? 10 : 13, edge: flatEdge(w, 60), decor: "sill" });
    for (const [key, id] of [["deco", "decoBtn"], ["music", "musicBtn"], ["dockSide", "dockSide"]]) {
      // the look and music buttons wear reindeer headbands that shake on hover:
      // mid-shake the cap goes away (its snow is shaken off) and
      // starts again from nothing once the head is still
      const band = $(id)?.querySelector(".btn-antlers");
      if (band && band.getAnimations().length) continue;
      const sp = pillSpec(key, $(id), 9); if (sp) list.push(sp);
    }
    // Snow lines under a run of text: measure the glyphs, not the element's box.
    // The header line is as wide as the title and rests below the subtitle, with
    // some air above it, so it reads as an underline for the whole header block.
    const titleBox = textBox(document.querySelector(".title"));
    const subBox = textBox($("subtitle"));
    if (titleBox && subBox) addTextLine(list, "subtitle", titleBox, subBox.bottom + 7, 5.5);
    // the subtitle is hidden on a phone on its side: the line goes under the title
    else if (titleBox) addTextLine(list, "subtitle", titleBox, titleBox.bottom + 7, 5.5);
    // on a touch screen "See all" sits under the label: the line goes under both
    const labelBox = textBox($("countLabel")), hintBox = textBox($("countHint"));
    const countBox = labelBox && hintBox
      ? { left: Math.min(labelBox.left, hintBox.left), right: Math.max(labelBox.right, hintBox.right),
          bottom: Math.max(labelBox.bottom, hintBox.bottom), w: Math.max(labelBox.right, hintBox.right) - Math.min(labelBox.left, hintBox.left) }
      : labelBox || hintBox;
    if (countBox) addTextLine(list, "count", countBox, countBox.bottom + 6, 5);
    return list;
  }

  function syncGrounds() {
    const specs = groundSpecs(), seen = new Set();
    for (const sp of specs) {
      seen.add(sp.key);
      const cols = Math.max(2, Math.round(sp.w / CAP_STEP) + 1);
      let s = surfaces.get(sp.key);
      if (!s) {
        s = { h: new Float32Array(cols) };
        surfaces.set(sp.key, s);
      } else if (s.h.length !== cols) {
        // same surface, new width (a resize, or the drawn counter changing): resample
        const old = s.h; s.h = new Float32Array(cols);
        for (let i = 0; i < cols; i++) s.h[i] = old[Math.round((i / (cols - 1)) * (old.length - 1))];
      }
      Object.assign(s, sp);
    }
    for (const [key, s] of surfaces) if (!seen.has(key)) { shakeOff(s); surfaces.delete(key); }
  }
  // a landing flake adds a small soft bump that eases off as the surface fills up
  function settle(s, lx, r) {
    const c = Math.round(lx / CAP_STEP);
    for (let k = -4; k <= 4; k++) {
      const i = c + k; if (i < 0 || i >= s.h.length) continue;
      const room = s.edge(i * CAP_STEP).room * s.max;
      s.h[i] += r * 0.95 * (s.gain || 1) * Math.exp(-(k * k) / 5) * Math.max(0, 1 - s.h[i] / Math.max(0.01, room));
      s.h[i] = Math.min(s.h[i], room);
    }
  }
  // the surface a falling flake at (x, y) has just reached, if any
  function landing(x, y, r) {
    for (const s of surfaces.values()) {
      const lx = x - s.x;
      if (lx < 2 || lx > s.w - 2) continue;
      const top = s.y + s.edge(lx).dy - s.h[Math.round(lx / CAP_STEP)];
      if (y > top - r * 0.3 && y < top + 8) return { s, lx };
    }
    return null;
  }

  function shakeOff(s) {
    if (!s.edge) return;
    for (let i = 0; i < s.h.length; i += s.w > 600 ? 4 : 2) {
      const h = s.h[i]; if (h < 0.5) continue;
      const lx = i * CAP_STEP;
      for (let k = 0; k < (h > 3 ? 2 : 1); k++) shakes.push({
        x: s.x + lx + (Math.random() - 0.5) * 3, y: s.y + s.edge(lx).dy - h * Math.random(),
        vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 40,
        r: 0.8 + Math.random() * 1.4, a: 0.95,
      });
    }
  }

  // Click the snow on a ledge to knock some of it off. The snow canvas ignores the
  // pointer, so we hit-test the height maps by hand: a hit is anywhere from a little
  // above the snow's top down to the surface itself.
  function snowAt(x, y) {
    for (const s of surfaces.values()) {
      if (!s.edge) continue;
      const lx = x - s.x;
      if (lx < -6 || lx > s.w + 6) continue;
      const i = clamp(Math.round(lx / CAP_STEP), 0, s.h.length - 1);
      if (s.h[i] < 0.6) continue;
      const base = s.y + s.edge(clamp(lx, 0, s.w)).dy;
      if (y > base - s.h[i] - 12 && y < base + 5) return { s, lx };
    }
    return lidSnowAt(x, y);
  }
  // the same test for the present lids, in the tree canvas's coordinates; the
  // front-most lid wins where two overlap (lids are drawn back to front)
  // the same test for the present lids, in the tree canvas's coordinates (the
  // front-most wins where two overlap, as lids are drawn back to front)
  function lidSnowAt(x, y) {
    const k = treeScale();
    if (!k) return null;
    const cx = (x - treeRect.left) * k, cy = (y - treeRect.top) * k;
    const live = (s) => s.seen === treeSnowFrame - 1; // drawn in the latest frame
    const test = (s, below) => {
      const lx = cx - s.x;
      if (lx < -4 * k || lx > s.w + 4 * k) return null;
      const i = clamp(Math.round(lx / CAP_STEP), 0, s.h.length - 1);
      if (s.h[i] < 0.6) return null;
      const base = s.y + s.edge(clamp(lx, 0, s.w)).dy;
      return cy > base - s.h[i] - 10 * k && cy < base + below ? { s, lx: clamp(lx, 0, s.w), top: base - s.h[i] } : null;
    };
    let hit = null;
    for (const s of treeSnow.values()) if (live(s) && !s.noKnock) hit = test(s, s.depth + 4 * k) || hit;
    return hit;
  }
  function knockSnow(s, lx) {
    // tree snow lives in tree-canvas units: k converts page px to them, and its
    // bits of snow fly in page coordinates like the rest
    const k = s.tree ? treeScale() : 1;
    if (!k) return;
    const at = (px, py) => (s.tree ? treeToView(px, py) : { x: px, y: py });
    let R = (small() ? 34 : 46) * k;
    if (s.lid) R = Math.min(R, s.w * 0.45); // a lid is small: knock off a good part of it, not all at once
    const c = lx / CAP_STEP, span = Math.ceil(R / CAP_STEP);
    for (let i = Math.max(0, Math.floor(c - span)); i <= Math.min(s.h.length - 1, Math.ceil(c + span)); i++) {
      const d = (i - c) * CAP_STEP;
      // most of it near the click, less toward the edges, with a ragged break
      const f = Math.exp(-(d * d) / (2 * (R * 0.45) ** 2)) * (0.55 + Math.random() * 0.3);
      const lost = s.h[i] * Math.min(0.92, f);
      if (lost < 0.05) continue;
      s.h[i] -= lost;
      const p = at(s.x + i * CAP_STEP, s.y + s.edge(Math.min(s.w, i * CAP_STEP)).dy - s.h[i]);
      const L = lost / k; // in page px
      const n = L > 4 ? 3 : L > 1.5 ? 2 : Math.random() < L ? 1 : 0;
      for (let m = 0; m < n; m++) shakes.push({
        x: p.x + (Math.random() - 0.5) * 3, y: p.y - L * Math.random(),
        vx: Math.sign(d || Math.random() - 0.5) * (8 + Math.random() * 34) + (Math.random() - 0.5) * 16,
        vy: -18 - Math.random() * 46,
        r: 0.7 + Math.random() * (L > 3 ? 2 : 1.3), a: 1,
      });
    }
  }
  document.addEventListener("pointerdown", (ev) => {
    if (ev.button > 0) return;
    const hit = snowAt(ev.clientX, ev.clientY);
    if (hit && hit.s.tree && ev.target.closest(".orn, button, a, dialog")) return; // an ornament or button in front wins
    if (hit) knockSnow(hit.s, hit.lx);
  }, { capture: true, passive: true });
  // a hand cursor over snow that can be knocked off (on bare page or the tree, not over controls or ornaments)
  let overSnow = false;
  document.addEventListener("pointermove", (ev) => {
    if (ev.pointerType !== "mouse") return;
    const on = !!snowAt(ev.clientX, ev.clientY) && !ev.target.closest("button, a, input, textarea, select, dialog, [role=button], .orn");
    if (on !== overSnow) { overSnow = on; document.documentElement.classList.toggle("over-snow", on); }
  }, { passive: true });

  // Presents: a click (a press and release without dragging the tree) makes one
  // hop; the mouse passing onto one gives it a nudge and a hand cursor.
  const notOnGift = (t) => t.closest(".orn, button, a, input, textarea, select, dialog, [role=button], .show-veil");
  let giftPress = null, overGift = -1;
  document.addEventListener("pointerdown", (ev) => {
    giftPress = null;
    if (ev.button > 0 || notOnGift(ev.target)) return;
    const i = giftAt(ev.clientX, ev.clientY);
    if (i >= 0) giftPress = { i, x: ev.clientX, y: ev.clientY };
  }, { capture: true, passive: true });
  document.addEventListener("pointerup", (ev) => {
    const p = giftPress; giftPress = null;
    if (!p || Math.hypot(ev.clientX - p.x, ev.clientY - p.y) > 6) return;
    popGift(p.i);
  }, { capture: true, passive: true });
  document.addEventListener("pointermove", (ev) => {
    if (ev.pointerType !== "mouse" || ev.buttons) return;
    const i = notOnGift(ev.target) ? -1 : giftAt(ev.clientX, ev.clientY);
    if (i === overGift) return;
    overGift = i;
    document.documentElement.classList.toggle("over-gift", i >= 0);
    if (i >= 0 && !giftFx[i]) startGiftFx(i, "nudge");
  }, { passive: true });

  /* Snow on the tree scene ------------------------------------------- */
  // The present lids collect snow too (the ground under the tree doesn't). These
  // height maps live in the tree canvas's own coordinates and are drawn as part
  // of the scene, each lid's just before its bow, so whatever stands in front
  // still covers them. A click knocks snow off a lid (see knockSnow); unlike the
  // page's surfaces, a full lid just stays full (no maybeShed), it never slides.
  const treeSnow = new Map(); // key -> { h, x, y, w, max, edge, depth, seen }
  let treeSnowFrame = 0, treeRect = null;
  // register (or refresh) a tree surface for this frame and return it
  function treeSurface(key, x, y, w, max, edge, depth = 0) {
    const cols = Math.max(2, Math.round(w / CAP_STEP) + 1);
    let s = treeSnow.get(key);
    if (!s) treeSnow.set(key, s = { h: new Float32Array(cols) });
    else if (s.h.length !== cols) { // the tree grew, or the stage was resized
      const old = s.h; s.h = new Float32Array(cols);
      for (let i = 0; i < cols; i++) s.h[i] = old[Math.round((i / (cols - 1)) * (old.length - 1))];
    }
    Object.assign(s, { x, y, w, max, edge, depth, seen: treeSnowFrame, tree: true });
    return s;
  }
  // tree-canvas point <-> viewport point
  function treeScale() { return treeRect && treeRect.width > 0 ? W / treeRect.width : 0; }
  function treeToView(x, y) { const k = treeScale(); return { x: treeRect.left + x / k, y: treeRect.top + y / k }; }
  function treeLanding(x, y, r) {
    const k = treeScale();
    if (!k || !introDone || document.body.classList.contains("pre-intro")) return null;
    const cx = (x - treeRect.left) * k, cy = (y - treeRect.top) * k, cr = r * k;
    for (const s of treeSnow.values()) {
      const lx = cx - s.x;
      if (lx < 2 || lx > s.w - 2) continue;
      const top = s.y + s.edge(lx).dy - s.h[Math.round(lx / CAP_STEP)];
      if (cy > top - cr * 0.3 && cy < top + 8 * k) return { s, lx, r: cr };
    }
    return null;
  }
  // Sliding snow. Once the snow near one end of a surface is about full, a slab
  // of it breaks away there (the break a ragged step, most of the snow nearest
  // the end) and slides off that end: it creeps for a moment, picks up speed,
  // hangs over the edge a little and drops in clumps. Small surfaces (a lid, a
  // round button) let go along their whole width, long ones only near the end.
  // Lengths are in the surface's own units (page px, or tree-canvas units for a
  // lid, where k converts page px to them).
  const surfK = (s) => (s.tree ? treeScale() : 1);
  function maybeShed(s) {
    if (s.slide || !s.edge) return;
    const n = s.h.length, reach = s.lid || s.w < 90 ? s.w : clamp(s.w * 0.4, 40, 130);
    s.shedAt ??= 0.66 + Math.random() * 0.18; // each surface lets go at a slightly different load
    for (const side of Math.random() < 0.5 ? [-1, 1] : [1, -1]) {
      let have = 0, room = 0;
      for (let i = 0; i < n; i++) {
        const lx = Math.min(s.w, i * CAP_STEP);
        if ((side > 0 ? s.w - lx : lx) > reach) continue;
        have += s.h[i]; room += s.edge(lx).room * s.max;
      }
      if (room > 0 && have / room >= s.shedAt) { startSlide(s, side, reach); s.shedAt = undefined; return; }
    }
  }
  function startSlide(s, side, reach) {
    const k = surfK(s); if (!k) return;
    const n = s.h.length, slab = new Float32Array(n);
    let left = 0; // columns of slab still to break off
    for (let i = 0; i < n; i++) {
      const d = side > 0 ? s.w - Math.min(s.w, i * CAP_STEP) : i * CAP_STEP;
      if (d > reach) continue;
      slab[i] = s.h[i] * Math.min(0.92, 0.35 + 0.6 * (1 - d / reach));
      s.h[i] -= slab[i];
      if (slab[i] > 0) left++;
    }
    if (!left) return;
    // over a flat end the slab can hang out a little before it breaks; a round
    // end has already curved away under it
    const over = (s.edge(side > 0 ? s.w : 0).dy > 2 ? 2 : 6) * k;
    s.slide = { side, slab, left, off: 0, v: 0, age: 0, drop: 0, lead: side > 0 ? n - 1 : 0, over };
  }
  function stepSlides(dt) {
    for (const s of surfaces.values()) if (s.slide) stepSlide(s, dt);
    for (const s of treeSnow.values()) if (s.slide) stepSlide(s, dt);
  }
  function stepSlide(s, dt) {
    const sl = s.slide, k = surfK(s), n = sl.slab.length;
    if (!k || n !== s.h.length) { s.slide = null; return; } // resized under it
    sl.age += dt;
    // a moment's creep while it lets go, then it gathers speed
    sl.v = Math.min(170 * k, sl.v + (sl.age < 0.4 ? 5 : 75) * k * dt);
    sl.off += sl.v * dt;
    // the leading columns that have run past the overhang break off
    while (sl.lead >= 0 && sl.lead < n) {
      const lx = sl.lead * CAP_STEP + sl.side * sl.off;
      if (sl.side > 0 ? lx < s.w + sl.over : lx > -sl.over) break;
      if (sl.slab[sl.lead] > 0) sl.left--;
      sl.drop += sl.slab[sl.lead]; sl.slab[sl.lead] = 0;
      if (sl.drop > 5 * k) { dropClump(s, sl, k); sl.drop = 0; }
      sl.lead -= sl.side;
    }
    if (!sl.left) { if (sl.drop > 0.6 * k) dropClump(s, sl, k); s.slide = null; }
  }
  // where a bit of slab sits at local x: on the snow left behind, or past the
  // end, drooping as it hangs out
  function slabBase(s, lx, k) {
    const cl = clamp(lx, 0, s.w), out = Math.abs(lx - cl);
    const under = out ? 0 : s.h[clamp(Math.round(lx / CAP_STEP), 0, s.h.length - 1)];
    return s.y + s.edge(cl).dy - under + (out * out * 0.12) / k;
  }
  // a clump drops off the end, carrying the slab's speed, with a crumb or two beside it
  function dropClump(s, sl, k) {
    const lx = sl.side > 0 ? s.w + sl.over : -sl.over;
    const L = sl.drop / k, r = clamp(Math.sqrt(L * CAP_STEP) * 0.6, 1.1, 3.4);
    const py = slabBase(s, lx, k) - (sl.drop / 3);
    const p = s.tree ? treeToView(s.x + lx, py) : { x: s.x + lx, y: py };
    const vx = (sl.side * sl.v) / k;
    shakes.push({ x: p.x, y: p.y, vx: vx * (0.7 + Math.random() * 0.25), vy: 3 + Math.random() * 8, r, a: 1, fade: 0.38 });
    if (r > 1.7) for (let m = 0; m < 2; m++) shakes.push({
      x: p.x + (Math.random() - 0.5) * r * 2, y: p.y + (Math.random() - 0.5) * r,
      vx: vx * (0.5 + Math.random() * 0.4) + (Math.random() - 0.5) * 12, vy: -3 + Math.random() * 10,
      r: r * (0.35 + Math.random() * 0.2), a: 0.9, fade: 0.6,
    });
  }
  // paint the moving slab on top of the snow it slides over (c in the surface's own units)
  function drawSlab(c, s, alpha = 1) {
    const sl = s.slide, k = surfK(s);
    if (!sl || !k) return;
    const top = [], base = [];
    let minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < sl.slab.length; i++) {
      const t = sl.slab[i]; if (t < 0.05) continue;
      const lx = i * CAP_STEP + sl.side * sl.off, b = slabBase(s, lx, k);
      top.push(s.x + lx, b - t); base.push(s.x + lx, b + Math.min(SNOW_SKIRT, t));
      minY = Math.min(minY, b - t); maxY = Math.max(maxY, b);
    }
    if (top.length < 4) return;
    c.save();
    c.globalAlpha = alpha;
    c.beginPath();
    for (let i = 0; i < top.length; i += 2) c[i ? "lineTo" : "moveTo"](top[i], top[i + 1]);
    for (let i = base.length - 2; i >= 0; i -= 2) c.lineTo(base[i], base[i + 1]);
    c.closePath();
    snowShadow(c);
    c.fillStyle = snowFill(c, minY, maxY + 2);
    c.fill();
    c.restore();
  }
  function shakeOffTree(s) {
    const k = treeScale(); if (!k) return;
    for (let i = 0; i < s.h.length; i += 2) {
      const h = s.h[i]; if (h < 0.5) continue;
      const lx = i * CAP_STEP, p = treeToView(s.x + lx, s.y + s.edge(lx).dy - h * Math.random());
      shakes.push({ x: p.x, y: p.y, vx: (Math.random() - 0.5) * 40, vy: -10 - Math.random() * 40, r: 0.8 + Math.random() * 1.4, a: 0.95 });
    }
  }
  // after drawing a scene: surfaces that weren't drawn this frame (another tree style) shake off
  function sweepTreeSnow() {
    for (const [key, s] of treeSnow) if (s.seen !== treeSnowFrame) { shakeOffTree(s); treeSnow.delete(key); }
    treeSnowFrame++;
  }
  // paint one tree surface: from the snow's top down to the surface (plus `depth`, for a slanted lid)
  function drawTreeSurface(c, s, alpha = 1) {
    const n = s.h.length, pts = [];
    let minY = Infinity, any = false;
    for (let i = 0; i < n; i++) {
      const lx = Math.min(s.w, i * CAP_STEP), y = s.y + s.edge(lx).dy - s.h[i];
      pts.push(s.x + lx, y); if (y < minY) minY = y; if (s.h[i] > 0.3) any = true;
    }
    if (!any) { drawSlab(c, s, alpha); return; }
    c.save();
    c.globalAlpha = alpha;
    c.beginPath();
    for (let i = 0; i < pts.length; i += 2) c[i ? "lineTo" : "moveTo"](pts[i], pts[i + 1]);
    for (let i = n - 1; i >= 0; i--) {
      const lx = Math.min(s.w, i * CAP_STEP);
      // only as deep as there is snow, so a thin dusting stays thin
      c.lineTo(s.x + lx, s.y + s.edge(lx).dy + Math.min(s.depth + SNOW_SKIRT, s.h[i] * 1.5));
    }
    c.closePath();
    snowShadow(c);
    c.fillStyle = snowFill(c, minY, s.y + s.depth + 2);
    c.fill();
    c.restore();
    drawSlab(c, s, alpha);
  }
  // a present's lid: called by each gift painter right before it draws the bow
  function lidSnow(c, i, x, y, w, max, depth = 0) {
    if (i < 0) return; // the nest's little presents come out of a box: no snow on them
    const s = treeSurface(treeStyle + ":lid:" + i, x, y, w, max, flatEdge(w, Math.max(3, w * 0.14)), depth);
    s.lid = true;
    drawTreeSurface(c, s, treeStyle === "lights" ? 0.6 : 1);
  }

  function drawSill(c, s) {
    const g = c.createLinearGradient(s.x, 0, s.x + s.w, 0);
    g.addColorStop(0, "rgba(233,238,240,0)"); g.addColorStop(0.12, "rgba(233,238,240,.2)");
    g.addColorStop(0.88, "rgba(233,238,240,.2)"); g.addColorStop(1, "rgba(233,238,240,0)");
    c.fillStyle = g; c.fillRect(s.x, s.y, s.w, 1.2);
    const sh = c.createLinearGradient(0, s.y, 0, s.y + 10);
    sh.addColorStop(0, "rgba(0,0,0,.22)"); sh.addColorStop(1, "rgba(0,0,0,0)");
    c.globalAlpha = 0.8; c.fillStyle = sh; c.fillRect(s.x + s.w * 0.08, s.y + 1.2, s.w * 0.84, 10); c.globalAlpha = 1;
  }

  function drawGrounds(dt) {
    const c = fctx;
    for (const s of surfaces.values()) {
      if (!s.edge) continue;
      if (s.decor === "sill") drawSill(c, s);
      const n = s.h.length, toBottom = s.fillTo === "bottom";
      let minY = Infinity;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const lx = Math.min(s.w, i * CAP_STEP), y = s.y + s.edge(lx).dy - s.h[i];
        pts.push(s.x + lx, y); if (y < minY) minY = y;
      }
      const g = snowFill(c, minY, toBottom ? innerHeight : s.y + (s.foot || 0) + 2, toBottom);
      c.beginPath();
      for (let i = 0; i < pts.length; i += 2) c[i ? "lineTo" : "moveTo"](pts[i], pts[i + 1]);
      if (toBottom) { c.lineTo(s.x + s.w, innerHeight + 2); c.lineTo(s.x, innerHeight + 2); }
      else for (let i = n - 1; i >= 0; i--) { const lx = Math.min(s.w, i * CAP_STEP); c.lineTo(s.x + lx, s.y + s.edge(lx).dy + SNOW_SKIRT); }
      c.closePath();
      snowShadow(c);
      c.fillStyle = g; c.fill();
      c.shadowColor = "transparent";
      if (toBottom) {
        // a bright rim along the top of the bank
        c.beginPath();
        for (let i = 0; i < pts.length; i += 2) c[i ? "lineTo" : "moveTo"](pts[i], pts[i + 1] + 0.6);
        c.strokeStyle = "rgba(255,255,255,.6)"; c.lineWidth = 1; c.stroke();
      }
      drawSlab(c, s);
    }
    if (shakes.length) {
      shakes = shakes.filter((p) => p.a > 0.02 && p.y < innerHeight + 10);
      for (const p of shakes) {
        p.vy += 260 * dt; p.vx *= 0.98; p.x += p.vx * dt; p.y += p.vy * dt; p.a -= dt * (p.fade || 0.7);
        c.globalAlpha = Math.max(0, p.a);
        const sz = p.r * 2.2;
        c.drawImage(SPR_DOT, p.x - sz, p.y - sz, sz * 2, sz * 2);
      }
      c.globalAlpha = 1;
    }
  }

  function drawSnow(dt, t) {
    sctx.clearRect(0, 0, innerWidth, innerHeight);
    fctx.clearRect(0, 0, innerWidth, innerHeight);
    const H = innerHeight;
    const realDt = dt;
    snowClock += dt; t = snowClock;
    syncGrounds();
    treeRect = treeCanvas.getBoundingClientRect();
    drawSanta(realDt);
    for (let i = 0; i < flakes.length; i++) {
      let f = flakes[i];
      {
        f.y += f.vy * dt;
        f.x += Math.sin(t * 0.6 + f.ph) * f.sway * dt;
        if (f.crystal) f.rot += f.spin * dt;
        const land = f.layer === "mid" ? landing(f.x, f.y, f.r) : null;
        const tland = f.layer === "mid" && !land ? treeLanding(f.x, f.y, f.r) : null;
        if (land) { settle(land.s, land.lx, f.r); maybeShed(land.s); f = flakes[i] = newFlake("mid"); }
        else if (tland) { settle(tland.s, tland.lx, tland.r); f = flakes[i] = newFlake("mid"); }
        else if (f.y > H + 10) f = flakes[i] = newFlake(f.layer);
      }
      sctx.globalAlpha = Math.min(1, f.a);
      if (f.crystal) {
        const s = f.r * 2.4;
        sctx.save(); sctx.translate(f.x, f.y); sctx.rotate(f.rot);
        sctx.drawImage(SPR_CRYSTAL, -s, -s, s * 2, s * 2); sctx.restore();
      } else {
        const s = f.r * 2.2;
        sctx.drawImage(SPR_DOT, f.x - s, f.y - s, s * 2, s * 2);
      }
    }
    sctx.globalAlpha = 1;
    for (let i = 0; i < nearFlakes.length; i++) {
      let f = nearFlakes[i];
      {
        f.y += f.vy * dt;
        f.x += Math.sin(t * 0.45 + f.ph) * f.sway * dt;
        if (f.y > H + f.r * 2) f = nearFlakes[i] = newFlake("near");
      }
      fctx.globalAlpha = f.a;
      fctx.drawImage(SPR_BOKEH, f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
    }
    fctx.globalAlpha = 1;
    drawSantaFront(realDt);
    stepSlides(realDt);
    drawGrounds(realDt);
  }

  /* ------------------------------------------------------------------ */
  /* Santa: now and then a sleigh crosses the sky behind the tree        */
  /* ------------------------------------------------------------------ */
  // The why is in docs/dev decisions/santa.md. Time is cut into slots, and
  // every browser seeds the same generator with the slot number, so everyone
  // watching sees the same visit at the same second without asking the server.
  // A visit is one of two scenes (flyby, moon) plus its own small variations:
  // side, height, speed, two to four reindeer, and whether the lead one has a
  // red nose. It is drawn on the back snow canvas, so it passes behind the tree.
  // Each click on the sleigh drops a present onto the pile under the tree, up
  // to SANTA_DROPS per visit; every landing makes all the boxes hop.
  // "Summon Santa" in the Scene tab of "Make it yours" calls him at once, in a
  // random scene, for this viewer only.
  const SANTA_SCENES = ["flyby", "moon"];
  const SANTA_DROPS = 3;
  const SANTA_SIL = "#05090e";                       // the sleigh against the moon
  let santa = null;          // the visit on screen
  let santaPlan = null;      // this slot's visit: { slot, len, come, at, scene, seed, done }
  const santaTrail = [], santaDrops = [];
  let santaEmit = 0;
  const teamCv = document.createElement("canvas"), teamCtx = teamCv.getContext("2d");

  // Christmas Eve, from six in the evening to the end of Christmas Day (local time)
  function santaEve(d = new Date()) {
    return d.getMonth() === 11 && ((d.getDate() === 24 && d.getHours() >= 18) || d.getDate() === 25);
  }
  function planSanta(ms) {
    const eve = santaEve(), len = (eve ? 3 : 6) * 60000, slot = Math.floor(ms / len);
    if (santaPlan && santaPlan.slot === slot && santaPlan.len === len) return santaPlan;
    const rnd = seeded(hash(`santa:${len}:${slot}`));
    const come = rnd() < 0.7;
    const at = slot * len + (0.2 + 0.6 * rnd()) * len;
    const scene = rnd() < (eve ? 0.5 : 0.75) ? "flyby" : "moon";
    return (santaPlan = { slot, len, come, at, scene, seed: Math.floor(rnd() * 4294967296), done: false });
  }
  // he only comes when nobody is busy with something else; a missed visit is
  // skipped, not put off, or this viewer would no longer see it with the others
  function santaCanVisit() {
    return introDone && !document.body.classList.contains("pre-intro") && !tourActive && !showing
      && !busy && !dialogsOpen() && !document.hidden;
  }
  function santaTick() {
    const ms = Date.now(), p = planSanta(ms);
    if (p.done || !p.come || ms < p.at) return;
    p.done = true;
    if (ms - p.at > 1500 || santa || !santaCanVisit()) return;
    startSanta(p.scene, p.seed, ms - p.at);
  }

  function startSanta(scene, seed, late = 0) {
    const rnd = seeded(seed);
    const s = {
      scene, t: late / 1000, dir: rnd() < 0.5 ? 1 : -1,
      deer: 2 + Math.floor(rnd() * 3), rudolph: rnd() < 0.5, drops: 0, hit: null,
    };
    if (scene === "flyby") {
      s.dur = 6.5 + rnd() * 2;
      s.y0 = 0.13 + rnd() * 0.17;                          // height, as a share of the window
      s.arc = (0.03 + rnd() * 0.07) * (rnd() < 0.75 ? 1 : -1);
      s.size = 0.85 + rnd() * 0.3;
    } else {
      s.dur = 16;
      s.side = rnd() < 0.5 ? 0.16 : 0.84;                  // beside the tree, clear of the title
      s.my = 0.3 + rnd() * 0.06;
      s.size = 0.9 + rnd() * 0.2;
    }
    santa = s;
    santaBells(s);
  }

  // where everything is at this moment, in page pixels
  function santaPose(s) {
    const W0 = innerWidth, H0 = innerHeight;
    if (s.scene === "flyby") {
      const L = clamp(W0 * 0.17, 150, 300) * s.size, q = s.t / s.dur, span = W0 + 2 * L;
      const x = s.dir > 0 ? -L + q * span : W0 + L - q * span;
      const y = H0 * (s.y0 - s.arc * Math.sin(Math.PI * q)) + Math.sin(s.t * 2.4) * H0 * 0.008;
      const slope = (-s.arc * H0 * Math.PI * Math.cos(Math.PI * q)) / span;
      return { L, x, y, ang: Math.atan(slope), show: true, sil: false };
    }
    const R = clamp(Math.min(W0, H0) * 0.12, 60, 150);
    const mx = W0 * s.side, my = H0 * s.my + (1 - ease(s.t, 0, 3)) * R * 0.5;
    const moon = { x: mx, y: my, r: R, a: ease(s.t, 0, 2.5) * (1 - ease(s.t, 12.5, 15.5)) };
    const L = R * 1.7 * s.size, far = Math.max(R * 3.2, L * 1.4);
    const q = (s.t - 3.5) / 9;
    const x = mx - s.dir * far + s.dir * q * far * 2;
    const y = my + R * 0.2 - Math.sin(Math.PI * clamp(q, 0, 1)) * R * 0.4 + Math.sin(s.t * 2) * R * 0.03;
    const slope = (-R * 0.4 * Math.PI * Math.cos(Math.PI * clamp(q, 0, 1))) / (far * 2);
    return { L, x, y, ang: Math.atan(slope), show: q > 0 && q < 1, sil: true, moon };
  }

  /* The team, one shape list drawn four ways ------------------------- */
  // Santa, the sleigh and the reindeer are described once, as a list of shapes
  // in units of u around the sleigh's middle, facing right. Each tree style
  // (and the shadow against the moon) has a painter that draws that list its
  // own way: storybook fills with soft outlines, lights traces the edges with
  // glowing bulbs, paper cut lays flat paper pieces with drop shadows, low-poly
  // breaks every piece into facets lit from the upper left.
  //   ell   { x, y, rx, ry, rot }       path  { start, segs, closed, w }
  // segs are ["L", x, y] or ["Q", cx, cy, x, y]. `col` names a palette colour;
  // `line` gives a storybook outline; `detail` marks small features the lights
  // painter leaves out.
  const ell = (x, y, rx, ry, rot, col, o = {}) => ({ k: "ell", x, y, rx, ry, rot, col, ...o });
  const path = (start, segs, col, o = {}) => ({ k: "path", start, segs, col, ...o });
  const seg = (x0, y0, x1, y1, w, col, o = {}) => path([x0, y0], [["L", x1, y1]], col, { w, ...o });
  function box(cx, cy, hw, rot, col) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const pts = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + (a * c - b * s) * hw, cy + (a * s + b * c) * hw]);
    return path(pts[0], pts.slice(1).map((p) => ["L", ...p]), col, { closed: true });
  }

  function reindeerShapes(out, dx, dy, ph, red) {
    const legs = [[0.24, 0.95 + 0.35 * Math.sin(ph)], [0.3, 0.7 + 0.35 * Math.sin(ph + 0.7)],
      [-0.24, -0.9 + 0.35 * Math.sin(ph + Math.PI)], [-0.3, -0.65 + 0.35 * Math.sin(ph + Math.PI + 0.7)]];
    for (const [lx, a] of legs) out.push(seg(dx + lx, dy + 0.08, dx + lx + Math.sin(a) * 0.36, dy + 0.08 + Math.cos(a) * 0.36, 0.08, "leg"));
    out.push(
      ell(dx - 0.43, dy - 0.1, 0.07, 0.07, 0, "white"),
      ell(dx, dy, 0.42, 0.19, -0.08, "fur", { line: true }),
      ell(dx + 0.02, dy + 0.09, 0.26, 0.07, -0.08, "belly", { detail: true }),
      seg(dx + 0.26, dy - 0.04, dx + 0.5, dy - 0.32, 0.17, "fur"),
      ell(dx + 0.56, dy - 0.38, 0.16, 0.11, 0.25, "fur", { line: true }),
      ell(dx + 0.7, dy - 0.33, 0.1, 0.07, 0.2, "fur"),
      ell(dx + 0.46, dy - 0.48, 0.08, 0.035, -0.6, "fur"),
    );
    for (const [x0, y0, x1, y1] of [[0.52, -0.46, 0.43, -0.74], [0.47, -0.6, 0.58, -0.7], [0.45, -0.67, 0.35, -0.78],
      [0.58, -0.47, 0.63, -0.74], [0.61, -0.62, 0.71, -0.68]]) out.push(seg(dx + x0, dy + y0, dx + x1, dy + y1, 0.045, "antler"));
    out.push(
      seg(dx + 0.3, dy - 0.17, dx + 0.4, dy - 0.08, 0.06, "red"),
      ell(dx + 0.38, dy - 0.06, 0.04, 0.04, 0, "gold"),
      ell(dx + 0.6, dy - 0.41, 0.022, 0.022, 0, "dark", { detail: true }),
      { k: "nose", x: dx + 0.79, y: dy - 0.34, r: red ? 0.055 : 0.04, red },
    );
  }

  // the gallop: legs and the bob go round together at STRIDE radians a second,
  // so the whole team repeats every TAU / STRIDE seconds (see teamFrame)
  const STRIDE = 9;
  function teamShapes(s, t) {
    const n = s.deer, out = [];
    const deer = Array.from({ length: n }, (_, k) => ({
      x: 1.5 + k * 1.15, y: -0.1 - k * 0.06 + Math.sin(t * STRIDE + k * 1.3) * 0.06, ph: t * STRIDE + k * 0.9,
    }));
    // the traces from the sleigh through every harness, and the reins
    out.push(path([0.72, -0.04], deer.map((d) => ["L", d.x + 0.28, d.y + 0.02]), "gold", { w: 0.035 }));
    out.push(path([0.32, -0.45], [["Q", deer[0].x - 0.4, deer[0].y - 0.05, deer[0].x + 0.4, deer[0].y - 0.2]], "gold", { w: 0.035 }));
    for (let k = n - 1; k >= 0; k--) reindeerShapes(out, deer[k].x, deer[k].y, deer[k].ph, s.rudolph && k === n - 1);
    // runner and struts
    out.push(path([-0.95, 0.42], [["L", 0.55, 0.42], ["Q", 0.95, 0.42, 0.92, 0.15], ["Q", 0.9, 0, 0.78, 0.08]], "gold", { w: 0.08 }));
    out.push(seg(-0.5, 0.2, -0.5, 0.42, 0.06, "gold"), seg(0.3, 0.2, 0.3, 0.42, 0.06, "gold"));
    // the sack, with two presents peeking out
    out.push(box(-0.38, -0.86, 0.09, 0.3, "green"), box(-0.72, -0.84, 0.08, -0.25, "gold"));
    out.push(ell(-0.55, -0.55, 0.3, 0.32, 0, "sack", { line: true }));
    // Santa: coat, face and beard, hat, the arm holding the reins
    out.push(
      ell(0, -0.42, 0.3, 0.32, 0, "red", { line: true }),
      ell(0.06, -0.82, 0.15, 0.15, 0, "skin"),
      ell(0.1, -0.69, 0.17, 0.13, 0.2, "white"),
      ell(0.16, -0.76, 0.08, 0.035, 0.2, "white", { detail: true }),
      ell(0.19, -0.8, 0.035, 0.035, 0, "pink", { detail: true }),
      ell(0.12, -0.86, 0.02, 0.02, 0, "dark", { detail: true }),
      path([-0.11, -0.92], [["Q", 0.02, -1.22, -0.32, -1.15], ["Q", -0.08, -1.08, 0.21, -0.92]], "red", { closed: true }),
      seg(-0.12, -0.93, 0.22, -0.93, 0.09, "white"),
      ell(-0.33, -1.14, 0.065, 0.065, 0, "white"),
      seg(0.06, -0.52, 0.3, -0.46, 0.12, "red"),
      ell(0.32, -0.45, 0.065, 0.065, 0, "mitt"),
    );
    // the sleigh's body in front of him, with a gold stripe and curl
    out.push(path([-0.92, -0.5], [
      ["Q", -1.0, -0.1, -0.82, 0.22], ["L", 0.45, 0.22], ["Q", 0.85, 0.2, 0.88, -0.18], ["Q", 0.9, -0.36, 0.74, -0.34],
      ["Q", 0.6, -0.05, 0.25, -0.12], ["L", -0.5, -0.18], ["Q", -0.7, -0.2, -0.75, -0.5],
    ], "red", { closed: true, line: true }));
    out.push(seg(-0.84, 0.12, 0.5, 0.12, 0.035, "gold"));
    const curl = Array.from({ length: 9 }, (_, i) => { const a = (i / 8) * Math.PI * 1.6; return ["L", -0.1 + Math.cos(a) * 0.07, -0.02 + Math.sin(a) * 0.07]; });
    out.push(path([-0.03, -0.02], curl.slice(1), "gold", { w: 0.035, detail: true }));
    return out;
  }

  // a path's points, each curve cut into n straight pieces
  function shapePoints(sh, n) {
    const pts = [sh.start];
    for (const g of sh.segs) {
      if (g[0] === "L") { pts.push([g[1], g[2]]); continue; }
      const [x0, y0] = pts[pts.length - 1];
      for (let i = 1; i <= n; i++) {
        const q = i / n, a = (1 - q) * (1 - q), b = 2 * (1 - q) * q, c = q * q;
        pts.push([a * x0 + b * g[1] + c * g[3], a * y0 + b * g[2] + c * g[4]]);
      }
    }
    return pts;
  }
  function ellPoints(sh, n, off = 0) {
    const c = Math.cos(sh.rot), s = Math.sin(sh.rot);
    return Array.from({ length: n }, (_, i) => {
      const a = off + (i / n) * TAU, x = Math.cos(a) * sh.rx, y = Math.sin(a) * sh.ry;
      return [sh.x + x * c - y * s, sh.y + x * s + y * c];
    });
  }
  function tracePath(c, u, sh) {
    c.beginPath(); c.moveTo(sh.start[0] * u, sh.start[1] * u);
    for (const g of sh.segs) {
      if (g[0] === "L") c.lineTo(g[1] * u, g[2] * u);
      else c.quadraticCurveTo(g[1] * u, g[2] * u, g[3] * u, g[4] * u);
    }
    if (sh.closed) c.closePath();
  }
  function traceEll(c, u, sh) { c.beginPath(); c.ellipse(sh.x * u, sh.y * u, sh.rx * u, sh.ry * u, sh.rot, 0, TAU); }
  function noseGlow(c, u, sh, inner) {
    if (sh.red) {
      const g = c.createRadialGradient(sh.x * u, sh.y * u, 0, sh.x * u, sh.y * u, 0.22 * u);
      g.addColorStop(0, "rgba(255,90,80,.65)"); g.addColorStop(1, "rgba(255,90,80,0)");
      c.fillStyle = g; c.beginPath(); c.arc(sh.x * u, sh.y * u, 0.22 * u, 0, TAU); c.fill();
    }
    c.fillStyle = sh.red ? "#ef3b3b" : inner;
    c.beginPath(); c.arc(sh.x * u, sh.y * u, sh.r * u, 0, TAU); c.fill();
  }

  const SANTA_PAL = {
    storybook: {
      red: "#c4473e", gold: "#e1b14f", fur: "#9a6844", leg: "#5b3a26", belly: "#d8b48a", antler: "#dcbf92", white: "#f6efe2",
      skin: "#f2c9a8", pink: "#e59a86", sack: "#b98a5e", dark: "#2b1a10", green: "#4f8a6c", mitt: "#2f5d4a", line: "rgba(70,32,16,.55)",
    },
    paper: {
      red: "#c9473d", gold: "#e2b65a", fur: "#a2714a", leg: "#6b4a33", belly: "#ead2aa", antler: "#efe6d4", white: "#f3ece0",
      skin: "#f0c8a6", pink: "#e0a08c", sack: "#b88a5c", dark: "#3a2a20", green: "#2f6b52", mitt: "#2e6a50",
    },
    lights: {
      red: "255,110,96", gold: "255,206,110", fur: "255,170,110", leg: "255,170,110", antler: "255,236,190", white: "255,250,235",
      skin: "255,214,170", sack: "255,190,120", green: "150,230,150", mitt: "150,230,150",
    },
    lowpoly: {
      red: [190, 92, 80], gold: [222, 184, 108], fur: [150, 110, 80], leg: [96, 70, 52], belly: [226, 200, 160], antler: [236, 214, 170],
      white: [240, 232, 218], skin: [232, 196, 166], pink: [214, 150, 130], sack: [176, 138, 98], dark: [50, 38, 30],
      green: [92, 138, 108], mitt: [70, 110, 90],
    },
  };
  SANTA_PAL.sil = Object.fromEntries(Object.keys(SANTA_PAL.storybook).map((k) => [k, SANTA_SIL]));
  const SANTA_COL = SANTA_PAL.storybook;

  const SANTA_PAINT = {
    // soft fills with a warm brown outline; also the shadow against the moon
    storybook(c, u, shapes, pal) {
      c.lineCap = "round"; c.lineJoin = "round";
      for (const sh of shapes) {
        if (sh.k === "nose") { noseGlow(c, u, sh, pal.dark); continue; }
        if (sh.k === "path" && !sh.closed) {
          c.strokeStyle = pal[sh.col]; c.lineWidth = sh.w * u; tracePath(c, u, sh); c.stroke(); continue;
        }
        sh.k === "ell" ? traceEll(c, u, sh) : tracePath(c, u, sh);
        c.fillStyle = pal[sh.col]; c.fill();
        if (sh.line && pal.line) { c.strokeStyle = pal.line; c.lineWidth = 0.045 * u; c.stroke(); }
      }
    },
    // flat paper pieces, each lifted off the one below by a small shadow;
    // the bigger pieces are folded, lighter on the top half
    paper(c, u, shapes, pal) {
      c.lineCap = "round"; c.lineJoin = "round";
      const lift = (on) => {
        c.shadowColor = on ? "rgba(0,0,0,.38)" : "transparent";
        c.shadowBlur = on ? 0.12 * u : 0; c.shadowOffsetY = on ? 0.05 * u : 0;
      };
      for (const sh of shapes) {
        lift(!sh.detail);
        if (sh.k === "nose") { noseGlow(c, u, sh, pal.dark); continue; }
        if (sh.k === "path" && !sh.closed) {
          c.strokeStyle = pal[sh.col]; c.lineWidth = sh.w * u; tracePath(c, u, sh); c.stroke(); continue;
        }
        sh.k === "ell" ? traceEll(c, u, sh) : tracePath(c, u, sh);
        c.fillStyle = pal[sh.col]; c.fill();
        if (sh.k === "ell" && sh.rx >= 0.25 || sh.closed && sh.line) {
          lift(false);
          c.save(); c.clip();
          const cy = sh.k === "ell" ? sh.y : 0;
          c.fillStyle = "rgba(255,255,255,.12)"; c.fillRect(-2 * u, -3 * u, 8 * u, (cy + 3) * u);
          c.restore();
        }
      }
      lift(false);
    },
    // only light: each piece traced in a glowing line, with bulbs along it.
    // The bulbs twinkle, so they're returned and drawn live by drawBulbs.
    lights(c, u, shapes, pal) {
      c.globalCompositeOperation = "lighter";
      c.lineCap = "round"; c.lineJoin = "round";
      const bulbs = [];
      const walk = (pts, closed, rgb) => {
        const ring = closed ? [...pts, pts[0]] : pts;
        let carry = 0;
        for (let i = 1; i < ring.length; i++) {
          const [x0, y0] = ring[i - 1], [x1, y1] = ring[i], len = Math.hypot(x1 - x0, y1 - y0);
          for (let d = carry; d < len; d += 0.26) bulbs.push([x0 + (x1 - x0) * (d / len), y0 + (y1 - y0) * (d / len), rgb]);
          carry = (carry - len) % 0.26; if (carry < 0) carry += 0.26;
        }
      };
      for (const sh of shapes) {
        if (sh.detail) continue;
        if (sh.k === "nose") {
          const rgb = sh.red ? "255,70,60" : "255,236,190", r = (sh.red ? 0.42 : 0.2) * u;
          c.drawImage(sprite(rgb), sh.x * u - r, sh.y * u - r, r * 2, r * 2);
          continue;
        }
        const rgb = pal[sh.col] || "255,236,190";
        c.shadowColor = `rgba(${rgb},.9)`; c.shadowBlur = 0.25 * u;
        c.strokeStyle = `rgba(${rgb},.85)`;
        if (sh.k === "path" && !sh.closed) {
          c.lineWidth = Math.min(sh.w, 0.05) * u; tracePath(c, u, sh); c.stroke();
          if (sh.w >= 0.06) walk(shapePoints(sh, 6), false, rgb);
          continue;
        }
        sh.k === "ell" ? traceEll(c, u, sh) : tracePath(c, u, sh);
        c.fillStyle = `rgba(${rgb},.07)`; c.fill();
        c.lineWidth = 0.045 * u; c.stroke();
        if (sh.k === "ell" ? sh.rx + sh.ry > 0.2 : true)
          walk(sh.k === "ell" ? ellPoints(sh, 18) : shapePoints(sh, 6), true, rgb);
      }
      c.shadowBlur = 0;
      c.globalCompositeOperation = "source-over";
      return bulbs;
    },
    // every piece cut into a few flat facets, each lit by how much it faces
    // the light in the upper left
    lowpoly(c, u, shapes, pal) {
      const LX = -0.6, LY = -0.8;
      const tone = (rgb, k) => `rgb(${rgb.map((v) => Math.round(clamp(v * k, 0, 255))).join(",")})`;
      const fan = (pts, rgb) => {
        const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length, cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
        c.lineWidth = 0.6; c.lineJoin = "round";
        for (let i = 0; i < pts.length; i++) {
          const a = pts[i], b = pts[(i + 1) % pts.length];
          let nx = (a[0] + b[0]) / 2 - cx, ny = (a[1] + b[1]) / 2 - cy;
          const nl = Math.hypot(nx, ny) || 1; nx /= nl; ny /= nl;
          const col = tone(rgb, 0.86 + 0.24 * (nx * LX + ny * LY));
          c.fillStyle = c.strokeStyle = col;
          c.beginPath(); c.moveTo(cx * u, cy * u); c.lineTo(a[0] * u, a[1] * u); c.lineTo(b[0] * u, b[1] * u); c.closePath();
          c.fill(); c.stroke();
        }
      };
      for (const sh of shapes) {
        if (sh.k === "nose") {
          if (sh.red) noseGlow(c, u, sh, "");
          else fan(ellPoints({ x: sh.x, y: sh.y, rx: sh.r, ry: sh.r, rot: 0 }, 5), pal.dark);
          continue;
        }
        const rgb = pal[sh.col];
        if (sh.k === "path" && !sh.closed) {
          c.lineCap = "butt"; c.lineJoin = "miter";
          c.strokeStyle = tone(rgb, 0.92); c.lineWidth = sh.w * u; tracePath(c, u, { ...sh, segs: shapePoints(sh, 2).slice(1).map((p) => ["L", ...p]) }); c.stroke();
          continue;
        }
        const big = sh.k === "ell" && sh.rx + sh.ry > 0.2;
        fan(sh.k === "ell" ? ellPoints(sh, big ? 7 : 5, 0.3) : shapePoints(sh, 2), rgb);
      }
    },
  };

  // The team is painted onto a small canvas of its own, one per step of the
  // gallop (TEAM_FRAMES of them), and those are kept for the rest of the visit.
  // The gallop repeats, so after the first stride every frame on screen is one
  // drawImage instead of a repaint: painting every frame (blurs, shadows and
  // facets per piece) made the flyover stutter on slower GPUs. The storybook
  // glow is baked into the kept frames for the same reason; the lights bulbs
  // twinkle on their own clock, so they're kept as a list and drawn live.
  const TEAM_FRAMES = 12;
  function teamFrame(s, L, look) {
    const u = L / (s.deer * 1.15 + 2.1), pad = 0.6 * u;   // room for glows (a red nose's reaches 0.42u)
    const w = L + 2 * pad, h = 2.25 * u + 2 * pad, ox = pad + 0.98 * u, oy = pad + 1.3 * u;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pw = Math.ceil(w * dpr), ph = Math.ceil(h * dpr), key = `${look}:${pw}x${ph}`;
    // a new look (the tree style changed) or a new size (the window did) starts over
    if (!s.frames || s.frames.key !== key) s.frames = { key, list: [] };
    const i = Math.floor(((s.t * STRIDE) / TAU) * TEAM_FRAMES) % TEAM_FRAMES;
    let f = s.frames.list[i];
    if (!f) {
      const cv = document.createElement("canvas"); cv.width = pw; cv.height = ph;
      const glow = look === "storybook";
      // the glow is drawn when the painted team is copied over, so it's applied
      // once to the whole thing rather than to every piece
      if (glow && (teamCv.width !== pw || teamCv.height !== ph)) { teamCv.width = pw; teamCv.height = ph; }
      const g = glow ? teamCtx : cv.getContext("2d");
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      g.translate(ox, oy);
      const paint = look === "sil" ? SANTA_PAINT.storybook : SANTA_PAINT[look] || SANTA_PAINT.storybook;
      const at = ((i / TEAM_FRAMES) * TAU) / STRIDE;
      const bulbs = paint(g, u, teamShapes(s, at), SANTA_PAL[look] || SANTA_PAL.storybook) || null;
      if (glow) {
        const c = cv.getContext("2d");
        c.shadowColor = "rgba(255,226,170,.5)"; c.shadowBlur = u * 0.35;
        c.drawImage(teamCv, 0, 0);
      }
      f = s.frames.list[i] = { cv, bulbs };
    }
    return { cv: f.cv, bulbs: f.bulbs, u, ox, oy, w, h };
  }

  // the lights look's bulbs, on the sky canvas, already placed and turned with the team
  function drawBulbs(c, u, bulbs, t) {
    const r = 0.16 * u;
    bulbs.forEach(([x, y, rgb], k) => {
      c.globalAlpha = 0.5 + 0.45 * Math.sin(t * 3 + k * 1.7);
      c.drawImage(sprite(rgb), x * u - r, y * u - r, r * 2, r * 2);
    });
    c.globalAlpha = 1;
  }

  function drawMoon(c, m) {
    if (m.a <= 0) return;
    c.save(); c.globalAlpha = m.a;
    const halo = c.createRadialGradient(m.x, m.y, m.r * 0.9, m.x, m.y, m.r * 2.8);
    halo.addColorStop(0, "rgba(255,240,205,.22)"); halo.addColorStop(1, "rgba(255,240,205,0)");
    c.fillStyle = halo; c.beginPath(); c.arc(m.x, m.y, m.r * 2.8, 0, TAU); c.fill();
    const disc = c.createRadialGradient(m.x - m.r * 0.3, m.y - m.r * 0.3, m.r * 0.1, m.x, m.y, m.r);
    disc.addColorStop(0, "#fffbef"); disc.addColorStop(1, "#f1deb4");
    c.fillStyle = disc; c.beginPath(); c.arc(m.x, m.y, m.r, 0, TAU); c.fill();
    c.fillStyle = "rgba(205,182,140,.32)";
    for (const [dx, dy, r] of [[0.32, -0.2, 0.16], [-0.28, 0.25, 0.22], [0.12, 0.42, 0.1], [-0.4, -0.3, 0.09], [0.45, 0.22, 0.07]]) {
      c.beginPath(); c.arc(m.x + dx * m.r, m.y + dy * m.r, r * m.r, 0, TAU); c.fill();
    }
    c.restore();
  }

  // called from drawSnow, on the back canvas, before the falling snow
  function drawSanta(dt) {
    santaTick();
    const c = sctx, s = santa;
    if (s) {
      s.t += dt;
      if (s.t >= s.dur) { santa = null; setOverSanta(false); }
      else {
        const p = santaPose(s);
        if (p.moon) drawMoon(c, p.moon);
        s.hit = null;
        if (p.show) {
          const look = p.sil ? "sil" : treeStyle, tm = teamFrame(s, p.L, look);
          c.save(); c.translate(p.x, p.y); c.scale(s.dir, 1); c.rotate(p.ang);
          // lights adds its light to the sky (storybook's glow is in the frame)
          if (look === "lights") c.globalCompositeOperation = "lighter";
          c.drawImage(tm.cv, -tm.ox, -tm.oy, tm.w, tm.h);
          if (tm.bulbs) drawBulbs(c, tm.u, tm.bulbs, s.t);
          c.restore();
          // a generous box around the team, for catching it with a click
          const lx = -tm.ox + tm.w / 2, ly = -tm.oy + tm.h / 2;
          const cos = Math.cos(p.ang), sin = Math.sin(p.ang);
          s.hit = {
            x: p.x + s.dir * (lx * cos - ly * sin), y: p.y + lx * sin + ly * cos,
            w: tm.w / 2 + 14, h: tm.h / 2 + 18, sx: p.x, sy: p.y,
          };
          // sparkles off the back of the sleigh that turn into snow
          if (!p.sil) {
            santaEmit += dt * 45;
            const bx = -0.95 * tm.u, by = 0.1 * tm.u;
            for (; santaEmit >= 1; santaEmit--) {
              santaTrail.push({
                x: p.x + s.dir * (bx * cos - by * sin) + (Math.random() - 0.5) * tm.u * 0.3,
                y: p.y + bx * sin + by * cos + (Math.random() - 0.5) * tm.u * 0.3,
                vx: -s.dir * (8 + Math.random() * 22), vy: (Math.random() - 0.5) * 10,
                t: 0, life: 2.2 + Math.random() * 1.4, r: 1.1 + Math.random() * 1.7, ph: Math.random() * TAU,
              });
            }
          }
        }
      }
    }
    if (!santaTrail.length) return;
    const gold = sprite("255,214,130");
    for (let k = santaTrail.length - 1; k >= 0; k--) {
      const f = santaTrail[k];
      f.t += dt;
      if (f.t >= f.life) { santaTrail.splice(k, 1); continue; }
      f.vy = Math.min(26, f.vy + 16 * dt); f.vx *= Math.pow(0.5, dt);
      f.x += (f.vx + Math.sin(f.t * 2 + f.ph) * 6) * dt; f.y += f.vy * dt;
      const q = f.t / f.life;
      const sparkle = Math.pow(1 - Math.min(1, q * 1.6), 1.5), flake = Math.sin(Math.PI * q) * 0.75;
      c.globalCompositeOperation = "lighter"; c.globalAlpha = sparkle;
      const g = f.r * 5; c.drawImage(gold, f.x - g, f.y - g, g * 2, g * 2);
      c.globalCompositeOperation = "source-over"; c.globalAlpha = flake;
      const w = f.r * 2.2; c.drawImage(SPR_DOT, f.x - w, f.y - w, w * 2, w * 2);
    }
    c.globalAlpha = 1;
  }

  // called from drawSnow, on the front canvas: a caught present falling to the pile
  function drawSantaFront(dt) {
    const c = fctx;
    for (let k = santaDrops.length - 1; k >= 0; k--) {
      const d = santaDrops[k];
      d.t += dt;
      const q = Math.min(1, d.t / d.dur);
      if (q >= 1) { santaDrops.splice(k, 1); thump(); landPresent(d.i); continue; }
      const e = q * q;                                       // falls faster as it goes
      const x = d.x0 + (d.x1 - d.x0) * q, y = d.y0 + (d.y1 - d.y0) * e - Math.sin(Math.PI * q) * 40;
      const sz = 14 + 10 * q;
      c.save(); c.translate(x, y); c.rotate(d.vr * d.t);
      c.fillStyle = SANTA_COL.red; c.strokeStyle = SANTA_COL.line; c.lineWidth = 1.2;
      c.fillRect(-sz / 2, -sz / 2, sz, sz); c.strokeRect(-sz / 2, -sz / 2, sz, sz);
      c.fillStyle = SANTA_COL.gold;
      c.fillRect(-sz * 0.09, -sz / 2, sz * 0.18, sz); c.fillRect(-sz / 2, -sz * 0.09, sz, sz * 0.18);
      c.beginPath(); c.ellipse(-sz * 0.16, -sz * 0.58, sz * 0.16, sz * 0.1, -0.4, 0, TAU);
      c.ellipse(sz * 0.16, -sz * 0.58, sz * 0.16, sz * 0.1, 0.4, 0, TAU); c.fill();
      c.restore();
    }
  }

  // a present lands: its box bursts with stars, and the landing bumps every
  // other box into a hop, outwards from where it fell
  function landPresent(i) {
    const now = performance.now();
    giftFx[i] = null;                                     // always hops, whatever it was doing
    startGiftFx(i, "hop", "stars");
    PRESENTS.forEach((_, j) => {
      if (j === i) return;
      const at = now + 70 + Math.abs(PRESENTS[j].x - PRESENTS[i].x) * 260;
      giftQueue = giftQueue.filter((g) => g.i !== j);
      giftQueue.push({ i: j, at, force: true });
    });
  }
  function catchSanta() {
    const s = santa;
    if (!s || s.drops >= SANTA_DROPS || !s.hit) return;
    s.drops++;
    if (s.drops >= SANTA_DROPS) setOverSanta(false);
    if (s.drops === 1) toast(tr("hoHoHo"));
    chime([1568, 2093, 2637].map((f) => f * Math.pow(1.122, s.drops - 1)), 0.05);
    const idle = PRESENTS.map((_, i) => i).filter((i) => !giftFx[i]);
    const pool = idle.length ? idle : PRESENTS.map((_, i) => i);
    const i = pool[Math.floor(Math.random() * pool.length)], r = giftRects[i];
    if (!r || !treeScale()) { landPresent(i); return; }
    const to = treeToView(r.x + r.w / 2, r.y + r.h * 0.6);
    santaDrops.push({ i, x0: s.hit.sx, y0: s.hit.sy, x1: to.x, y1: to.y, t: 0, dur: 1.15, vr: (Math.random() < 0.5 ? -1 : 1) * 4 });
  }

  // sleigh bells: little clusters of bright partials, panned across with him
  function santaBells(s) {
    if (!audio) return;   // no sound until the visitor has touched the page
    try {
      const a = ac(), moon = s.scene === "moon";
      const from = moon ? Math.max(0, 3.5 - s.t) : 0, len = moon ? 9 - Math.max(0, s.t - 3.5) : s.dur - s.t;
      if (len <= 0.5) return;
      const t0 = a.currentTime + from, peak = moon ? 0.039 : 0.065;
      const out = a.createGain();
      out.gain.setValueAtTime(0.0001, t0);
      out.gain.linearRampToValueAtTime(peak, t0 + len * 0.45);
      out.gain.linearRampToValueAtTime(0.0001, t0 + len);
      let last = out;
      if (a.createStereoPanner) {
        const pan = a.createStereoPanner();
        pan.pan.setValueAtTime(-0.8 * s.dir, t0); pan.pan.linearRampToValueAtTime(0.8 * s.dir, t0 + len);
        out.connect(pan); last = pan;
      }
      last.connect(sfx());
      // the music steps back while he passes, as it does for an open envelope
      clearTimeout(santaBells.duckOn); clearTimeout(santaBells.duckOff);
      santaBells.duckOn = setTimeout(() => Music.duck(true, "santa"), from * 1000);
      santaBells.duckOff = setTimeout(() => Music.duck(false, "santa"), (from + len) * 1000);
      const notes = [2637, 3136, 3520, 4186];
      for (let tt = 0; tt < len; tt += 0.12 + Math.random() * 0.12) {
        const f = notes[Math.floor(Math.random() * notes.length)];
        for (const [m, v] of [[1, 1], [1.5, 0.5], [2.76, 0.3]]) {
          const o = a.createOscillator(), g = a.createGain(), at = t0 + tt + Math.random() * 0.02;
          o.type = "triangle"; o.frequency.value = f * m;
          g.gain.setValueAtTime(0.0001, at); g.gain.linearRampToValueAtTime(v, at + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, at + 0.22);
          o.connect(g).connect(out); o.start(at); o.stop(at + 0.25);
        }
      }
    } catch { /* sound is optional */ }
  }

  // a click (a press and release without dragging) on the sleigh catches it
  function santaAt(px, py) {
    const h = santa && santa.drops < SANTA_DROPS && santa.hit;
    return !!h && Math.abs(px - h.x) < h.w && Math.abs(py - h.y) < h.h;
  }
  let santaPress = null, overSanta = false;
  function setOverSanta(on) {
    if (on === overSanta) return;
    overSanta = on; document.documentElement.classList.toggle("over-santa", on);
  }
  document.addEventListener("pointerdown", (ev) => {
    santaPress = null;
    if (ev.button > 0 || notOnGift(ev.target) || !santaAt(ev.clientX, ev.clientY)) return;
    santaPress = { x: ev.clientX, y: ev.clientY };
  }, { capture: true, passive: true });
  document.addEventListener("pointerup", (ev) => {
    const p = santaPress; santaPress = null;
    if (p && Math.hypot(ev.clientX - p.x, ev.clientY - p.y) <= 10) catchSanta();
  }, { capture: true, passive: true });
  document.addEventListener("pointermove", (ev) => {
    if (ev.pointerType !== "mouse" || ev.buttons) return;
    setOverSanta(!notOnGift(ev.target) && santaAt(ev.clientX, ev.clientY));
  }, { passive: true });

  // the panel closes so the sky is clear; a click while he's already here does nothing
  $("summonSanta").addEventListener("click", () => {
    setDeco(false);
    if (santa) return;
    startSanta(SANTA_SCENES[Math.floor(Math.random() * SANTA_SCENES.length)], Math.floor(Math.random() * 4294967296));
  });

  /* ------------------------------------------------------------------ */
  /* Ornaments                                                           */
  /* ------------------------------------------------------------------ */
  const CARD_COLORS = ["c-paper", "c-gold", "c-pine", "c-rose", "c-frost", "c-berry", "c-kraft", "c-midnight", "c-plum", "c-welcome"];
  const CARD_HEX = {
    "c-paper": "#f8f0e3", "c-gold": "#e9c77d", "c-pine": "#6f9b84", "c-rose": "#e8b3a4", "c-frost": "#cfdde2",
    "c-berry": "#c4473e", "c-kraft": "#c9a27a", "c-midnight": "#3f5f82", "c-plum": "#8e6488",
    // the tree's own card: a colour no kind of card uses, so it never reads as one of yours
    "c-welcome": "#7a1e2a",
  };
  // A card holds one thing (docs/gameplay.md 2.2), told apart by the field
  // that has words in it. Each kind wears its own envelope colours.
  const cardType = (e) => e.memory ? "memory" : e.hope ? "hope" : "thanks";
  const CARD_TYPE_KEY = { memory: "typeMemory", hope: "typeHope", thanks: "typeThanks" };
  const typeLabel = (e) => tr(CARD_TYPE_KEY[cardType(e)]);
  const CARD_PALETTES = {
    memory: ["c-paper", "c-kraft", "c-pine"],
    hope: ["c-gold", "c-frost", "c-midnight"],
    thanks: ["c-rose", "c-berry", "c-plum"],
  };
  const cardColor = (e) => {
    if (e.welcome) return "c-welcome";
    const p = CARD_PALETTES[cardType(e)];
    return p[hash(e.id) % p.length];
  };

  // Name and date are both optional (docs/design.md decision 14). Wherever a
  // name used to go, show whichever of them there is, or nothing.
  function fmtDate(d) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || "");
    return m ? dayFormat({ month: "short", day: "numeric" }).format(new Date(+m[1], +m[2] - 1, +m[3])) : "";
  }
  const byline = (e) => [e.name, fmtDate(e.date)].filter(Boolean).join(" · ");
  const signed = (e) => { const b = byline(e); return b ? "— " + b : ""; };
  const sealLetter = (e) => ((e.name || "").trim()[0] || "✦").toUpperCase();

  // The hover tip and the screen-reader name of an ornament on the tree.
  function labelOrnament(b, e) {
    const tip = b.querySelector(".orn-tip");
    const by = byline(e);
    let label;
    if (e.kind === "hook") {
      label = tr("hookLabel");
      if (tip) tip.textContent = tr("hookTip");
      b.setAttribute("aria-label", label);
      return;
    }
    if (e.welcome) {
      label = tr("welcomeLabel");
      if (tip) tip.textContent = tr("welcomeTip");
      b.classList.add(cardColor(e));
      b.setAttribute("aria-label", label);
      return;
    }
    if (e.kind === "photo") {
      if (tip) tip.textContent = e.caption ? (e.caption.length > 38 ? e.caption.slice(0, 36) + "…" : e.caption) : tr("aPhoto");
      label = tr("photoLabel") + (e.caption ? ": " + e.caption : "") + (by ? ", " + by : "");
    } else {
      label = typeLabel(e) + (by ? " · " + by : "");
      if (tip) tip.textContent = label;
      b.classList.remove(...CARD_COLORS);
      b.classList.add(cardColor(e));
    }
    if (e.sample) {
      label = tr("exampleLabel", { label });
      if (tip) tip.textContent = tr("exampleTip", { tip: tip.textContent });
    }
    b.setAttribute("aria-label", label);
  }
  let suppressClick = 0;

  // Two capital letters for the corner badge: one letter is too many people,
  // and capitals stay legible at badge size better than lowercase does. "Wei
  // Zhang" → WZ, a single "Mei" → ME. A Chinese name (not expected, but just in
  // case) becomes the pinyin initials of its first two characters: 张伟 → ZW,
  // 王小明 → WX.
  const HAN = /[㐀-鿿豈-﫿]/;
  // The first character, in pinyin order, of each initial letter (no I, U, V).
  // Comparing against these with a pinyin collator finds a character's letter
  // without shipping a dictionary; the browser's own ICU data does the work.
  const PINYIN_EDGES = [["A", "阿"], ["B", "八"], ["C", "嚓"], ["D", "哒"], ["E", "妸"], ["F", "发"], ["G", "旮"],
    ["H", "哈"], ["J", "讥"], ["K", "咔"], ["L", "垃"], ["M", "妈"], ["N", "拏"], ["O", "噢"], ["P", "妑"],
    ["Q", "七"], ["R", "呥"], ["S", "仨"], ["T", "他"], ["W", "屲"], ["X", "夕"], ["Y", "丫"], ["Z", "帀"]];
  // Surnames read differently from the character's everyday reading, which is
  // the one the collator sorts by (曾 as a surname is Zeng, not Ceng).
  const SURNAME_READING = { 曾: "Z", 单: "S", 仇: "Q", 解: "X", 朴: "P", 区: "O", 查: "Z", 缪: "M", 覃: "Q", 尉: "Y" };
  let pinyinCollator;
  function pinyinInitial(ch) {
    if (!HAN.test(ch)) return /[a-z0-9]/i.test(ch) ? ch.toUpperCase() : "";
    pinyinCollator ||= new Intl.Collator("zh-CN-u-co-pinyin");
    let letter = "";
    for (const [l, edge] of PINYIN_EDGES) {
      if (pinyinCollator.compare(ch, edge) >= 0) letter = l; else break;
    }
    return letter;
  }
  function initials(name) {
    const s = (name || "").trim();
    if (!s) return "";
    if (HAN.test(s)) {
      const [first = "", second = ""] = [...s].filter((c) => HAN.test(c));
      return (SURNAME_READING[first] || pinyinInitial(first)) + (second ? pinyinInitial(second) : "");
    }
    const words = s.split(/\s+/).map((w) => [...w]);
    if (words.length > 1) return (words[0][0] + words[words.length - 1][0]).toUpperCase();
    return (words[0][0] + (words[0][1] || "")).toUpperCase();
  }

  function makeOrnament(e) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "orn orn--" + e.kind + (e.welcome ? " orn--welcome" : "");
    b.dataset.id = e.id;
    const h = hash(e.id);
    b.style.setProperty("--tilt", (((h >>> 8) % 13) - 6) + "deg");
    const swing = document.createElement("span"); swing.className = "orn-swing";
    swing.style.setProperty("--delay", (-(h % 5000) / 1000) + "s");
    swing.style.setProperty("--sway", (4 + (h % 3000) / 1000) + "s");
    const body = document.createElement("span"); body.className = "orn-body";
    const tip = document.createElement("span"); tip.className = "orn-tip";
    if (e.kind === "photo") body.style.setProperty("--img", cssUrl(e.thumb));
    if (e.kind === "hook") {
      // An empty hook looks like the example photos used to: a sample picture
      // in the chosen photo style, with a "+" where the example had its "eg".
      b.classList.add("orn--photo", "is-sample");
      body.style.setProperty("--img", cssUrl(hookThumb(e.id)));
    }
    swing.append(body, tip);
    if (e.kind === "hook") {
      const plus = document.createElement("span");
      plus.className = "orn-eg"; plus.textContent = "+";
      swing.append(plus);
    } else if (e.welcome) {
      // nothing in the corner: the tree's own card
    } else if (e.sample) {
      b.classList.add("is-sample");
      const eg = document.createElement("span");
      eg.className = "orn-eg"; eg.textContent = tr("exampleBadge");
      swing.append(eg);
    } else {
      // Examples keep their "eg" in this corner instead.
      const ini = document.createElement("span");
      ini.className = "orn-ini";
      ini.setAttribute("aria-hidden", "true");
      ini.textContent = initials(e.name);
      ini.hidden = !ini.textContent;
      swing.append(ini);
    }
    b.append(swing);
    labelOrnament(b, e);
    b.addEventListener("click", () => {
      if (busy || !introDone || performance.now() - suppressClick < 350) return;
      if (e.kind === "hook") openHangForm(); else openEntry(e);
    });
    return b;
  }
  function addOrnament(e, hidden = false) {
    const el = makeOrnament(e);
    if (hidden) el.classList.add("is-pending");
    ornLayer.appendChild(el);
    const o = { e, el, h: null, ht: 0.5, th: 0, sz: 40, z: 0, x: 0, y: 0, back: false };
    orns.set(e.id, o);
    return o;
  }
  // Spread ornaments evenly over the cone (sunflower pattern, by surface area).
  // Everything hanging on the tree: the entries, then the welcome card and the
  // empty hooks while the tree is new.
  let onTree = [];
  function assignSlots() {
    const N = onTree.length, h0 = 0.17, h1 = 0.95;
    const s = W * clamp(0.1 - Math.max(0, N - 16) * 0.0008, 0.068, 0.1);
    onTree.forEach((e, k) => {
      const o = orns.get(e.id);
      if (!o) return;
      o.ht = Math.sqrt(h0 * h0 + (h1 * h1 - h0 * h0) * (k + 0.5) / Math.max(1, N));
      o.th = k * 2.399963 + 0.4;
      if (o.h == null) o.h = o.ht;
      o.sz = e.kind === "card" ? s * 0.92 : s;
      o.el.style.setProperty("--s", o.sz.toFixed(1) + "px");
    });
    growTarget = 0.68 + 0.32 * Math.min(1, entries.length / MAX_ORNAMENTS);
  }

  function placeOrnaments(G) {
    const see = treeStyle === "lights";
    for (const o of orns.values()) {
      o.h += (o.ht - o.h) * 0.08;
      const phi = o.th + rot, z = Math.cos(phi);
      const p = project(o.h, phi, G, 1.03);
      const depth = see ? 0.3 + 0.7 * (z + 1) / 2 : clamp((z + 0.3) / 0.5, 0, 1);
      const k = 0.8 + 0.2 * (z + 1) / 2;
      o.z = z; o.x = p.x; o.y = p.y;
      // Only touch the DOM when a value actually changed: --depth and z-index
      // force a style recalc, and between frames they usually stay the same.
      const tf = `translate3d(${(p.x - o.sz / 2).toFixed(1)}px,${(p.y - o.sz / 2).toFixed(1)}px,0) scale(${k.toFixed(3)})`;
      if (tf !== o.lastTf) { o.lastTf = tf; o.el.style.transform = tf; }
      const dp = depth.toFixed(2);
      if (dp !== o.lastDepth) { o.lastDepth = dp; o.el.style.setProperty("--depth", dp); }
      const zi = String(100 + Math.round(z * 60));
      if (zi !== o.lastZ) { o.lastZ = zi; o.el.style.zIndex = zi; }
      const back = z < -0.15;
      if (back !== o.back) { o.back = back; o.el.classList.toggle("is-back", back); }
    }
  }
  function placeStar(G) {
    // grows with the tree, the same share of its radius as in the finale (film: G.R * 0.42)
    const size = G.R * 0.42;
    starEl.style.width = size.toFixed(1) + "px";
    starEl.style.transform = `translate3d(${G.cx.toFixed(1)}px,${G.apexY.toFixed(1)}px,0) translate(-50%,-80%)`;
  }

  function burst(el, n = 12, star = false) {
    const sr = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
    const cx = r.left + r.width / 2 - sr.left, cy = r.top + r.height / 2 - sr.top;
    for (let i = 0; i < n; i++) {
      const s = document.createElement("span"); s.className = star ? "spark spark-star" : "spark";
      const ang = (i / n) * TAU + Math.random() * 0.4, dist = 30 + Math.random() * 40;
      s.style.left = cx + "px"; s.style.top = cy + "px";
      s.style.setProperty("--dx", Math.cos(ang) * dist + "px");
      s.style.setProperty("--dy", Math.sin(ang) * dist + "px");
      stage.appendChild(s);
      s.addEventListener("animationend", () => s.remove());
    }
  }
  function starBounce() { starEl.classList.remove("bounce"); void starEl.offsetWidth; starEl.classList.add("bounce"); }

  /* ------------------------------------------------------------------ */
  /* Turning the tree: slow auto-turn, drag, and spins                   */
  /* ------------------------------------------------------------------ */
  let spin = null, vel = 0, drag = null;
  // forward: always the way the tree turns on its own, never back (Replay)
  function spinTo(theta, dur, turns = 0, forward = false) {
    let delta = (((-theta - rot) % TAU) + TAU) % TAU;
    if (!turns && !forward && delta > Math.PI) delta -= TAU;
    delta += turns * TAU;
    return new Promise((res) => {
      spin = { from: rot, to: rot + delta, t0: performance.now(), dur, res };
    });
  }
  const dialogsOpen = () => document.querySelector("dialog[open]") !== null;
  function updateRotation(now, dt) {
    if (spin) {
      const q = Math.min(1, (now - spin.t0) / spin.dur), e = 1 - Math.pow(1 - q, 4);
      rot = spin.from + (spin.to - spin.from) * e;
      if (q >= 1) { const r = spin.res; spin = null; r(); }
    } else if (drag && drag.moved) {
      /* set by the pointer */
    } else if (Math.abs(vel) > 0.02) {
      rot += vel * dt; vel *= Math.pow(0.05, dt);
    } else if (introDone && !busy && !dialogsOpen()) {
      rot += 0.11 * dt;
    }
  }
  stage.addEventListener("pointerdown", (ev) => {
    if (showing || busy || spin || ev.button > 0) return;
    drag = { x: ev.clientX, rot0: rot, last: ev.clientX, lt: performance.now(), moved: false, id: ev.pointerId };
    vel = 0;
  });
  addEventListener("pointermove", (ev) => {
    if (!drag) return;
    const dx = ev.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) > 6) { drag.moved = true; stage.classList.add("is-dragging"); }
    if (!drag.moved) return;
    const k = 1 / Math.max(80, geo().R);
    rot = drag.rot0 + dx * k;
    const now = performance.now(), dts = (now - drag.lt) / 1000;
    if (dts > 0.005) { vel = (ev.clientX - drag.last) * k / dts; drag.last = ev.clientX; drag.lt = now; }
  });
  const endDrag = () => {
    if (!drag) return;
    if (drag.moved) { suppressClick = performance.now(); vel = clamp(vel, -5, 5); if (performance.now() - drag.lt > 120) vel = 0; }
    drag = null; stage.classList.remove("is-dragging");
  };
  addEventListener("pointerup", endDrag);
  addEventListener("pointercancel", endDrag);

  // a short burst of light that spreads through the string lights
  function addRipple(x, y) { ripples.push({ x, y, t0: performance.now() }); }

  /* tweens for the intro */
  let tweens = [];
  function tween(obj, key, to, dur, delay = 0) {
    tweens.push({ obj, key, from: obj[key], to, t0: performance.now() + delay, dur: Math.max(1, dur) });
  }
  function runTweens(now) {
    tweens = tweens.filter((t) => {
      if (now < t.t0) return true;
      const q = Math.min(1, (now - t.t0) / t.dur), e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
      t.obj[t.key] = t.from + (t.to - t.from) * e;
      return q < 1;
    });
  }

  let lastT = performance.now();
  // While a photo or card is open the scene sits under a dark, blurred
  // backdrop: barely visible, yet the blur is recomputed every time the canvas
  // changes. ~15 fps is plenty there and saves the GPU and the battery.
  const VIEWER_FRAME_MS = 66;
  // On a phone the idle scene (slow turn, falling snow) runs at ~30 fps; a drag,
  // a spin, a fling or the intro still get every frame. 30, not 33: frames come
  // every 16.7 ms and a little jitter must not drop it to 20 fps.
  const IDLE_FRAME_MS = 30;
  function frame(now) {
    // the finale covers the whole page with an opaque layer of its own
    if (Film.on) { lastT = now; requestAnimationFrame(frame); return; }
    const viewer = (photoDialog.open || cardDialog.open) && !showing;
    const lively = (drag && drag.moved) || spin || Math.abs(vel) > 0.02 || tweens.length || intro.fx;
    const minGap = viewer ? VIEWER_FRAME_MS : LOW_POWER && !lively ? IDLE_FRAME_MS : 0;
    if (minGap && now - lastT < minGap) {
      requestAnimationFrame(frame);
      return;
    }
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    runTweens(now);
    updateRotation(now, dt);
    grow += (growTarget - grow) * Math.min(1, dt * 2);
    ripples = ripples.filter((r) => now - r.t0 < 1700);
    drawSnow(dt, now / 1000);
    if (intro.fx) drawIntroFx(now);
    drawScene(now);
    const G = geo();
    placeOrnaments(G);
    placeStar(G);
    requestAnimationFrame(frame);
  }

  function render() {
    onTree = [...entries, ...extras(entries.length)];
    const keep = new Set(onTree.map((e) => e.id));
    for (const [id, o] of orns) if (!keep.has(id) && !o.leaving) { o.el.remove(); orns.delete(id); }
    for (const e of onTree) if (!orns.has(e.id)) addOrnament(e);
    assignSlots();
    updateCount();
    $("empty").hidden = onTree.length > 0;
    if (allDialog.open) renderList();   // ornaments arrived or came down while it was open
  }

  function updateCount() {
    const photos = entries.filter((e) => e.kind === "photo").length;
    const cards = entries.length - photos;
    $("countNum").textContent = entries.length;
    $("countLabel").textContent = tr("countLabel", { n: entries.length });
    $("count").title = tr("countTitle", { cards, photos });
  }

  /* ------------------------------------------------------------------ */
  /* Viewers                                                             */
  /* ------------------------------------------------------------------ */
  const photoDialog = $("photoDialog"), cardDialog = $("cardDialog");
  const polaroid = $("polaroid"), envelope = $("envelope");
  let cardTimers = [];

  function actionButtons(container, kind, entry) {
    container.replaceChildren();
    if (showing) return;   // Replay: nothing to press, it closes on its own
    const close = document.createElement("button");
    close.type = "button"; close.className = "btn btn-quiet"; close.textContent = tr("close");
    close.addEventListener("click", () => closeViewers());
    if (entry && entry.welcome) {   // the tree's own card leads straight to the form
      const go = document.createElement("button");
      go.type = "button";
      go.className = "btn btn-primary";
      go.textContent = tr("hangFirst");
      go.addEventListener("click", () => { closeViewers(); openHangForm(); });
      // on a new phone the tree is empty, so this is where a saved copy comes back
      const back = document.createElement("button");
      back.type = "button";
      back.className = "btn btn-quiet";
      back.textContent = tr("restoreSaved");
      back.addEventListener("click", () => { closeViewers(); openKeep(); });
      container.append(go, back);
    }
    if (entry && !entry.sample) {
      const edit = document.createElement("button");
      edit.type = "button";
      edit.className = "btn btn-quiet";
      edit.textContent = tr("edit");
      edit.addEventListener("click", () => openEdit(entry));
      container.append(edit);

      const take = document.createElement("button");
      take.type = "button";
      take.className = "btn btn-quiet";
      take.textContent = tr("takeDown");
      take.addEventListener("click", () => withdrawEntry(entry, take));
      container.append(take);
    }
    container.append(close);
  }

  // There is no undo, so the first tap only asks; a second tap within a few
  // seconds takes it down.
  async function withdrawEntry(entry, btn) {
    if (!btn.dataset.armed) {
      btn.dataset.armed = "1";
      btn.textContent = tr("takeDownAgain");
      setTimeout(() => { if (btn.isConnected && !btn.disabled) { delete btn.dataset.armed; btn.textContent = tr("takeDown"); } }, 4000);
      return;
    }
    delete btn.dataset.armed;
    const label = tr("takeDown");
    btn.disabled = true; btn.textContent = tr("takingDown");
    try {
      await Store.withdraw(entry.id);
      keepNoteChange();
    } catch (err) {
      btn.disabled = false; btn.textContent = label;
      toast(err instanceof StoreError ? err.message : tr("takeDownFailed"));
      return;
    }
    entries = entries.filter((x) => x.id !== entry.id);
    const o = orns.get(entry.id);
    if (o) { o.el.remove(); orns.delete(entry.id); }
    closeViewers();
    render();
    toast(tr("takenDown"));
  }

  function openEntry(e) {
    Music.duck(true);
    if (e.kind === "photo") openPhoto(e); else openCard(e);
  }

  function openPhoto(e) {
    const img = $("pvImg");
    polaroid.classList.remove("is-in");
    img.alt = e.caption || tr("photo");
    const cap = $("pvCaption");
    cap.textContent = e.caption || "";
    cap.classList.toggle("is-empty", !e.caption);
    $("pvName").textContent = signed(e);
    $("pvExample").hidden = !e.sample;
    polaroid.classList.toggle("is-long", (e.caption || "").length > 90);
    polaroid.style.setProperty("--tilt", ((hash(e.id) % 5) - 2) * 0.7 + "deg");
    actionButtons($("photoActions"), "photo", e);
    img.src = e.photo;
    photoDialog.showModal();
    const show = () => { sizePolaroid(); requestAnimationFrame(() => polaroid.classList.add("is-in")); };
    (img.decode ? img.decode() : Promise.resolve()).then(show, show);
  }
  // Fit the photo (any shape) inside the screen, leaving room for the caption.
  function sizePolaroid() {
    const img = $("pvImg");
    if (!img.naturalWidth) return;
    // On a phone on its side the buttons stand to the right of the photo
    // (style.css), so the height left over is everything but the caption.
    const land = phoneLand();
    const maxW = Math.min(innerWidth - (land ? 260 : 72), 640);
    const maxH = Math.max(160, innerHeight - (land ? 150 : 320));
    const sc = Math.min(maxW / img.naturalWidth, maxH / img.naturalHeight);
    polaroid.style.setProperty("--pw", Math.round(img.naturalWidth * sc) + "px");
    polaroid.style.setProperty("--ph", Math.round(img.naturalHeight * sc) + "px");
  }

  function openCard(e) {
    cardTimers.forEach(clearTimeout); cardTimers = [];
    const col = cardColor(e);
    envelope.className = "envelope " + col;
    envelope.style.setProperty("--envc", CARD_HEX[col]);
    const set =(wrap, textId, value) => { $(wrap).hidden = !value; $(textId).textContent = value || ""; };
    set("lMemoryWrap", "lMemory", e.memory);
    set("lHopeWrap", "lHope", e.hope);
    $("lThanksWrap").hidden = !(e.thanksTo || e.thanksWhy);
    $("lThanksTo").textContent = e.thanksTo ? tr("thankYouTo", { name: e.thanksTo }) : tr("thankYou");
    $("lThanksWhy").textContent = e.thanksWhy || "";
    $("lName").textContent = byline(e);   // style.css puts the "— " in front
    $("lName").hidden = !byline(e);
    $("lExample").hidden = !e.sample || e.welcome;
    $("lMemoryHead").textContent = e.welcome ? tr("welcome") : tr("memoryLabel");
    const parts = ["lMemoryWrap", "lHopeWrap", "lThanksWrap"].map($);
    parts.forEach((p) => p.classList.remove("is-first"));
    const first = parts.find((p) => !p.hidden); if (first) first.classList.add("is-first");
    actionButtons($("cardActions"), "card", e);
    cardDialog.showModal();
    fitLetter();
    cardTimers.push(setTimeout(() => envelope.classList.add("is-open"), 300));
    cardTimers.push(setTimeout(() => envelope.classList.add("is-out"), 850));
    cardTimers.push(setTimeout(() => { envelope.classList.add("is-read"); }, 1450));
  }
  // The open letter is as tall as its words, centred, up to the full height.
  // A long one first gets a wider sheet (.is-wide), then smaller type (--fit
  // scales the letter's handwritten sizes) until all of it fits, so it reads at
  // a glance without scrolling. Below the floor it keeps that size and scrolls;
  // in Replay, where nobody can scroll, the floor is lower.
  function fitLetter() {
    const scroll = $("letter").querySelector(".letter-scroll");
    scroll.scrollTop = 0;
    envelope.classList.remove("is-wide");
    envelope.style.setProperty("--fit", "1");
    const measure = () => {
      const probe = scroll.cloneNode(true);
      // measured as if a scrollbar were showing: one appears while the letter
      // is still small mid-animation, and at that width the words wrap longer
      Object.assign(probe.style, { position: "absolute", visibility: "hidden", height: "auto", width: (envelope.clientWidth - 16) + "px", opacity: "0" });
      envelope.appendChild(probe);
      return probe;
    };
    let probe = measure();
    const H = envelope.clientHeight - 8;   // a few px of slack against rounding
    if (probe.scrollHeight > H && !showing) {
      envelope.classList.add("is-wide");
      probe.remove(); probe = measure();
    }
    const floor = showing ? 0.45 : 0.55;
    let fit = 1;
    while (fit > floor && probe.scrollHeight > H) {
      fit = Math.round((fit - 0.05) * 100) / 100;
      envelope.style.setProperty("--fit", String(fit));
    }
    const need = Math.max(probe.scrollHeight + 8, envelope.clientWidth * 0.62);
    probe.remove();
    envelope.style.setProperty("--LT", Math.max(0, (envelope.clientHeight - need) / 2) + "px");
  }

  envelope.addEventListener("click", () => {
    if (envelope.classList.contains("is-read")) return;
    cardTimers.forEach(clearTimeout); cardTimers = [];
    envelope.classList.add("is-open", "is-out");
    setTimeout(() => envelope.classList.add("is-read"), 250);
  });

  function closeViewers() {
    if (photoDialog.open) photoDialog.close();
    if (cardDialog.open) cardDialog.close();
  }
  for (const d of [photoDialog, cardDialog]) {
    d.addEventListener("click", (ev) => { if (ev.target === d || ev.target.classList.contains("viewer-inner")) d.close(); });
    d.addEventListener("close", () => {
      cardTimers.forEach(clearTimeout);
      for (const o of orns.values()) o.el.classList.remove("is-lit");
      Music.duck(false);
    });
  }

  /* ------------------------------------------------------------------ */
  /* Everything on the tree, as a list                                   */
  /* ------------------------------------------------------------------ */
  // The tree is a rotating cone of 40-pixel baubles: lovely to look at, but
  // about half of them face away at any moment, so "did I see all of them?" and
  // "where is that one?" are both unanswerable on the tree itself. This panel is
  // the flat view of everything on it.
  const allDialog = $("allDialog");
  const allSeg = allDialog.querySelector(".all-seg");
  let listFilter = "all";

  // One line that says what this ornament is about, whichever parts were filled in.
  function snippetOf(e) {
    if (e.kind === "photo") return e.caption || tr("aPhoto");
    if (e.memory) return e.memory;
    if (e.hope) return e.hope;
    if (e.thanksWhy || e.thanksTo) return tr("thankYouTo", { name: e.thanksTo || "…" }) + (e.thanksWhy ? " — " + e.thanksWhy : "");
    return tr("aCard");
  }

  function badge(text, cls) {
    const em = document.createElement("em");
    em.textContent = text;
    if (cls) em.className = cls;
    return em;
  }

  // Built with createElement rather than innerHTML: every field here is text a
  // visitor typed.
  function listRow(e) {
    const row = document.createElement("button");
    row.type = "button";
    row.className = "all-row all-row--" + e.kind;
    row.dataset.id = e.id;

    const thumb = document.createElement("span");
    thumb.className = "all-thumb";
    if (e.kind === "photo") {
      const img = document.createElement("img");
      img.src = e.thumb; img.alt = ""; img.loading = "lazy"; img.decoding = "async";
      thumb.append(img);
    } else {
      thumb.classList.add(cardColor(e));   // the envelope colour it wears on the tree
    }

    const who = document.createElement("span");
    who.className = "all-who";
    const name = document.createElement("span");
    name.className = "all-name";
    name.textContent = byline(e) || (e.kind === "photo" ? tr("aPhoto") : typeLabel(e));
    who.append(name);
    if (e.sample) who.append(badge(tr("example"), "is-sample"));

    const snip = document.createElement("span");
    snip.className = "all-snip";
    snip.textContent = snippetOf(e);

    const text = document.createElement("span");
    text.className = "all-text";
    text.append(who, snip);

    const when = document.createElement("span");
    when.className = "all-when";
    when.textContent = dayFormat({ month: "short", day: "numeric" }).format(new Date(e.createdAt * 1000));

    row.append(thumb, text, when);
    row.addEventListener("click", () => revealEntry(e));

    const li = document.createElement("li");
    li.append(row);
    return li;
  }

  function renderList() {
    const photos = entries.filter((e) => e.kind === "photo").length;
    const cards = entries.length - photos;
    $("allMeta").textContent = entries.length
      ? tr("allMeta", { cards, photos })
      : "";
    // Newest first: on a list the latest arrival is what people look for.
    const shown = entries.filter((e) => listFilter === "all" || e.kind === listFilter)
      .slice().sort((a, b) => b.createdAt - a.createdAt);
    const list = $("allList");
    list.textContent = "";
    for (const e of shown) list.append(listRow(e));
    const empty = $("allEmpty");
    empty.hidden = shown.length > 0;
    empty.textContent = entries.length
      ? (listFilter === "card" ? tr("noCards") : tr("noPhotos"))
      : tr("nothingYet");
  }

  function setListFilter(v) {
    listFilter = v;
    for (const b of allSeg.querySelectorAll("button[data-v]")) {
      b.setAttribute("aria-pressed", String(b.dataset.v === v));
    }
    renderList();
  }

  // From the flat list: close it, turn the tree, open the ornament.
  function revealEntry(e) {
    allDialog.close();
    const o = orns.get(e.id);
    // Not awaited: the tree lines up behind the viewer while it opens, so
    // closing the viewer leaves the ornament facing front instead of wherever
    // the tree happened to have turned to.
    if (o) {
      for (const x of orns.values()) x.el.classList.remove("is-lit");
      o.el.classList.add("is-lit");
      spinTo(o.th, 650);
    }
    openEntry(e);
  }

  $("count").addEventListener("click", () => {
    if (busy) return;
    // The dock becomes clickable a second before the last ornament lands. Don't
    // swallow the click in that window: end the intro early, as a tap on the
    // tree already does.
    if (!introDone) finishIntro();
    Music.duck(true);
    setListFilter(listFilter);
    allDialog.showModal();
    $("allList").scrollTop = 0;
  });
  allSeg.addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-v]");
    if (b) setListFilter(b.dataset.v);
  });
  allDialog.querySelector("[data-close-all]").addEventListener("click", () => allDialog.close());
  allDialog.addEventListener("click", (ev) => { if (ev.target === allDialog) allDialog.close(); });
  // revealEntry opens a viewer right after closing this panel, so only let the
  // music back up when nothing else is open.
  allDialog.addEventListener("close", () => {
    if (!photoDialog.open && !cardDialog.open) Music.duck(false);
  });

  /* Keep your tree: export / import (docs/export-import.md) */
  // Its own dialog behind the round button in the bottom-left corner. It
  // never asks on its own: the dialog's status line says when the last copy
  // was saved and how many changes (hung, edited, taken down) came since,
  // remembered in localStorage.
  const keepDialog = $("keepDialog");
  const LS_KEEP = "tree2026.keep";
  const keepState = () => ({ savedAt: 0, changes: 0, ...lsGet(LS_KEEP, {}) });
  function keepUpdate(patch) { lsSet(LS_KEEP, { ...keepState(), ...patch }); }
  function keepNoteChange() { keepUpdate({ changes: keepState().changes + 1 }); }
  function keepStatus() {
    const el = $("keepStatus"), { savedAt, changes } = keepState(), n = entries.length;
    let msg = "", due = false;
    const day = savedAt ? dayFormat({ month: "short", day: "numeric" }).format(savedAt) : "";
    if (!n) msg = savedAt ? tr("keepEmptyHad") : tr("keepEmpty");
    else if (!savedAt) { msg = tr("keepNotSaved", { n }); due = true; }
    else if (changes) { msg = tr("keepChanged", { day, n: changes }); due = true; }
    else msg = tr("keepSaved", { day });
    el.textContent = msg;
    el.classList.toggle("is-due", due);
    // an empty tree has nothing to save: restoring is the likely errand
    $("exportTree").className = "btn " + (n ? "btn-primary" : "btn-quiet");
    $("importTree").className = "btn " + (n ? "btn-quiet" : "btn-primary");
  }
  function openKeep() {
    if (busy) return;
    if (!introDone) finishIntro();
    keepReset();
    keepStatus();
    Music.duck(true);
    keepDialog.showModal();
  }
  $("keepBtn").addEventListener("click", openKeep);
  keepDialog.querySelector("[data-close-keep]").addEventListener("click", () => keepDialog.close());
  keepDialog.addEventListener("click", (ev) => { if (ev.target === keepDialog) keepDialog.close(); });
  keepDialog.addEventListener("close", () => {
    if (!photoDialog.open && !cardDialog.open && !allDialog.open) Music.duck(false);
    keepReset();
  });

  const keepMsg = $("keepMsg"), importFile = $("importFile");
  const importConfirm = $("importConfirm"), keepBtns = $("keepBtns");
  let pendingImport = null;
  function keepSay(msg, info = false) {
    keepMsg.textContent = msg;
    keepMsg.classList.toggle("is-info", info);
    keepMsg.hidden = !msg;
  }
  function keepBusy(on) {
    for (const b of keepDialog.querySelectorAll(".keep-btns button")) b.disabled = on;
  }
  function keepReset() {
    pendingImport = null;
    importConfirm.hidden = true;
    keepBtns.hidden = false;
    keepBusy(false);
    keepSay("");
  }
  // An app's own browser usually can't download, and its tree is a different
  // one from the phone browser's anyway (docs/design.md section 5).
  const inAppBrowser = () => IN_APP.test(navigator.userAgent) || qs.get("inapp") === "1";

  $("exportTree").addEventListener("click", async () => {
    keepReset();
    if (inAppBrowser()) {
      keepSay(tr("saveInApp"));
      return;
    }
    keepBusy(true);
    try {
      const { blob, name, count } = await Store.exportFile();
      if (!count) { keepSay(tr("saveEmpty"), true); return; }
      const file = new File([blob], name, { type: blob.type });
      // On a phone the share sheet is the useful way out (AirDrop, a chat to
      // yourself, Files); on a computer a plain download is.
      const touch = window.matchMedia && matchMedia("(pointer: coarse)").matches;
      let shared = false;
      if (touch && navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file] }); shared = true; }
        catch (err) {
          if (err && err.name === "AbortError") return;   // they closed the sheet: not a failure
          // NotAllowedError and friends: fall through to a download
        }
      }
      if (!shared) {
        const url = URL.createObjectURL(file);
        const a = document.createElement("a");
        a.href = url; a.download = name;
        document.body.append(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
      keepUpdate({ savedAt: Date.now(), changes: 0 });
      keepStatus();
      keepSay(tr("savedAs", { n: count, name }), true);
    } catch (err) {
      keepSay(err instanceof StoreError ? err.message : tr("saveCopyFailed"));
    } finally {
      keepBusy(false);
    }
  });

  $("importTree").addEventListener("click", () => {
    keepReset();
    importFile.value = "";   // picking the same file twice still fires change
    importFile.click();
  });
  importFile.addEventListener("change", async () => {
    const file = importFile.files && importFile.files[0];
    if (!file) return;
    keepReset();
    keepBusy(true);
    try {
      const parsed = await Store.readFile(file);
      const now = await Store.count();
      if (now === 0) { await restore(parsed); return; }
      pendingImport = parsed;
      const n = parsed.recs.length;
      $("importConfirmText").textContent =
        tr("replaceConfirm", { now, n });
      keepBtns.hidden = true;
      importConfirm.hidden = false;
      keepBusy(false);
      $("importCancel").focus();
    } catch (err) {
      keepBusy(false);
      keepSay(err instanceof TreeFileError || err instanceof StoreError
        ? tr("unchanged", { msg: err.message })
        : tr("cantRead"));
    }
  });
  $("importCancel").addEventListener("click", keepReset);
  $("importGo").addEventListener("click", async () => {
    if (!pendingImport) return;
    keepBusy(true);
    try { await restore(pendingImport); }
    catch (err) {
      importConfirm.hidden = true;
      keepBtns.hidden = false;
      keepBusy(false);
      pendingImport = null;
      keepSay(tr("unchanged", { msg: err.message || tr("cantRestore") }));
    }
  });
  // Replace, then reload: the simplest way to redraw everything (tree, list,
  // settings) from what's now stored. The toast is shown after the reload.
  async function restore(parsed) {
    const n = await Store.replaceAll(parsed);
    // what's here now is exactly a saved copy
    keepUpdate({ savedAt: Date.now(), changes: 0 });
    try { sessionStorage.setItem("tree2026.restored", String(n)); } catch { /* just no toast */ }
    location.reload();
  }

  // tapping the star makes it hop and shake a few little stars down onto the tree
  const PENTA = [1568, 1760, 2093, 2349, 2637, 3136];
  function ting(vol = 1) {
    try {
      const a = ac(), t0 = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = "sine"; o.frequency.value = PENTA[(Math.random() * PENTA.length) | 0];
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.018 * vol, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.7);
      o.connect(g).connect(sfx()); o.start(t0); o.stop(t0 + 0.75);
    } catch { /* optional */ }
  }
  // Each little star has its own fate: fades on the way down, lands, or lands and bounces.
  function dropStars(n = 11) {
    const G = geo(), sx = G.cx, sy = G.apexY - starEl.offsetWidth * 0.3;
    for (let i = 0; i < n; i++) {
      const r = Math.random();
      const fate = r < 0.3 ? "fade" : r < 0.65 ? "land" : "bounce";
      const h = 0.18 + Math.random() * 0.74, p = project(h, (Math.random() - 0.5) * 2.2, G, 1);
      const dx = p.x - sx, dy = p.y - sy;
      const ox = dx * 0.35 + (Math.random() - 0.5) * 50;
      const oy = -18 - Math.random() * 34;
      const k = 0.65 + Math.random() * 0.55;
      const spin = (Math.random() < 0.5 ? -1 : 1) * (200 + Math.random() * 200);
      const sp = (d) => spin + d;  // extra turn once it has landed
      const pop = 1.5;               // the sparkle pulse on landing
      const dur = 1250 + Math.random() * 600 + h * 500;
      const delay = i * 75;
      const s = document.createElement("span");
      s.className = "fall-star";
      s.style.left = sx + "px"; s.style.top = sy + "px";
      stage.appendChild(s);
      const T = (x, y, sc, rz) => `translate(-50%,-50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${sc}) rotate(${rz}deg)`;
      const start = [
        { transform: T(0, 0, k * 0.4, 0), opacity: 0 },
        { transform: T(ox, oy, k, spin * 0.25, 60), opacity: 1, offset: 0.18, easing: "cubic-bezier(.55,0,1,.7)" },
      ];
      let frames, landAt = null;
      if (fate === "fade") { // melts away in mid-air
        frames = [...start,
          { transform: T(ox + (dx - ox) * 0.45, oy + (dy - oy) * 0.45, k * 0.9, spin * 0.6, 220), opacity: 0.9, offset: 0.55, easing: "linear" },
          { transform: T(ox + (dx - ox) * 0.75, oy + (dy - oy) * 0.75, k * 0.4, spin * 0.9, 360), opacity: 0 }];
      } else if (fate === "land") { // settles on a branch, sparkles, fades
        landAt = 0.68;
        frames = [...start,
          { transform: T(dx, dy, k, spin, 360), opacity: 1, offset: 0.68, easing: "ease-out" },
          { transform: T(dx, dy, k * pop, sp(20), 360), opacity: 1, offset: 0.76 },
          { transform: T(dx, dy, k * 0.9, sp(30), 360), opacity: 0.9, offset: 0.86 },
          { transform: T(dx, dy, 0, sp(60), 360), opacity: 0 }];
      } else { // lands, hops once, then fades
        landAt = 0.56;
        const bx = (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10);
        frames = [...start,
          { transform: T(dx, dy, k, spin, 360), opacity: 1, offset: 0.56, easing: "cubic-bezier(.2,.7,.4,1)" },
          { transform: T(dx + bx * 0.5, dy - 16 - Math.random() * 10, k * 1.05, spin + 40, 400), opacity: 1, offset: 0.68, easing: "cubic-bezier(.6,0,.9,.6)" },
          { transform: T(dx + bx, dy + 3, k * 1.3, spin + 70, 420), opacity: 1, offset: 0.8 },
          { transform: T(dx + bx, dy + 3, 0, spin + 100, 420), opacity: 0 }];
      }
      s.animate(frames, { duration: dur, delay, fill: "both" }).finished.then(() => s.remove());
      if (landAt) setTimeout(ting, delay + dur * landAt);
      if (fate === "bounce") setTimeout(() => ting(0.5), delay + dur * 0.8);
    }
  }
  starEl.addEventListener("click", () => {
    if (!introDone) return;
    starEl.classList.remove("spin"); void starEl.offsetWidth; starEl.classList.add("spin");
    chime([1046.5, 1568]);
    setTimeout(() => dropStars(), 250);
  });

  /* ------------------------------------------------------------------ */
  /* "Make it yours" options                                             */
  /* ------------------------------------------------------------------ */
  const PHOTO_STYLES = ["bauble", "polaroid", "frame", "tag"];
  function segSet(group, v) {
    document.querySelectorAll(`.seg[data-group="${group}"] button`).forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.v === v)));
  }
  function setPhotoStyle(ps) {
    if (!PHOTO_STYLES.includes(ps)) ps = "bauble";
    document.body.dataset.ps = ps;
    lsSet("tree2026.photoStyle", ps);
    segSet("photo", ps);
  }
  function setTreeStyle(s, save = true) {
    if (!TREE_STYLES.includes(s)) s = "storybook";
    treeStyle = s;
    document.body.dataset.tree = s;
    if (save) lsSet("tree2026.treeStyle", s);
    segSet("tree", s);
  }
  document.querySelectorAll(".seg").forEach((seg) => seg.addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-v]");
    if (!b) return;
    const g = seg.dataset.group, v = b.dataset.v;
    if (g === "tree") {
      // the tree picked by hand wins; a fixed intro switches to the one that suits it
      setTreeStyle(v);
      if (introMode !== "shuffle" && !introSuits(introMode, treeStyle)) setIntroMode(pickOne(introsFor(treeStyle)));
    }
    else if (g === "photo") setPhotoStyle(v);
    else if (g === "voice") { Music.setVoice(v); segSet("voice", v); if (musicOn && !Music.playing) Music.play(); }
    else if (g === "intro") { setIntroMode(v); setDeco(false); replayFull = true; prepareIntro(); }
  }));
  const songSel = $("songSel");
  songSel.value = Music.song;
  songSel.addEventListener("change", () => { Music.setSong(songSel.value); if (musicOn && !Music.playing) Music.play(); });
  segSet("voice", Music.voice);
  $("replayIntro").addEventListener("click", () => { closeViewers(); setDeco(false); replayFull = true; prepareIntro(); });

  /* "Make it yours" panel */
  function setDeco(open) {
    $("decoPanel").hidden = !open;
    $("decoBtn").setAttribute("aria-expanded", String(open));
    document.body.classList.toggle("deco-open", open); // on phones the tree slides up above the sheet
  }
  // three tabs: Look / Sound / Scene. The last one picked stays while the page is open.
  const decoTabs = [...document.querySelectorAll(".deco-tabs [role=tab]")];
  function setDecoTab(name, focus = false) {
    for (const t of decoTabs) {
      const on = t.dataset.tab === name;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    }
    document.querySelectorAll(".deco-pane").forEach((p) => { p.inert = p.dataset.pane !== name; });
  }
  decoTabs.forEach((t, i) => {
    t.addEventListener("click", () => setDecoTab(t.dataset.tab));
    t.addEventListener("keydown", (ev) => {
      const k = { ArrowRight: 1, ArrowLeft: -1 }[ev.key];
      if (!k) return;
      ev.preventDefault();
      setDecoTab(decoTabs[(i + k + decoTabs.length) % decoTabs.length].dataset.tab, true);
    });
  });
  $("decoBtn").addEventListener("click", () => setDeco($("decoPanel").hidden));
  $("decoClose").addEventListener("click", () => setDeco(false));
  document.addEventListener("pointerdown", (ev) => {
    if (!$("decoPanel").hidden && !ev.target.closest("#decoPanel, #decoBtn")) setDeco(false);
  });
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") setDeco(false); });

  /* ------------------------------------------------------------------ */
  /* Replay: the tree shows its ornaments one by one, unattended        */
  /* ------------------------------------------------------------------ */
  // The why is in docs/dev decisions/show-mode.md. Started from the dock's
  // Play menu (see "Play menu" below).
  // The tree turns on its own for a while, swings forwards to the next
  // ornament and opens it in the usual viewer (envelope or polaroid, no
  // buttons); after a while it closes and the tree turns on. Every
  // SHOW_SANTA_EVERY ornaments Santa flies over during the turn. Never the
  // examples (inPool).
  const SHOW_SANTA_EVERY = 5;
  const showVeil = $("showVeil"), showExit = $("showExit");
  const show = { gen: 0, queue: [], hist: [], since: 0, paused: false, jump: 0, ownFs: false, idleT: 0 };
  let showWaiter = null;   // { left, res, t, t0 }: the wait in between steps

  // a wait that the space bar pauses and the arrow keys cut short
  function showWait(ms) {
    return new Promise((res) => { showWaiter = { left: ms, res, t: null, t0: 0 }; if (!show.paused) armShowWait(); });
  }
  function armShowWait() {
    const w = showWaiter;
    if (!w || w.t != null) return;
    w.t0 = performance.now();
    w.t = setTimeout(() => { if (showWaiter === w) { showWaiter = null; w.res(); } }, w.left);
  }
  function pauseShowWait() {
    const w = showWaiter;
    if (!w || w.t == null) return;
    clearTimeout(w.t); w.t = null;
    w.left = Math.max(0, w.left - (performance.now() - w.t0));
  }
  function endShowWait() {
    const w = showWaiter;
    if (!w) return;
    clearTimeout(w.t); showWaiter = null; w.res();
  }
  const between = (a, b) => a + Math.random() * (b - a);

  // one round: everyone once, in no particular order
  function showDeck() {
    const deck = entries.filter(inPool).map((e) => e.id);
    for (let i = deck.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [deck[i], deck[j]] = [deck[j], deck[i]]; }
    // the last of one round shouldn't open the next
    const last = show.hist[show.hist.length - 1];
    if (deck.length > 1 && deck[0] === last) [deck[0], deck[1]] = [deck[1], deck[0]];
    return deck;
  }
  function showNext() {
    if (show.jump < 0 && show.hist.length >= 2) {
      const cur = show.hist.pop(), prev = show.hist.pop();
      show.queue.unshift(prev, cur);
    }
    for (let tries = 0; tries < 2; tries++) {
      while (show.queue.length) {
        const id = show.queue.shift();
        const e = entries.find((x) => x.id === id);
        if (e && inPool(e) && orns.has(id)) {
          show.hist.push(id);
          if (show.hist.length > 60) show.hist.shift();
          return e;
        }
      }
      show.queue = showDeck();
    }
    return null;
  }
  function unlightAll() { for (const o of orns.values()) o.el.classList.remove("is-lit"); }

  // the turn in between: on its own first, then forwards to the next one
  async function showTurn(o, gen, santaToo, first) {
    const swing = between(2000, 3000);
    let total = first ? 5000 : between(5000, 10000);   // the first: five seconds of tree before anything opens
    if (santaToo && !santa) {
      startSanta("flyby", (Math.random() * 4294967296) >>> 0);
      total = Math.max(total, santa.dur * 1000 + 500);
    }
    await showWait(Math.max(0, total - swing));
    if (show.gen !== gen) return;
    await spinTo(o.th, swing, 0, true);
  }
  async function showOne(e, gen, santaToo, first) {
    const o = orns.get(e.id);
    if (!o) return;
    if (!show.jump) await showTurn(o, gen, santaToo, first);
    else await spinTo(o.th, 1500, 0, true);   // stepping with the arrows: go straight there
    show.jump = 0;
    if (show.gen !== gen || !orns.has(e.id)) return;
    unlightAll();
    o.el.classList.add("is-lit");
    addRipple(o.x, o.y);
    openEntry(e);
    let hold;
    if (e.kind === "photo") {
      hold = between(4000, 6000);
    } else {
      const chars = [e.memory, e.hope, e.thanksTo, e.thanksWhy].reduce((n, s) => n + (s || "").length, 0);
      hold = 1450 + clamp(2550 + (chars - 40) * 10, 2550, 5550);   // 1450 envelope + 2550–5550 → total 4000–7000
    }
    await showWait(hold);
    if (show.gen !== gen) return;
    closeViewers();
    await sleep(450);
  }
  async function runShow(gen) {
    while (show.gen === gen) {
      const e = showNext();
      if (!e) { await showWait(2000); continue; }
      const santaToo = show.since > 0 && show.since % SHOW_SANTA_EVERY === 0;
      await showOne(e, gen, santaToo, show.since === 0);
      show.since++;
    }
  }

  function showAwake() {
    if (!showing) return;
    document.body.classList.remove("show-idle");
    clearTimeout(show.idleT);
    show.idleT = setTimeout(() => document.body.classList.add("show-idle"), 3000);
  }
  function startShow() {
    if (showing || busy) return;
    if (!introDone) finishIntro();
    if (!entries.some(inPool)) { toast(tr("nothingToShow")); return; }
    allDialog.close();
    closeViewers();
    showing = true;
    vel = 0;
    Object.assign(show, { queue: [], hist: [], since: 0, paused: false, jump: 0 });
    document.body.classList.add("showing");
    showVeil.hidden = false; showExit.hidden = false;
    showAwake();
    show.ownFs = false;
    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().then(() => { show.ownFs = true; }, () => {});
    }
    runShow(++show.gen);
  }
  function stopShow() {
    if (!showing) return;
    showing = false;
    show.gen++;
    endShowWait();
    clearTimeout(show.idleT);
    closeViewers();
    showVeil.hidden = true; showExit.hidden = true;
    document.body.classList.remove("showing", "show-idle");
    unlightAll();
    if (show.ownFs && document.fullscreenElement) document.exitFullscreen().catch(() => {});
    show.ownFs = false;
  }
  function toggleShowPause() {
    show.paused = !show.paused;
    if (show.paused) pauseShowWait(); else armShowWait();
    toast(show.paused ? tr("paused") : tr("playing"));
  }

  showExit.addEventListener("click", () => stopShow());
  // While an ornament is open its viewer is a modal dialog, which covers the
  // exit button and makes it inert. A click where it is drawn still counts.
  document.addEventListener("click", (ev) => {
    if (!showing || document.body.classList.contains("show-idle")) return;
    const r = showExit.getBoundingClientRect();
    if (r.width && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) {
      ev.preventDefault(); ev.stopPropagation();
      stopShow();
    }
  }, true);
  addEventListener("pointermove", showAwake, { passive: true });
  document.addEventListener("keydown", (ev) => {
    if (!showing || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const k = ev.key;
    if (k === "Escape") { ev.preventDefault(); stopShow(); }
    else if (k === " ") { ev.preventDefault(); toggleShowPause(); }
    else if (k === "ArrowRight" || k === "ArrowLeft") {
      ev.preventDefault();
      show.jump = k === "ArrowRight" ? 1 : -1;
      show.paused = false;
      endShowWait();
    } else if (k === "f" || k === "F") {
      ev.preventDefault();
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      else document.documentElement.requestFullscreen?.().then(() => { show.ownFs = true; }, () => {});
    }
  }, true);

  /* ------------------------------------------------------------------ */
  /* Film: the year-end video, played with your own ornaments          */
  /* ------------------------------------------------------------------ */
  // The script and the why: docs/dev decisions/finale-video.md. Plays
  // full-window on its own canvas over the page, from this tree's real
  // entries; it draws its own tree, ornaments and text, so nothing on the page
  // changes and nothing is sent to the server.
  // One person's year, told in three parts (docs/gameplay.md 2.6): what I'll
  // keep (memories and photos, in the order they happened), who I'm grateful
  // for, what I hope for in 2027. The tree's name; a pen writes your first
  // card, seals it and hangs it; the rest of your year follows, part by part,
  // each ornament lighting the tree near where it lands; the star lights up
  // and hops; the ornaments melt into light; the tree bursts, the lights spell
  // a thank-you to the year with your ornaments in a wreath round it, then
  // 2026 turns into 2027; everything goes back onto the tree, and the people
  // you thanked roll by on one side, your hopes for 2027 on the other.
  // &from=30: start 30 seconds in, to review one part.
  // Esc stops, space pauses, arrows seek, comma/dot step one frame, R restart,
  // F full screen, H hide the bar. Made for 16:9; in a narrow window the
  // cards shrink and stay on screen.
  const Film = (() => {
    const MULT = 2;                 // film lights per tree light: crisper letters
    const FULL = 5;                 // the first few cards are shown whole, and stay a while
    // the timeline, in seconds
    const T = { I0: 3.6, HANG0: 11.4, HANG1: 33, WAVE: 33, MELT: 35.7, SPIN: 35.7, BURST: 38.7, LYR: 41.5, THANKS: 50.9, Y26: 56.1, Y27: 58.3, HOME: 61.3, END: 63.9, CRED: 65.1, OUT: 78.9 };
    // (LYR: the thank-you lines start, one every LSTEP s; CRED: the people
    // you thanked start rolling up, and your hopes come and go; TOG: they are
    // done, "Here's to 2027"; OUT: the last frame is held until then, where a
    // recording stops. TOG and OUT are worked out from this tree, in plan())
    const LSTEP = 2.0;
    // Rolled one at a time, like lyrics, before the lights spell the thank-you.
    // They walk through the three parts of the film. A first draft; to be
    // settled together with the Chinese version (docs/design.md, decision 19).
    let LYRICS = tr("lyrics");
    // The three parts, in the order the film tells them, and the line that
    // opens each one below the tree.
    // (LYRICS, CHAPTERS and TREE_WORDS are set again in the page's language
    // each time the finale starts, see localizeFilm)
    const chapters = () => [["keep", tr("chKeep")], ["thanks", tr("chThanks")], ["hope", tr("chHope")]];
    let CHAPTERS = chapters();
    const chapterOf = (e) => (e.kind === "photo" ? "keep" : { memory: "keep", thanks: "thanks", hope: "hope" }[cardType(e)]);
    // when it happened: the date written on it, else when it was hung
    const when = (e) => {
      const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(e.date || "");
      return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : e.createdAt;
    };
    // What the film plays, in the order it tells them.
    const filmOrder = () => {
      const list = entries.filter(inPool);
      return CHAPTERS.flatMap(([ch]) => list.filter((e) => chapterOf(e) === ch).sort((a, b) => when(a) - when(b) || a.createdAt - b.createdAt));
    };
    const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
    const easeOut = (x) => 1 - Math.pow(1 - x, 3);
    const cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
    const seg = (t, a, b) => cl((t - a) / (b - a));
    const lerp = (a, b, k) => a + (b - a) * k;
    const ENV = { "c-paper": "#f8f0e3", "c-gold": "#e9c77d", "c-pine": "#6f9b84", "c-rose": "#e8b3a4", "c-frost": "#cfdde2", "c-berry": "#c4473e", "c-kraft": "#c9a27a", "c-midnight": "#3f5f82", "c-plum": "#8e6488" };
    const WARM = "255,214,150", GOLD = "255,190,90";
    // The opening card is your first card. A tree of photos only has none:
    // then the tree writes one of its own, unsigned, which melts away with
    // the others and does not come back (it isn't yours).
    let TREE_WORDS = tr("treeWords");
    function localizeFilm() { LYRICS = tr("lyrics"); CHAPTERS = chapters(); TREE_WORDS = tr("treeWords"); }
    const S = { on: false, root: null, cv: null, c: null, t: 0, last: 0, raf: 0, paused: false, ownFs: false, done: new Set(), ov: [], rnd: Math.random };
    const once = (key, at, fn) => { if (S.t >= at && !S.done.has(key)) { S.done.add(key); fn(); } };

    /* --- data ------------------------------------------------------- */
    const short = (s, n) => {
      s = (s || "").trim().replace(/\s+/g, " ");
      if (s.length <= n) return s;
      const cut = s.slice(0, n);
      return cut.slice(0, Math.max(cut.lastIndexOf(" "), n - 12)) + "…";
    };
    const cardLen = (e) => (e.memory || "").length + (e.hope || "").length + (e.thanksWhy || "").length;
    const snippet = (e) => {
      const s = [e.hope, e.memory, e.thanksWhy].find((x) => (x || "").trim());
      return s ? short(s, 60) : e.thanksTo ? tr("thankYouTo", { name: e.thanksTo }) : "";
    };
    const loadImg = (src) => new Promise((res) => {
      const i = new Image();
      let done = false;
      const fin = (v) => { if (!done) { done = true; res(v); } };
      i.onload = () => fin(i); i.onerror = () => fin(null); i.src = src;
      setTimeout(() => fin(null), 5000);
    });

    /* --- start / stop ------------------------------------------------ */
    let filmList = [], filmImgs = new Map(), carolsWere = false;

    async function start() {
      if (S.on || showing || busy) return;
      localizeFilm();
      filmList = filmOrder();
      if (!filmList.length) { toast(tr("nothingOnTree")); return; }
      plan(filmList);
      // the page's carols stop while the film plays (back on at stop, if they were on)
      carolsWere = Music.playing;
      if (carolsWere) Music.stop();
      // the score for this tree (usually made ahead: prepare); the click lets it sound
      Score.unlock();
      const job = prepareScore(filmList), key = keyOf(filmList);
      if (!introDone) finishIntro();
      allDialog.close();
      closeViewers();
      Object.assign(S, { on: true, paused: false, ov: [], done: new Set(), rnd: seeded(2027) });
      const root = document.createElement("div");
      Object.assign(root.style, { position: "fixed", inset: "0", zIndex: "9999", background: "#050913", overflow: "hidden" });
      const cv = document.createElement("canvas");
      Object.assign(cv.style, { position: "absolute", inset: "0", width: "100%", height: "100%" });
      root.append(cv);
      // the player bar
      const bar = document.createElement("div");
      bar.id = "filmBar";
      // On a phone one row cannot hold everything: the seek bar and the time
      // take the first row, the buttons the second.
      const narrow = innerWidth < 560;
      Object.assign(bar.style, { position: "fixed", left: "0", right: "0", bottom: "0", display: "flex", gap: narrow ? "5px 8px" : "10px", alignItems: "center",
        flexWrap: narrow ? "wrap" : "nowrap", justifyContent: narrow ? "center" : "",
        padding: "18px max(16px, env(safe-area-inset-right)) max(12px, env(safe-area-inset-bottom)) max(16px, env(safe-area-inset-left))",
        background: "linear-gradient(transparent, rgba(0, 0, 0, .65))",
        color: "#e8e0d2", font: `500 13px Figtree, system-ui, ${SANS_CJK}, sans-serif`, transition: "opacity .3s", zIndex: "1" });
      const mkBtn = (label) => { const b = document.createElement("button"); b.type = "button"; b.textContent = label;
        Object.assign(b.style, { font: "inherit", color: "inherit", background: "rgba(255, 255, 255, .12)", border: "0", borderRadius: "6px", padding: "6px 12px", cursor: "pointer" }); return b; };
      const playBtn = mkBtn(tr("pause")), restartBtn = mkBtn(tr("restart")), fsBtn = mkBtn(tr("fullScreen"));
      const sndBtn = mkBtn(Score.muted ? tr("soundOffBtn") : tr("soundOnBtn"));
      sndBtn.addEventListener("click", () => { Score.muted = !Score.muted; sndBtn.textContent = Score.muted ? tr("soundOffBtn") : tr("soundOnBtn"); });
      const seekBar = document.createElement("input"); Object.assign(seekBar, { type: "range", min: "0", max: String(T.OUT), step: "0.01", value: "0" });
      seekBar.setAttribute("aria-label", tr("position")); Object.assign(seekBar.style, { flex: "1", accentColor: "#e9c77d" });
      const timeSpan = document.createElement("span"); Object.assign(timeSpan.style, { fontVariantNumeric: "tabular-nums", minWidth: narrow ? "76px" : "92px", textAlign: "right" });
      // Escape is the only other way out, and a phone has no Escape key
      const closeBtn = mkBtn(tr("close"));
      closeBtn.addEventListener("click", () => stop());
      // iPhone Safari has no fullscreen for a page; the button would do nothing
      if (!document.documentElement.requestFullscreen) fsBtn.hidden = true;
      bar.append(playBtn, restartBtn, seekBar, timeSpan, sndBtn, fsBtn, closeBtn);
      if (narrow) {
        Object.assign(seekBar.style, { order: "-3", flex: "1 1 0", minWidth: "0" });
        timeSpan.style.order = "-2";
        closeBtn.style.order = "-2";
        // a forced line break after the time
        const br = document.createElement("span");
        Object.assign(br.style, { order: "-1", flexBasis: "100%", height: "0" });
        bar.append(br);
      }
      root.append(bar);
      document.body.append(root);
      S.root = root; S.cv = cv; S.c = cv.getContext("2d"); S.bar = bar; S.playBtn = playBtn; S.seekBar = seekBar; S.timeSpan = timeSpan; S.sndBtn = sndBtn;
      S.ownFs = false;
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().then(() => { S.ownFs = true; }, () => {});
      }
      await Promise.all(["700 64px Fraunces", "600 64px Caveat", "500 20px Figtree", "600 20px Figtree"].map((f) => document.fonts.load(f))).catch(() => {});
      filmImgs = new Map();
      await Promise.all(filmList.filter((e) => e.kind === "photo" && e.thumb).map((e) => loadImg(e.thumb).then((i) => filmImgs.set(e.id, i))));
      // picture and music start together: if the music isn't ready yet, say so and wait
      if (scoreReady !== key) {
        const msg = document.createElement("div");
        msg.textContent = tr("preparingMusic");
        Object.assign(msg.style, { position: "absolute", inset: "0", display: "grid", placeItems: "center", color: "#e8e0d2", font: `500 16px Figtree, system-ui, ${SANS_CJK}, sans-serif` });
        root.append(msg);
        await job;
        msg.remove();
      }
      if (!S.on) return;
      // wire up bar controls
      playBtn.addEventListener("click", toggle);
      restartBtn.addEventListener("click", () => { seek(0); S.paused = false; ui(); });
      let want = null;
      seekBar.addEventListener("input", (ev) => {
        S.paused = true;
        if (want === null) requestAnimationFrame(() => { seek(want); want = null; });
        want = parseFloat(ev.target.value);
      });
      fsBtn.addEventListener("click", () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}));
      root.addEventListener("mousemove", wake);
      window.addEventListener("resize", onResize);
      seek(Math.max(0, parseFloat(qs.get("from")) || 0));
      wake();
      S.last = performance.now();
      S.raf = requestAnimationFrame(tick);
    }
    // The music takes several seconds to render. It is made when the finale
    // starts (start waits for it), not ahead in the background: on a phone
    // that would cost seconds of work after every change, for a finale most
    // visits never play. prepare() is still there to make it ahead if wanted.
    let scoreKey = "", scoreReady = "", scoreJob = Promise.resolve(), prepTimer = 0;
    const keyOf = (list) => list.map((e) => e.id).join(",");
    function prepareScore(list) {
      const key = keyOf(list);
      if (key === scoreKey) return scoreJob;
      scoreKey = key;
      scoreJob = scoreJob.then(() => {
        if (key !== scoreKey || scoreReady === key) return; // overtaken by newer entries
        plan(list); Score.clear(); scoreReady = "";
        return Score.render().then(() => { scoreReady = key; }, (err) => console.error("finale music", err));
      });
      return scoreJob;
    }
    function prepare() {
      clearTimeout(prepTimer);
      prepTimer = setTimeout(() => {
        if (S.on) return; // never while it plays: that would pull the music from under it
        const list = filmOrder();
        if (list.length) prepareScore(list);
      }, 3000);
    }
    function stop() {
      if (!S.on) return;
      S.on = false;
      cancelAnimationFrame(S.raf);
      window.removeEventListener("resize", onResize);
      if (S.root) { S.root.removeEventListener("mousemove", wake); S.root.remove(); }
      S.root = S.cv = S.c = S.bar = null;
      if (S.ownFs && document.fullscreenElement) document.exitFullscreen().catch(() => {});
      Score.sync(0, false);
      if (carolsWere && musicOn) Music.play();
      carolsWere = false;
    }
    function toggle() {
      if (!S.paused && S.t >= T.OUT) seek(0);
      S.paused = !S.paused; ui();
    }
    // the bar fades while the film plays and the mouse is still
    let idleTimer = 0;
    function wake() {
      if (S.bar) S.bar.style.opacity = "1";
      if (S.root) S.root.style.cursor = "";
      clearTimeout(idleTimer);
      idleTimer = setTimeout(() => { if (!S.paused && S.bar) { S.bar.style.opacity = "0"; S.bar.style.pointerEvents = "none"; if (S.root) S.root.style.cursor = "none"; } }, 1800);
    }
    function showBar() { if (S.bar) { S.bar.style.opacity = "1"; S.bar.style.pointerEvents = ""; } }
    function ui() {
      if (!S.seekBar) return;
      S.seekBar.value = S.t.toFixed(2);
      S.timeSpan.textContent = `${S.t.toFixed(1)} / ${T.OUT.toFixed(1)}`;
      S.playBtn.textContent = S.paused ? (S.t >= T.OUT ? tr("playAgain") : tr("play")) : tr("pause");
      if (!S.paused) { showBar(); wake(); } else showBar();
    }
    let resizeTimer = 0;
    function onResize() { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { if (S.on) seek(S.t); }, 150); }

    function prep(list) {
      if (!particles) buildParticles();
      const N = list.length, rnd = seeded(5);
      const sz = clamp(0.25 - Math.max(0, N - 16) * 0.002, 0.16, 0.25);
      // slots in a shuffled order, so arrivals land all over the tree, not top down
      const slot = list.map((_, i) => i);
      for (let i = slot.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [slot[i], slot[j]] = [slot[j], slot[i]]; }
      S.orns = list.map((e, k) => ({
        e, k, kind: e.kind, col: ENV[cardColor(e)] || ENV["c-paper"], gold: cardColor(e) === "c-berry", snip: e.kind === "card" ? snippet(e) : "",
        ht: Math.sqrt(0.17 * 0.17 + (0.95 * 0.95 - 0.17 * 0.17) * (slot[k] + 0.5) / N), th: slot[k] * 2.399963 + 0.4,
        rel: e.kind === "card" ? sz * 0.92 : sz, img: null, mode: "hidden",
        x: 0, y: 0, z: 0, size: 0, rot: 0, a: 0, ph: rnd() * TAU, side: k % 2 ? 1 : -1, rx: rnd(), ry: rnd(),
      }));
      for (const o of S.orns) if (o.kind === "photo") o.img = filmImgs.get(o.e.id) || null;
      // the opening card: your first card. It lands facing us, a little left
      // of the middle, so it trades spots with the one nearest there.
      const first = S.orns.find((o) => o.kind === "card");
      if (first) {
        first.open = true;
        const want = -0.198 - (0.3 + 0.22 * (T.I0 + 6.85)); // the tree's turn when it lands (it turns at 0.22 until T.SPIN)
        const far = (o) => Math.abs(o.ht - 0.42) + Math.abs(Math.atan2(Math.sin(o.th - want), Math.cos(o.th - want))) * 0.15;
        const near = S.orns.reduce((m, o) => (far(o) < far(m) ? o : m));
        [first.ht, first.th, near.ht, near.th] = [near.ht, near.th, first.ht, first.th];
        if (far(first) > 0.12) { first.ht = 0.42; first.th = want; } // nothing near: take the spot itself
      }
      S.dots = [];
      for (const p of particles) for (let m = 0; m < MULT; m++) {
        S.dots.push({ p, s: p.s * (m ? 0.8 : 1), col: p.col, ph: rnd() * TAU, sp: 1 + rnd() * 2, dl: rnd() * 0.45, sw: (rnd() - 0.5) * 2,
          mode: "tree", x: 0, y: 0, z: 0, a: 0, k: 1, lk: 1, lk0: 1, lk1: 1, litAt: Infinity, boostAt: Infinity, own: 0 });
      }
      // each light belongs to the nearest ornament on the cone, and comes on when that one lands
      const cone = (h, th) => [h * Math.cos(th), h * Math.sin(th), h * 1.4];
      const slots = S.orns.map((o) => cone(o.ht, o.th));
      for (const d of S.dots) {
        const q = cone(d.p.h * (d.p.o || 1), d.p.th);
        let best = 0, bd = Infinity;
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i], dd = (s[0] - q[0]) ** 2 + (s[1] - q[1]) ** 2 + (s[2] - q[2]) ** 2;
          if (dd < bd) { bd = dd; best = i; }
        }
        d.own = best; d.dist = Math.sqrt(bd);
      }
      S.snow = Array.from({ length: 150 }, () => ({ x: rnd(), y: rnd(), r: 0.5 + rnd() * 1.8, v: 0.015 + rnd() * 0.04, ph: rnd() * TAU }));
      S.rot = 0.3; S.grow = 0.74; S.star = 0; S.starV = 0; S.starPop = 0; S.starB = 1; S.starHop = 0; S.starRot = 0; S.starYaw = 0; S.starFloat = 0; S.starOut = 0; S.fstars = [];
      S.fake = { e: { name: "" }, kind: "card", col: ENV["c-gold"], gold: false, mode: "hidden", ht: 0.42, th: 0, rel: S.orns[0].rel, x: 0, y: 0, z: 1, size: 0, rot: 0, a: 0 };
      S.opener = first || S.fake;
      S.openLay = null;
      buildHang();
      for (const d of S.dots) { const o = S.orns[d.own]; d.litAt = o.land + 0.05 + d.dist * 1.4; }
      // melting, from the bottom of the tree up
      const order = S.orns.slice().sort((a, b) => b.ht - a.ht);
      order.forEach((o, i) => { o.goneAt = T.MELT + (i / N) * 1.6; o.flashAt = o.goneAt; });
      for (const d of S.dots) d.boostAt = S.orns[d.own].goneAt;
    }

    // When each ornament is written, sent off and hung: the first few one by
    // one, slowly enough to read, then faster and faster.
    function buildHang() {
      // the opening card has its own scene (step, part 1); it lands at T.I0 + 6.85
      for (const o of S.orns) if (o.open) Object.assign(o, { big: false, tucks: true, sent: true, spawn: T.I0, launch: T.I0 + 4, fly: T.I0 + 6, land: T.I0 + 6.85 });
      const hung = S.orns.filter((o) => !o.open);
      const N = hung.length, slow = Math.min(FULL, N), rest = N - slow;
      const shape = [];
      for (let j = 0; j < rest; j++) shape.push(Math.pow(1 - j / Math.max(1, rest), 1.6) + 0.06);
      const budget = Math.max(2, T.HANG1 - T.HANG0 - slow * 2.3 - 1.6);
      const sum = shape.reduce((a, b) => a + b, 0) || 1;
      let t = T.HANG0;
      hung.forEach((o, i) => {
        o.big = i < slow;
        o.tucks = o.big && o.kind === "card"; // goes into its envelope, like the first one
        o.spawn = t;
        o.hold = o.big ? 2.4 + Math.min(0.9, cardLen(o.e) * 0.005) : lerp(1.1, 0.45, (i - slow) / Math.max(1, rest));
        o.launch = o.spawn + 0.3 + o.hold;
        o.fly = o.launch + (o.tucks ? 0.9 : 0);
        o.land = o.fly + (o.big ? 1.0 : 0.85);
        t += o.big ? 2.3 : (shape[i - slow] / sum) * budget;
      });
      // each part opens with its line below the tree, when its first one is
      // written (the first part: as the pen starts); it stays until the next
      // part's, at most 3.4 s
      S.chapters = CHAPTERS.map(([ch, line]) => {
        const os = S.orns.filter((o) => chapterOf(o.e) === ch);
        return os.length ? { line, t0: Math.min(...os.map((o) => (o.open ? T.I0 + 0.8 : o.spawn))) } : null;
      }).filter(Boolean);
      S.chapters.forEach((p, i) => { p.t1 = Math.min(p.t0 + 3.4, S.chapters[i + 1]?.t0 ?? Infinity); });
    }

    /* --- geometry and motion ------------------------------------------ */
    function geom() {
      const baseY = S.vh * 0.87, treeH = S.vh * 0.74 * S.grow;
      return { cx: S.vw / 2, baseY, apexY: baseY - treeH, treeH, R: treeH * 0.46 };
    }
    // Where a written card appears: beside the tree, and always whole on
    // screen. In a narrow window there is no room beside it, so the card
    // shrinks and keeps to its edge, over the side of the tree.
    function spawnSpot(o, G) {
      const vw = S.vw, vh = S.vh, gap = G.R * 1.15 + vh * 0.03, edge = Math.min(vw * 0.03, vh * 0.04);
      const want = o.big ? vh * (o.kind === "photo" ? 0.3 : 0.42) : vh * lerp(0.24, 0.14, (o.k - FULL) / Math.max(1, S.orns.length - FULL));
      const room = vw / 2 - gap - edge;
      const w = Math.min(want, Math.max(room, vw * (o.big ? 0.44 : 0.3)), vw - 2 * edge);
      o.ww = w;
      if (o.kind === "card") o.lay = o.big ? layFull(o, w) : laySnip(o, w);
      const h = o.kind === "card" ? o.lay.h : w * (o.big ? 1.42 : 1.18);
      if (o.tucks) { o.ew = w * 0.5; o.eoy = h / 2 - o.ew * 0.68 * 0.3; } // its envelope, behind the card's foot
      const inner = G.cx + o.side * gap, outer = o.side > 0 ? vw - edge : edge;
      const lo = Math.min(inner, outer) + w / 2, hi = Math.max(inner, outer) - w / 2;
      const ylo = h / 2 + vh * 0.04, yhi = vh - h / 2 - vh * 0.04;
      const at = (rx, ry) => [hi > lo ? lerp(lo, hi, rx) : o.side > 0 ? vw - edge - w / 2 : edge + w / 2,
        ylo < yhi ? clamp(lerp(vh * 0.2, vh * 0.8, ry), ylo, yhi) : vh / 2];
      if (o.big) [o.sx, o.sy] = at(0.5, 0.42);
      else {
        // the spot, of a dozen tries, that overlaps least with those still on screen
        const near = S.orns.filter((q) => q !== o && q.box && q.side === o.side && S.t < (q.tucks ? q.fly : q.launch + 0.3));
        let best = null, bo = Infinity;
        for (let i = 0; i < 12 && bo > 0; i++) {
          const [x, y] = i ? at(S.rnd(), S.rnd()) : at(o.rx, o.ry);
          let ov = 0;
          for (const q of near) {
            const ox = Math.min(x + w / 2, q.box[2]) - Math.max(x - w / 2, q.box[0]), oy = Math.min(y + h / 2, q.box[3]) - Math.max(y - h / 2, q.box[1]);
            if (ox > 0 && oy > 0) ov += ox * oy;
          }
          if (ov < bo) { bo = ov; best = [x, y]; }
        }
        [o.sx, o.sy] = best;
      }
      o.box = [o.sx - w / 2, o.sy - h / 2, o.sx + w / 2, o.sy + h / 2];
    }
    // a card's own words, every part it has, sized to fit
    function layFull(o, w) {
      const c = S.c, e = o.e, pad = w * 0.08, bw = w - 2 * pad, maxH = S.vh * 0.84;
      const parts = [[tr("memoryLabel").toUpperCase(), e.memory], [tr("hopeLabel").toUpperCase(), e.hope],
        [e.thanksTo ? tr("thankYouTo", { name: e.thanksTo }).toUpperCase() : "", e.thanksWhy]].filter(([lab, b]) => lab || (b || "").trim());
      let fs = w * 0.075, lay;
      for (;;) {
        const bodyF = `600 ${fs}px Caveat, ${HAND_CJK}, cursive`, labF = `600 ${Math.max(9, fs * 0.42)}px Figtree, ${SANS_CJK}, sans-serif`, lh = fs * 1.12;
        const blocks = parts.map(([lab, b]) => ({ lab, lines: (b || "").trim() ? wrap(c, (b || "").trim().replace(/\s+/g, " "), bodyF, bw) : [] }));
        let h = pad * 1.2 + fs * 1.4; // top, and the signature
        for (const b of blocks) h += (b.lab ? fs * 0.75 : 0) + b.lines.length * lh + fs * 0.45;
        lay = { h, blocks, bodyF, labF, lh, fs, pad };
        if (h <= maxH || fs <= w * 0.045) break;
        fs *= 0.92;
      }
      // still too long at the smallest size: cut the longest part, with "…"
      while (lay.h > maxH) {
        const b = lay.blocks.reduce((m, x) => (x.lines.length > m.lines.length ? x : m));
        if (b.lines.length <= 1) break;
        b.lines.pop();
        b.lines[b.lines.length - 1] = cutEnd(b.lines[b.lines.length - 1]);
        lay.h -= lay.lh;
      }
      return lay;
    }
    // later cards: just a line and the name
    function laySnip(o, w) {
      const fs = w * 0.085, bodyF = `600 ${fs}px Caveat, ${HAND_CJK}, cursive`, lh = w * 0.1;
      const lines = o.snip ? wrap(S.c, "“" + o.snip + "”", bodyF, w * 0.84).slice(0, 4) : [];
      return { lines, bodyF, lh, h: Math.max(w * 0.5, lines.length * lh + w * 0.3) };
    }
    // the opening card: its words in up to three lines, then its signature
    // on the right; each line gets a share of the 2.5 s of writing as long as
    // it is. Kept until the window changes size.
    function openLay(c, cw, f) {
      if (S.openLay && S.openLay.cw === cw) return S.openLay;
      const e = S.opener.e, open = S.opener !== S.fake;
      const words = !open ? TREE_WORDS
        : (e.thanksTo && !e.memory && !e.hope ? tr("thankYouTo", { name: e.thanksTo.trim() }) + (window.I18N.lang === "zh" ? "。" : ". ") : "") + [e.memory, e.hope, e.thanksWhy].find((x) => (x || "").trim()).trim().replace(/\s+/g, " ");
      let lines = wrap(c, words, f, cw * 0.8);
      if (lines.length > 3) { lines = lines.slice(0, 3); lines[2] = cutEnd(lines[2]); }
      const sig = open ? signed(e) : "";
      if (sig) lines.push(sig);
      c.font = f;
      const L = lines.length, gap = 0.2, lh = cw * 0.11, ws = lines.map((ln) => c.measureText(ln).width);
      const total = ws.reduce((a, b) => a + b, 0) || 1, span = 2.5 - gap * (L - 1);
      let at = 1.3;
      const spans = ws.map((w) => { const a = at; at += span * (w / total) + gap; return [a, a + span * (w / total)]; });
      const geo = lines.map((ln, i) => ({ ln, w: ws[i], x0: sig && i === L - 1 ? cw / 2 - cw * 0.1 - ws[i] : -ws[i] / 2, y: (i - (L - 1) / 2) * lh - cw * 0.02 }));
      return (S.openLay = { cw, geo, spans });
    }
    function slotOf(o, G) { return project(o.ht, o.th + S.rot, G, 1.03); }
    function moveOrns(t, G) {
      for (const o of [...S.orns, S.fake]) {
        if (o.mode === "tree") {
          const q = slotOf(o, G);
          o.x = q.x; o.y = q.y; o.z = q.z;
          o.size = o.rel * G.R * (0.8 + 0.2 * (q.z + 1) / 2);
          o.a = 0.32 + 0.68 * (q.z + 1) / 2; o.rot = 0;
        } else if (o.mode === "hang") { // flying from where it was written to its spot on the tree
          const q = slotOf(o, G), e = ease(seg(t, o.t0, o.t1));
          o.x = lerp(o.fx, q.x, e); o.y = lerp(o.fy, q.y, e) - Math.sin(Math.PI * e) * S.vh * 0.08;
          o.size = lerp(o.fs, o.rel * G.R * (0.8 + 0.2 * (q.z + 1) / 2), e);
          // one that didn't go into an envelope takes over from its card as the card goes
          o.a = lerp(1, 0.32 + 0.68 * (q.z + 1) / 2, e) * (o.tucks || o === S.opener ? 1 : seg(t, o.t0 + 0.15, o.t0 + 0.3));
          o.z = lerp(1, q.z, e);
          o.rot = Math.sin(Math.PI * e) * 0.35 * o.side;
          if (e >= 1) { o.mode = "tree"; o.flashAt = o.t1; }
        } else if (o.mode === "wreath") { // out of the burst, into a ring round the words
          const [tx, ty] = wreathSpot(o, t), e = easeOut(seg(t, o.w0, o.w0 + 1.1));
          o.x = lerp(o.fx, tx, e); o.y = lerp(o.fy, ty, e); o.z = 1; o.rot = 0; o.mini = 1;
          o.size = wreathSize() * lerp(0.3, 1, e);
          o.a = seg(t, o.w0, o.w0 + 0.4) * lerp(1, 0.4, seg(t, T.Y26, T.Y26 + 0.8));
          if (o.flashAt == null && e >= 1) o.flashAt = t;
        } else if (o.mode === "home") { // back to its own spot on the tree
          const q = slotOf(o, G), e = ease(seg(t, o.h0, o.h1));
          o.x = lerp(o.fx, q.x, e); o.y = lerp(o.fy, q.y, e) - Math.sin(Math.PI * e) * S.vh * 0.06;
          o.size = lerp(o.fs, o.rel * G.R * (0.8 + 0.2 * (q.z + 1) / 2), e);
          o.mini = 1 - seg(e, 0, 0.4);
          o.a = lerp(o.fa, 0.32 + 0.68 * (q.z + 1) / 2, e); o.z = lerp(1, q.z, e); o.rot = 0;
          if (e >= 1) { o.mode = "tree"; o.mini = 0; o.flashAt = o.h1; }
        }
        if (o.goneAt != null) {
          const g = seg(t, o.goneAt, o.goneAt + 0.45);
          o.shrink = 1 - easeOut(g);
          if (g >= 1) o.mode = "hidden";
        }
      }
    }
    const wreathSize = () => Math.min(S.vh * 0.08, S.vw * 0.065);
    // two rings round the middle, turning opposite ways; in the order they were hung
    function wreathSpot(o, t) {
      const N = S.orns.length, ring = o.k % 2, m = Math.max(1, Math.ceil(N / 2)), j = (o.k - ring) / 2;
      const a = -Math.PI / 2 + ((j + ring * 0.5) / m) * TAU + (t - T.BURST) * 0.05 * (ring ? -1 : 1);
      const rx = S.vw * (ring ? 0.43 : 0.35), ry = S.vh * (ring ? 0.4 : 0.31);
      return [S.vw / 2 + Math.cos(a) * rx, S.vh * 0.47 + Math.sin(a) * ry];
    }
    function moveDots(t, dt, G) {
      for (const d of S.dots) {
        if (d.mode === "tree") {
          const q = project(d.p.h, d.p.th + S.rot, G, d.p.o || 1);
          d.x = q.x; d.y = q.y; d.z = q.z;
        } else if (d.mode === "fly") {
          d.x += d.vx * dt; d.y += d.vy * dt;
          const dr = Math.pow(0.12, dt); d.vx *= dr; d.vy *= dr; d.z = 1;
        } else if (d.mode === "morph") {
          let tx = d.tx, ty = d.ty, tz = 1;
          if (d.home) { const q = project(d.p.h, d.p.th + S.rot, G, d.p.o || 1); tx = q.x; ty = q.y; tz = q.z; }
          const e = ease(seg(t, d.t0 + d.dl, d.t1));
          d.lk = lerp(d.lk0, d.lk1, e);
          const dx = tx - d.fx, dy = ty - d.fy, len = Math.hypot(dx, dy) || 1, curve = Math.sin(Math.PI * e) * len * 0.18 * d.sw;
          d.x = d.fx + dx * e + (-dy / len) * curve; d.y = d.fy + dy * e + (dx / len) * curve;
          d.z = d.home ? lerp(1, tz, e) : 1;
          if (d.home && e >= 1) d.mode = "tree";
        }
      }
    }
    // tg.lk: how bright each light is once there (see lightScale)
    function dotsTo(tg, t0, dur) {
      S.dots.forEach((d, i) => Object.assign(d, { mode: "morph", home: false, fx: d.x, fy: d.y, tx: tg[i][0], ty: tg[i][1], t0, t1: t0 + dur, lk0: d.lk, lk1: tg.lk || 1 }));
    }
    function dotsHome(t0, dur) { for (const d of S.dots) Object.assign(d, { mode: "morph", home: true, fx: d.x, fy: d.y, t0, t1: t0 + dur, lk0: d.lk, lk1: 1 }); }
    // All the lights spell every word, so small words pack them tight and,
    // added together, they blow out to white and fill the letters' holes.
    // Lights packed tighter than in "2026" get smaller and dimmer to match.
    function lightScale(spots) {
      const u = S.vh / 540, dens = (S.dots.length * u * u) / (Math.max(1, spots) * 4); // lights per unit², a spot is 2×2 px
      return cl(Math.sqrt(0.07 / dens), 0.45, 1);
    }
    function dotsBurst(cx, cy) {
      const vmax = Math.max(S.vw, S.vh);
      for (const d of S.dots) {
        const a = Math.atan2(d.y - cy, d.x - cx) + (S.rnd() - 0.5) * 0.6, sp = (0.5 + S.rnd()) * vmax * 1.2;
        Object.assign(d, { mode: "fly", vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - S.vh * 0.15 });
      }
    }

    // Light positions from a drawing: draw on a hidden canvas, pick lit pixels (shuffled).
    function pix(draw) {
      const vw = Math.round(S.vw), vh = Math.round(S.vh);
      const cv = document.createElement("canvas"); cv.width = vw; cv.height = vh;
      const g = cv.getContext("2d");
      g.fillStyle = "#fff"; g.textBaseline = "middle";
      draw(g);
      const data = g.getImageData(0, 0, vw, vh).data, out = [];
      for (let yy = 0; yy < vh; yy += 2) for (let xx = 0; xx < vw; xx += 2) if (data[(yy * vw + xx) * 4 + 3] > 140) out.push([xx, yy]);
      const rnd = seeded(out.length + 7);
      for (let i = out.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [out[i], out[j]] = [out[j], out[i]]; }
      return out;
    }
    const jit = (p) => [p[0] + (S.rnd() - 0.5) * 1.5, p[1] + (S.rnd() - 0.5) * 1.5];
    const pickAt = (arr, i) => arr[i % Math.max(1, arr.length)] || [S.vw / 2, S.vh / 2];
    const font7 = (px) => `700 ${px}px Fraunces, Georgia, ${SERIF_CJK}, serif`;
    function textTargets(spec) {
      const vw = S.vw, vh = S.vh, g = S.c;
      const maxW = (spec.maxW || 0.8) * vw, maxH = (spec.maxH || 0.5) * vh;
      let base = vh * 0.3;
      const fits = (b) => {
        g.font = font7(b);
        return spec.lines.every((ln) => g.measureText(ln).width <= maxW) && spec.lines.length * b * 1.12 <= maxH;
      };
      while (!fits(base) && base > 10) base *= 0.95;
      const cand = pix((g) => {
        g.textAlign = "center"; g.font = font7(base);
        let y = (spec.cy || 0.45) * vh - (spec.lines.length * base * 1.12) / 2;
        for (const ln of spec.lines) { g.fillText(ln, vw / 2, y + base * 0.56); y += base * 1.12; }
      });
      const out = S.dots.map((_, i) => jit(pickAt(cand, i)));
      out.lk = lightScale(cand.length);
      return out;
    }
    // "2026" in light, and the same with a 7: only the last digit's lights differ
    function yearTargets() {
      const vw = S.vw, vh = S.vh, n = S.dots.length, g = S.c;
      let px = vh * 0.4;
      g.font = font7(px);
      const w0 = g.measureText("2026").width;
      if (w0 > vw * 0.56) px *= (vw * 0.56) / w0;
      g.font = font7(px);
      const w = g.measureText("2026").width, head = g.measureText("202").width, x0 = vw / 2 - w / 2, y = vh * 0.42;
      const at = (str, x) => pix((g) => { g.font = font7(px); g.textAlign = "left"; g.fillText(str, x, y); });
      const A = at("202", x0), B6 = at("6", x0 + head), B7 = at("7", x0 + head);
      const nA = Math.round((n * A.length) / Math.max(1, A.length + B6.length));
      const a = [], b = [];
      for (let i = 0; i < n; i++) {
        const p = jit(i < nA ? pickAt(A, i) : pickAt(B6, i - nA));
        a.push(p); b.push(i < nA ? p : jit(pickAt(B7, i - nA)));
      }
      a.lk = b.lk = lightScale(A.length + B6.length);
      return { a, b, nA, under: y + px * 0.5 + vh * 0.07 };
    }

    /* --- drawing ------------------------------------------------------ */
    function text(c, str, x, y, font, color, a, glow = 0, align = "center") {
      if (a <= 0.01) return;
      c.save();
      c.globalAlpha = cl(a * c.globalAlpha); c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle";
      if (glow) { c.shadowColor = "rgba(255,200,120,.7)"; c.shadowBlur = glow; }
      c.fillText(str, x, y);
      c.restore();
    }
    // Breaks at spaces, and between any two Chinese or Japanese characters
    // (which have no spaces between them).
    const CJK = /[⺀-鿿豈-﫿＀-￯]/;
    // the end of a line that goes on: a word (or a character) less, and "…"
    const cutEnd = (ln) => (CJK.test(ln.slice(-1)) ? ln.slice(0, -1) + "…" : ln.replace(/\s*\S*$/, "") + " …");
    function wrap(c, str, font, maxW) {
      c.font = font;
      const out = [];
      let line = "";
      for (const w of str.match(/[⺀-鿿豈-﫿＀-￯]|[^\s⺀-鿿豈-﫿＀-￯]+/g) || []) {
        const tryL = !line ? w : CJK.test(w) || CJK.test(line.slice(-1)) ? line + w : line + " " + w;
        if (c.measureText(tryL).width > maxW && line) { out.push(line); line = w; } else line = tryL;
      }
      if (line) out.push(line);
      return out;
    }
    // A thick wax seal, as on the page (.fe-seal): a blob of wax squeezed out a
    // little unevenly, a pressed disc in the middle with the writer's initial
    // standing up in it, a shine on the rim and its shadow on the paper.
    // Drawn once per colour and letter into a texture.
    const WAX = { red: ["#ef7a6e", "#c4473e", "#7e231d", "#ffe3dc"], gold: ["#f6dc96", "#c9a14a", "#7a5a1a", "#5a3f10"] };
    const waxTex = new Map();
    function waxImg(gold, letter) {
      const key = (gold ? "g" : "r") + letter;
      if (waxTex.has(key)) return waxTex.get(key);
      const N = 256, cv = document.createElement("canvas"); cv.width = cv.height = N;
      const g = cv.getContext("2d"), m = N / 2, R = N * 0.36, [hi, mid, lo, ink] = gold ? WAX.gold : WAX.red;
      let seed = 7; for (const ch of key) seed = seed * 31 + ch.charCodeAt(0);
      const rnd = seeded(seed);
      // the blob: a circle pushed out in a few soft lobes where the wax spread
      const lobes = Array.from({ length: 7 }, () => [rnd() * TAU, 0.03 + rnd() * 0.07, 0.35 + rnd() * 0.5]);
      const blob = new Path2D();
      for (let i = 0; i <= 96; i++) {
        const a = (i / 96) * TAU;
        let r = 1;
        for (const [la, amp, wd] of lobes) { const d = Math.atan2(Math.sin(a - la), Math.cos(a - la)); r += amp * Math.exp(-(d * d) / (wd * wd)); }
        r += Math.sin(a * 11 + seed) * 0.008;
        const x = m + Math.cos(a) * R * r, y = m + Math.sin(a) * R * r;
        i ? blob.lineTo(x, y) : blob.moveTo(x, y);
      }
      blob.closePath();
      g.save(); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = N * 0.05; g.shadowOffsetY = N * 0.025;
      g.fillStyle = mid; g.fill(blob); g.restore();
      let gr = g.createRadialGradient(m - R * 0.4, m - R * 0.45, 0, m, m, R * 1.15);
      gr.addColorStop(0, hi); gr.addColorStop(0.5, mid); gr.addColorStop(1, lo);
      g.fillStyle = gr; g.fill(blob);
      // the pressed disc: its wall in shadow at the top left, catching light at the bottom right
      const r2 = R * 0.7;
      gr = g.createLinearGradient(m - r2, m - r2, m + r2, m + r2);
      gr.addColorStop(0, "rgba(0,0,0,.42)"); gr.addColorStop(0.5, "rgba(0,0,0,.05)"); gr.addColorStop(1, "rgba(255,255,255,.35)");
      g.lineWidth = N * 0.028; g.strokeStyle = gr; g.beginPath(); g.arc(m, m, r2, 0, TAU); g.stroke();
      gr = g.createRadialGradient(m + r2 * 0.3, m + r2 * 0.35, 0, m, m, r2);
      gr.addColorStop(0, "rgba(0,0,0,0)"); gr.addColorStop(1, "rgba(0,0,0,.18)");
      g.fillStyle = gr; g.beginPath(); g.arc(m, m, r2 - N * 0.014, 0, TAU); g.fill();
      // the initial, raised: a dark edge below right, a light edge above left
      g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 ${N * 0.3}px Fraunces, Georgia, ${SERIF_CJK}, serif`;
      const ly = m + N * 0.012;
      g.fillStyle = "rgba(0,0,0,.45)"; g.fillText(letter, m + N * 0.01, ly + N * 0.012);
      g.fillStyle = "rgba(255,255,255,.4)"; g.fillText(letter, m - N * 0.008, ly - N * 0.01);
      g.fillStyle = mid; g.fillText(letter, m, ly);
      g.globalAlpha = 0.55; g.fillStyle = ink; g.fillText(letter, m, ly); g.globalAlpha = 1;
      // the shine on the rim, and a fine grain so it reads as wax, not plastic
      g.save(); g.clip(blob);
      gr = g.createRadialGradient(m - R * 0.55, m - R * 0.6, 0, m - R * 0.55, m - R * 0.6, R * 0.5);
      gr.addColorStop(0, "rgba(255,255,255,.55)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = gr; g.fillRect(0, 0, N, N);
      for (let i = 0; i < 500; i++) {
        g.fillStyle = rnd() < 0.5 ? "rgba(0,0,0,.08)" : "rgba(255,255,255,.07)";
        g.fillRect(rnd() * N, rnd() * N, 1 + rnd() * 2, 1 + rnd() * 2);
      }
      g.restore();
      waxTex.set(key, cv);
      return cv;
    }
    // p 0→1: the seal comes down big (as on the page, from 2.6×), lands, and the wax squashes a little
    function seal(c, x, y, size, gold, letter, p = 1) {
      if (p <= 0.01) return;
      const k1 = seg(p, 0, 0.6), k2 = seg(p, 0.6, 1);
      const sc = size * (k1 < 1 ? lerp(2.6, 1, k1 * k1) : 1 + 0.12 * Math.sin(Math.PI * k2));
      c.save(); c.translate(x, y); c.rotate(-0.12);
      c.globalAlpha *= cl(p * 3);
      c.drawImage(waxImg(gold, letter), -sc / 2, -sc / 2, sc, sc);
      c.restore();
    }
    // the envelope's back: square across the top (where the flap folds over),
    // rounded at the bottom
    const envRect = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, [0, 0, r, r]); };
    const initial = (name) => ((name || "").trim()[0] || "✦").toUpperCase();
    function envelope(c, w, col, gold, sealK = 1, letter = "✦") {
      const h = w * 0.68, r = w * 0.05, top = -h / 2;
      c.fillStyle = "rgba(0,0,0,.35)"; envRect(c, -w / 2 + w * 0.03, top + w * 0.05, w, h, r); c.fill();
      c.fillStyle = col; envRect(c, -w / 2, top, w, h, r); c.fill();
      c.fillStyle = "rgba(0,0,0,.15)"; c.beginPath(); c.moveTo(-w / 2, top); c.lineTo(w / 2, top); c.lineTo(0, top + h * 0.62); c.closePath(); c.fill();
      c.strokeStyle = "rgba(255,255,255,.14)"; c.lineWidth = Math.max(0.5, w * 0.006); // the fold
      c.beginPath(); c.moveTo(-w / 2, top); c.lineTo(w / 2, top); c.stroke();
      seal(c, 0, top + h * 0.62, w * 0.42, gold, letter, sealK);
    }
    // A card going into its envelope, drawn round the envelope's centre, k 0→1:
    // the envelope rises in behind it, the card shrinks over the opening,
    // slides in, the flap shuts and the seal goes on. drawCard draws the card
    // (w×h) centred on 0,0; (dx, dy) is where that centre starts.
    function tuck(c, k, ew, col, gold, w, h, dx, dy, drawCard, letter) {
      if (k >= 0.86) { envelope(c, ew, col, gold, seg(k, 0.86, 1), letter); return; }
      const eh = ew * 0.68, top = -eh / 2, r = ew * 0.05;
      const rise = easeOut(seg(k, 0, 0.25)), kS = ease(seg(k, 0.15, 0.45)), kI = ease(seg(k, 0.45, 0.68)), f = lerp(-1, 1, ease(seg(k, 0.68, 0.86)));
      const sIn = Math.min((ew * 0.86) / w, (eh * 0.86) / h), s = lerp(1, sIn, kS);
      const yAbove = top - (h * sIn) / 2, yIn = eh / 2 - eh * 0.05 - (h * sIn) / 2;
      const x = lerp(dx, 0, kS), y = kI > 0 ? lerp(yAbove, yIn, kI) : lerp(dy, yAbove, kS);
      const back = new Path2D(); back.roundRect(-ew / 2, top, ew, eh, [0, 0, r, r]);
      const ga = c.globalAlpha;
      const env = (fn) => { c.save(); c.globalAlpha = ga * rise; c.translate(0, (1 - rise) * eh * 0.5); fn(); c.restore(); };
      const flap = (shade) => {
        c.beginPath(); c.moveTo(-ew / 2, top); c.lineTo(ew / 2, top); c.lineTo(0, top + f * eh * 0.62); c.closePath();
        c.fillStyle = col; c.fill(); c.fillStyle = `rgba(0,0,0,${shade})`; c.fill();
        c.strokeStyle = "rgba(0,0,0,.18)"; c.lineWidth = Math.max(1, ew * 0.006); // the fold
        c.beginPath(); c.moveTo(-ew / 2, top); c.lineTo(ew / 2, top); c.stroke();
      };
      const front = () => {
        c.save(); c.clip(back);
        c.beginPath(); c.moveTo(-ew / 2, top); c.lineTo(0, top + eh * 0.42); c.lineTo(ew / 2, top); c.lineTo(ew / 2, eh / 2); c.lineTo(-ew / 2, eh / 2); c.closePath();
        c.fillStyle = col; c.fill();
        c.strokeStyle = "rgba(0,0,0,.12)"; c.lineWidth = Math.max(1, ew * 0.006);
        c.beginPath(); c.moveTo(-ew / 2, top); c.lineTo(0, top + eh * 0.42); c.lineTo(ew / 2, top); c.stroke();
        c.restore();
      };
      env(() => {
        c.save(); c.translate(ew * 0.03, ew * 0.05); c.fillStyle = "rgba(0,0,0,.35)"; c.fill(back); c.restore();
        c.fillStyle = col; c.fill(back); c.fillStyle = "rgba(0,0,0,.3)"; c.fill(back); // its inside
        if (f <= 0) flap(0.22);
        if (kI <= 0) front();
      });
      c.save();
      if (kI > 0) { c.beginPath(); c.rect(-ew / 2, -S.vh * 4, ew, S.vh * 4 + eh / 2); c.clip(); }
      c.translate(x, y); c.scale(s, s); drawCard(c);
      c.restore();
      if (kI > 0) env(() => { front(); if (f > 0) flap(0.15); });
    }
    function polaroid(c, w, img) {
      const h = w * 1.18, p = w * 0.07;
      c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(-w / 2 + w * 0.03, -h / 2 + w * 0.05, w, h);
      c.fillStyle = "#fbf8f2"; c.fillRect(-w / 2, -h / 2, w, h);
      if (img) c.drawImage(img, -w / 2 + p, -h / 2 + p, w - 2 * p, w - 2 * p);
      else { c.fillStyle = "#7d8a99"; c.fillRect(-w / 2 + p, -h / 2 + p, w - 2 * p, w - 2 * p); }
      return h;
    }
    // the star on top, as on the "lights" tree (index.html .star-lt): a star
    // drawn in light, an outline with a smaller one inside, a bead of light at
    // each point. There from the start but unlit (a faint outline), and lit
    // when the light has run up the tree. S.starV is how much of it shows,
    // S.star how lit it is, S.starPop the flash as it catches.
    const STAR_PTS = "50,8 62.34,35.01 91.85,38.4 69.97,58.49 75.86,87.6 50,73 24.14,87.6 30.03,58.49 8.15,38.4 37.66,35.01".split(" ").map((p) => p.split(",").map(Number));
    const STAR_PATH = new Path2D("M" + STAR_PTS.map((p) => p.join(" ")).join(" L") + " Z");
    function drawStar(c, G, t) {
      if (S.starV <= 0.01) return;
      const base = G.R * 0.42, size = base * S.starB * (1 + S.starOut), k = S.star, sc = size / 100;
      const cx = G.cx, cy = G.apexY - base * 0.3 - S.starOut * S.vh * 0.35 + (S.starHop + S.starFloat) * base; // its middle a little above the tip, as on the page
      // turning with the tree about its upright: seen edge on it narrows, and its back is a shade darker
      const yc = Math.cos(S.starYaw), face = Math.max(Math.abs(yc), 0.06), backK = yc < 0 ? 0.75 : 1;
      c.save(); c.translate(cx, cy); c.rotate(S.starRot); c.scale(sc * face, sc); c.translate(-50, -52);
      c.lineJoin = "round";
      // unlit: a faint outline in the dark
      c.globalAlpha = cl(S.starV * (1 - k) * 0.35);
      c.strokeStyle = "rgba(255,230,180,.45)"; c.lineWidth = 1.8; c.stroke(STAR_PATH);
      if (k > 0.01) {
        const fl = 0.85 + 0.15 * Math.sin(t * TAU / 2.6); // the page's flicker
        c.globalAlpha = cl(S.starV * k);
        c.shadowColor = "rgba(255,200,100,.8)"; c.shadowBlur = (9 + 7 * (1 - fl)) * sc * 3;
        c.fillStyle = "rgba(255,214,140,.16)"; c.fill(STAR_PATH);
        c.strokeStyle = "#fff3d2"; c.lineWidth = 3.4; c.stroke(STAR_PATH);
        c.shadowBlur = 3 * sc * 4; c.shadowColor = "#ffd98a";
        c.save(); c.translate(50, 52); c.scale(0.5, 0.5); c.translate(-50, -52);
        c.globalAlpha = cl(S.starV * k * 0.8); c.strokeStyle = "#ffe3a0"; c.lineWidth = 1.6; c.stroke(STAR_PATH);
        c.restore();
        c.globalAlpha = cl(S.starV * k * backK); c.fillStyle = "#fffaf0";
        STAR_PTS.forEach(([x, y], i) => { c.beginPath(); c.arc(x, y, i % 2 ? 2 : 3.2, 0, TAU); c.fill(); });
        c.beginPath(); c.arc(50, 52, 4, 0, TAU); c.fill();
      }
      c.restore();
      if (k > 0.01) { // its halo, breathing, and a flash as it catches
        const hr = size * 1.2 * (1 + 0.06 * Math.sin(t * TAU / 3.6)) + size * 0.9 * S.starPop;
        c.save(); c.globalCompositeOperation = "lighter";
        c.globalAlpha = cl(S.starV * k * 0.38 + S.starPop * 0.15);
        c.drawImage(sprite(WARM), cx - hr, cy - hr, hr * 2, hr * 2);
        if (S.starPop > 0.01) { const fr = size * 1.5 * S.starPop; c.globalAlpha = cl(S.starPop * 0.4); c.drawImage(flare(GOLD), cx - fr, cy - fr, fr * 2, fr * 2); }
        c.restore();
      }
    }
    // style.css @keyframes star-hop, each step eased like --ease-out:
    // [time, translateY as a share of the star's size, turn, scale]
    const HOP = [[0, 0, 0, 1], [0.35, -0.18, 160, 1.15], [0.7, 0.03, 340, 0.95], [1, 0, 360, 1]];
    function starHop(x) {
      if (x <= 0 || x >= 1) return [0, 0, 1];
      const i = HOP.findIndex((k) => k[0] > x) - 1, a = HOP[i], b = HOP[i + 1], e = easeOut((x - a[0]) / (b[0] - a[0]));
      return [lerp(a[1], b[1], e), (lerp(a[2], b[2], e) * Math.PI) / 180, lerp(a[3], b[3], e)];
    }
    const FSTARS = 7, WAVE_UP = 0.8; // little stars off the star; how long the wave takes to run up
    function drawFstars(c, back) {
      for (const f of S.fstars) {
        if (f.back !== back || f.a <= 0.01) continue;
        const a = f.a * (back ? 0.55 : 1), sc = (f.r * 2) / 100;
        c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = cl(a * 0.7);
        c.drawImage(sprite(WARM), f.x - f.r * 2.2, f.y - f.r * 2.2, f.r * 4.4, f.r * 4.4);
        c.globalCompositeOperation = "source-over"; c.globalAlpha = cl(a);
        c.translate(f.x, f.y); c.rotate(f.rot); c.scale(sc, sc); c.translate(-50, -52);
        const g = c.createLinearGradient(0, 0, 100, 100);
        g.addColorStop(0, "#ffe98f"); g.addColorStop(0.55, "#ffcf4a"); g.addColorStop(1, "#f2a92a");
        c.fillStyle = g; c.fill(STAR_PATH); c.lineJoin = "round"; c.strokeStyle = "#fff3d2"; c.lineWidth = 5; c.stroke(STAR_PATH);
        c.restore();
      }
    }
    function flash(c, o) { // a short burst of light, as it lands or melts
      if (o.flashAt == null) return;
      const e = Math.sin(Math.PI * seg(S.t, o.flashAt, o.flashAt + 0.6));
      if (e <= 0.01) return;
      c.save(); c.globalCompositeOperation = "lighter"; c.globalAlpha = e * 0.9;
      const r = Math.max(o.size, S.vh * 0.03) * 1.1;
      c.drawImage(flare(GOLD), o.x - r, o.y - r, r * 2, r * 2);
      c.restore();
    }
    function drawOrn(c, o) {
      const w = o.size * (o.shrink ?? 1), mini = o.mini || 0;
      if (w >= 0.5 && o.a > 0.01) {
        c.save();
        c.translate(o.x, o.y); c.rotate(o.rot || 0);
        if (mini > 0) { c.globalAlpha = cl(o.a * mini); drawMini(c, o, w); }
        if (mini < 1) { c.globalAlpha = cl(o.a * (1 - mini)); if (o.kind === "photo") polaroid(c, w, o.img); else envelope(c, w, o.col, o.gold, 1, initial(o.e.name)); }
        c.restore();
      }
      flash(c, o);
    }
    // in the wreath: a little card, or a polaroid with a word below. Not your
    // name (it would be the same on every one): who a thank-you is for, the
    // date a memory or photo has, or "2027" on a hope.
    const miniLabel = (e) => (e.kind === "card" && cardType(e) === "thanks" && e.thanksTo ? e.thanksTo.trim()
      : e.kind === "card" && cardType(e) === "hope" ? "2027" : fmtDate(e.date));
    function drawMini(c, o, w) {
      const nm = miniLabel(o.e);
      if (o.kind === "photo") {
        const h = polaroid(c, w * 0.82, o.img), px = fit(c, nm, `600 PXpx Caveat, ${HAND_CJK}, cursive`, w * 0.26, w * 1.3);
        text(c, nm, 0, h / 2 + px * 0.65, `600 ${px}px Caveat, ${HAND_CJK}, cursive`, "#ffe9c9", 1);
      } else {
        const h = w * 0.66, r = w * 0.06;
        c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.roundRect(-w / 2 + w * 0.03, -h / 2 + w * 0.05, w, h, r); c.fill();
        c.save(); c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, r); c.clip();
        c.fillStyle = "#f8f0e3"; c.fillRect(-w / 2, -h / 2, w, h);
        c.fillStyle = o.col; c.fillRect(-w / 2, -h / 2, w, h * 0.12);
        c.restore();
        const px = fit(c, nm, `600 PXpx Caveat, ${HAND_CJK}, cursive`, w * 0.28, w * 0.86);
        text(c, nm, 0, h * 0.06, `600 ${px}px Caveat, ${HAND_CJK}, cursive`, "#8e2a24", 1);
      }
    }
    // a card or photo as it is written, beside the tree
    function photoBody(c, o, w) {
      const cap = o.big ? short(o.e.caption || "", 80) : "";
      const capLines = cap ? wrap(c, cap, `600 ${w * 0.075}px Caveat, ${HAND_CJK}, cursive`, w * 0.86).slice(0, 2) : [];
      const p = w * 0.07, h = w + p + w * 0.14 + capLines.length * w * 0.085;
      c.fillStyle = "rgba(0,0,0,.35)"; c.fillRect(-w / 2 + w * 0.03, -h / 2 + w * 0.05, w, h);
      c.fillStyle = "#fbf8f2"; c.fillRect(-w / 2, -h / 2, w, h);
      if (o.img) c.drawImage(o.img, -w / 2 + p, -h / 2 + p, w - 2 * p, w - 2 * p);
      else { c.fillStyle = "#7d8a99"; c.fillRect(-w / 2 + p, -h / 2 + p, w - 2 * p, w - 2 * p); }
      let y = -h / 2 + w - p + w * 0.06;
      for (const ln of capLines) { text(c, ln, 0, y, `600 ${w * 0.075}px Caveat, ${HAND_CJK}, cursive`, "#2d2620", 1); y += w * 0.085; }
      // signed in hand, like the cards
      const sig = signed(o.e), sf = fit(c, sig, `600 PXpx Caveat, ${HAND_CJK}, cursive`, w * 0.09, w * 0.84);
      text(c, sig, w * 0.42, h / 2 - w * 0.065, `600 ${sf}px Caveat, ${HAND_CJK}, cursive`, "#8e2a24", 1, 0, "right");
    }
    function cardBody(c, o, w) {
      const L = o.lay, h = L.h;
      c.fillStyle = "rgba(0,0,0,.35)"; c.beginPath(); c.roundRect(-w / 2 + 5, -h / 2 + 8, w, h, w * 0.03); c.fill();
      c.fillStyle = "#f8f0e3"; c.beginPath(); c.roundRect(-w / 2, -h / 2, w, h, w * 0.03); c.fill();
      c.fillStyle = o.col; c.fillRect(-w / 2, -h / 2, w, w * 0.025);
      if (o.big) {
        let y = -h / 2 + L.pad;
        for (const b of L.blocks) {
          if (b.lab) { text(c, b.lab, -w / 2 + L.pad, y + L.fs * 0.3, L.labF, "#a8352d", 1, 0, "left"); y += L.fs * 0.75; }
          for (const ln of b.lines) { text(c, ln, -w / 2 + L.pad, y + L.lh / 2, L.bodyF, "#2d2620", 1, 0, "left"); y += L.lh; }
          y += L.fs * 0.45;
        }
        text(c, signed(o.e), w / 2 - L.pad, h / 2 - L.pad * 0.5 - L.fs * 0.55, `600 ${L.fs * 1.1}px Caveat, ${HAND_CJK}, cursive`, "#8e2a24", 1, 0, "right");
      } else {
        L.lines.forEach((ln, i) => text(c, ln, -w * 0.42, -h / 2 + w * 0.13 + i * L.lh + L.lh / 2, L.bodyF, "#2d2620", 1, 0, "left"));
        text(c, signed(o.e), w * 0.42, h / 2 - w * 0.09, `600 ${w * 0.08}px Caveat, ${HAND_CJK}, cursive`, "#8e2a24", 1, 0, "right");
      }
    }
    function drawWritten(c, o, t) {
      const inK = easeOut(seg(t, o.spawn, o.spawn + 0.3));
      if (inK <= 0) return;
      const w = o.ww, sc = lerp(0.85, 1, inK);
      if (o.tucks) {
        if (t >= o.fly) return;
        c.save();
        c.translate(o.sx, o.sy + (1 - inK) * S.vh * 0.03); c.globalAlpha = inK;
        if (t < o.launch) { c.scale(sc, sc); cardBody(c, o, w); }
        else { c.translate(0, o.eoy); tuck(c, seg(t, o.launch, o.fly), o.ew, o.col, o.gold, w, o.lay.h, 0, -o.eoy, (c) => cardBody(c, o, w), initial(o.e.name)); }
        c.restore();
        return;
      }
      const outK = ease(seg(t, o.launch, o.launch + 0.3));
      if (outK >= 1) return;
      const s = sc * lerp(1, (o.kind === "photo" ? 0.45 : 0.4) * 0.9, outK);
      c.save();
      c.translate(o.sx, o.sy + (1 - inK) * S.vh * 0.03); c.scale(s, s); c.rotate(o.side * 0.02);
      c.globalAlpha = inK * (1 - seg(t, o.launch + 0.18, o.launch + 0.3));
      if (o.kind === "photo") photoBody(c, o, w); else cardBody(c, o, w);
      c.restore();
    }
    // a fountain pen, nib at (0,0), barrel up and to the right
    function drawPen(c, x, y, L, a) {
      if (a <= 0.01) return;
      c.save();
      c.globalAlpha = cl(a);
      c.translate(x, y);
      c.rotate(-0.95);
      const r = L * 0.034;
      c.fillStyle = "rgba(0,0,0,.16)"; c.beginPath(); c.roundRect(L * 0.16, r * 1.6, L * 0.84, r * 2, r); c.fill(); // its shadow on the paper
      c.fillStyle = "#d9b25a"; c.beginPath(); c.moveTo(0, 0); c.lineTo(L * 0.13, -r * 0.9); c.lineTo(L * 0.13, r * 0.9); c.closePath(); c.fill();
      c.strokeStyle = "#7a5a1c"; c.lineWidth = Math.max(1, L * 0.004); c.beginPath(); c.moveTo(L * 0.02, 0); c.lineTo(L * 0.11, 0); c.stroke();
      c.fillStyle = "#2a2f3a"; c.beginPath(); c.roundRect(L * 0.12, -r, L * 0.16, r * 2, r * 0.4); c.fill();
      c.fillStyle = "#e0bd6a"; c.fillRect(L * 0.28, -r * 1.05, L * 0.025, r * 2.1);
      const g = c.createLinearGradient(0, -r * 1.1, 0, r * 1.1);
      g.addColorStop(0, "#4a5468"); g.addColorStop(0.35, "#1c2230"); g.addColorStop(1, "#0f131c");
      c.fillStyle = g; c.beginPath(); c.roundRect(L * 0.305, -r * 1.1, L * 0.695, r * 2.2, r * 1.1); c.fill();
      c.fillStyle = "#e0bd6a"; c.beginPath(); c.roundRect(L * 0.62, -r * 1.5, L * 0.3, r * 0.45, r * 0.2); c.fill();
      c.restore();
    }
    // the largest size up to px at which str fits maxW
    const fit = (c, str, font, px, maxW) => { c.font = font.replace("PX", px); const w = c.measureText(str).width; return w > maxW ? px * maxW / w : px; };

    function render() {
      const c = S.c, vw = S.vw, vh = S.vh, t = S.t, G = geom();
      c.setTransform(S.dpr, 0, 0, S.dpr, 0, 0);
      const bg = c.createLinearGradient(0, 0, 0, vh);
      bg.addColorStop(0, "#0b1426"); bg.addColorStop(1, "#04070f");
      c.fillStyle = bg; c.fillRect(0, 0, vw, vh);
      const glow = c.createRadialGradient(G.cx, G.baseY, 0, G.cx, G.baseY, G.R * 1.6);
      glow.addColorStop(0, "rgba(255,190,110,.07)"); glow.addColorStop(1, "rgba(255,190,110,0)");
      c.fillStyle = glow; c.fillRect(0, 0, vw, vh);
      c.fillStyle = "#fff";
      for (const f of S.snow) { c.globalAlpha = 0.35 + 0.3 * (f.r / 2.3); c.beginPath(); c.arc(f.x * vw, f.y * vh, f.r * vh / 900, 0, TAU); c.fill(); }
      c.globalAlpha = 1;
      const os = [...S.orns, S.fake].filter((o) => o.mode !== "hidden").sort((a, b) => a.z - b.z);
      for (const o of os) if (o.z < 0) drawOrn(c, o);
      drawFstars(c, true);
      c.globalCompositeOperation = "lighter";
      const unit = vh / 540;
      for (const d of S.dots) {
        if (d.a <= 0.01) continue;
        const depth = 0.34 + 0.86 * (d.z + 1) / 2, tw = 0.72 + 0.28 * Math.sin(t * d.sp + d.ph);
        const size = d.s * unit * d.k * (0.3 + 0.7 * d.lk) * (0.75 + 0.25 * (d.z + 1) / 2);
        c.globalAlpha = cl(d.a * depth * tw * (0.5 + 0.5 * d.lk)); // smaller, and a little dimmer
        c.drawImage(sprite(d.col), d.x - size * 3.2, d.y - size * 3.2, size * 6.4, size * 6.4);
      }
      c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
      drawStar(c, G, t);
      drawFstars(c, false);
      for (const o of os) if (o.z >= 0) drawOrn(c, o);
      for (const fn of S.ov) fn(c);
    }

    /* --- the script ---------------------------------------------------- */
    function step(t, dt) {
      const vw = S.vw, vh = S.vh, n = S.orns.length;
      // the tree turns all along, much faster before the burst
      const treeRate = 0.22 + 6 * ease(seg(t, T.SPIN, T.BURST - 0.5)) * (t < T.BURST ? 1 : 0);
      S.rot += dt * treeRate;
      const landed = S.orns.filter((o) => o.land <= t).length;
      const growTo = t >= T.HOME - 0.3 ? 0.8 : 0.74 + 0.2 * Math.min(1, landed / MAX_ORNAMENTS);
      S.grow += (growTo - S.grow) * Math.min(1, dt * 2.5);
      const G = geom();

      // 0. the tree's name
      if (t < T.I0) {
        const a = Math.min(seg(t, 0.15, 0.6), 1 - seg(t, T.I0 - 0.45, T.I0));
        S.ov.push((c) => {
          const px = fit(c, tr("title"), `700 PXpx Fraunces, ${SERIF_CJK}, serif`, vh * 0.075, vw * 0.86);
          text(c, tr("title"), vw / 2, vh * 0.42, `700 ${px}px Fraunces, ${SERIF_CJK}, serif`, "#fff1d6", a, vh * 0.03);
          text(c, "2026", vw / 2, vh * 0.42 + px * 1.05, `600 ${px * 0.52}px Fraunces, ${SERIF_CJK}, serif`, "#d9c3a0", a, vh * 0.015);
        });
      }

      // 1. a pen writes your first card; it goes into an envelope, which drops onto the dark tree
      const u = t - T.I0;
      if (u > 0 && u < 9) {
        const cw = Math.min(vw * 0.86, vh * 0.7), ch = cw * 0.6;
        const down = easeOut(seg(u, 0.3, 1.1));
        const cx = vw / 2, cy = lerp(-ch, vh * 0.4, down);
        const ew = cw * 0.6, eh = ew * 0.68, ey = cy + ch * 0.5 + eh * 0.12; // the envelope comes up under its foot
        const F = S.opener;
        const fakeCard = (c) => {
          c.fillStyle = "rgba(0,0,0,.4)"; c.beginPath(); c.roundRect(-cw / 2 + 6, -ch / 2 + 10, cw, ch, 10); c.fill();
          c.fillStyle = "#f8f0e3"; c.beginPath(); c.roundRect(-cw / 2, -ch / 2, cw, ch, 10); c.fill();
          c.fillStyle = F.col; c.fillRect(-cw / 2, -ch / 2, cw, cw * 0.02);
          const f = `600 ${cw * 0.072}px Caveat, ${HAND_CJK}, cursive`;
          const { geo, spans } = openLay(c, cw, f);
          geo.forEach((g, i) => {
            const k = seg(u, spans[i][0], spans[i][1]);
            if (k <= 0) return;
            c.save(); c.beginPath(); c.rect(g.x0 - 4, g.y - cw * 0.08, (g.w + 8) * k, cw * 0.16); c.clip();
            text(c, g.ln, g.x0, g.y, f, "#8e2a24", 1, 0, "left");
            c.restore();
          });
          // the pen: in from the lower right, along each line, lifted between lines, then away
          const pa = seg(u, 0.8, 1.0) * (1 - seg(u, 4.0, 4.3));
          if (pa <= 0.01) return;
          const tip = (g, k) => [g.x0 + g.w * k, g.y + cw * 0.025];
          const away = [cw * 0.75, ch * 0.95];
          let px, py, writing = false;
          const i = spans.findIndex(([a, b]) => u >= a && u < b);
          if (i >= 0) { [px, py] = tip(geo[i], seg(u, ...spans[i])); writing = true; }
          else if (u < spans[0][0]) { const e = ease(seg(u, 0.8, 1.3)); const [sx, sy] = tip(geo[0], 0); px = lerp(away[0], sx, e); py = lerp(away[1], sy, e) - Math.sin(Math.PI * e) * cw * 0.04; }
          else if (u >= spans[spans.length - 1][1]) { const e = ease(seg(u, 3.85, 4.3)); const [sx, sy] = tip(geo[geo.length - 1], 1); px = lerp(sx, away[0], e); py = lerp(sy, away[1], e) - Math.sin(Math.PI * e) * cw * 0.04; }
          else { const j = spans.findIndex(([, b], n) => u >= b && u < spans[n + 1][0]); const e = ease(seg(u, spans[j][1], spans[j + 1][0])); const [ax, ay] = tip(geo[j], 1), [bx, by] = tip(geo[j + 1], 0); px = lerp(ax, bx, e); py = lerp(ay, by, e) - Math.sin(Math.PI * e) * cw * 0.05; }
          if (writing) { px += Math.sin(u * 31) * cw * 0.004; py += Math.sin(u * 42) * cw * 0.012 + Math.cos(u * 27) * cw * 0.006; }
          drawPen(c, px, py, cw * 0.55, pa);
        };
        const K = seg(u, 4.0, 5.75);
        if (u < 6.0) S.ov.push((c) => {
          c.save();
          if (K <= 0) { c.translate(cx, cy); c.rotate(-0.03 + 0.03 * down); fakeCard(c); }
          else { c.translate(cx, ey); tuck(c, K, ew, F.col, F.gold, cw, ch, 0, cy - ey, fakeCard, initial(F.e.name)); }
          c.restore();
        });
        once("fakeDrop", T.I0 + 6.0, () => {
          if (F === S.fake) F.th = -S.rot - 0.22 * 0.9; // so it lands facing us (yours has its spot already: prep)
          Object.assign(F, { mode: "hang", fx: cx, fy: ey, fs: ew, side: 1, t0: T.I0 + 6.0, t1: T.I0 + 6.85 });
        });
        // yours lights the lights round its spot, like every other; the tree's own lights one
        if (F === S.fake) once("fakeLand", T.I0 + 6.85, () => {
          const q = slotOf(F, G);
          let best = null, bd = Infinity;
          for (const d of S.dots) {
            const p = project(d.p.h, d.p.th + S.rot, G, d.p.o || 1);
            const dd = (p.x - q.x) ** 2 + (p.y - q.y) ** 2 + (p.z < 0.6 ? 1e9 : 0);
            if (dd < bd) { bd = dd; best = d; }
          }
          if (best) best.litAt = T.I0 + 6.9;
        });
      }

      // 2. the rest of your year is written beside the tree, part by part, and hung
      for (const o of S.orns) {
        if (t < o.spawn || o.mode !== "hidden" || o.sent) continue;
        if (o.sx == null) spawnSpot(o, G);
        S.ov.push((c) => drawWritten(c, o, t));
        if (t >= o.fly) {
          o.sent = true;
          Object.assign(o, { mode: "hang", fx: o.sx, fy: o.sy + (o.tucks ? o.eoy : 0), fs: o.tucks ? o.ew : o.ww * (o.kind === "photo" ? 0.45 : 0.4), t0: o.fly, t1: o.land });
        }
      }
      // the others shrink away for a moment after they leave
      for (const o of S.orns) if (o.sent && !o.tucks && t < o.launch + 0.3) S.ov.unshift((c) => drawWritten(c, o, t));

      // 3. each part opens with its line below the tree
      for (const p of S.chapters) {
        const a = Math.min(seg(t, p.t0, p.t0 + 0.5), 1 - seg(t, p.t1 - 0.4, p.t1));
        if (a > 0) S.ov.push((c) => { const px = fit(c, p.line, `600 PXpx Fraunces, ${SERIF_CJK}, serif`, vh * 0.036, vw * 0.9); text(c, p.line, vw / 2, vh * 0.945, `600 ${px}px Fraunces, ${SERIF_CJK}, serif`, "#ffe9c9", a * 0.9, vh * 0.02); });
      }

      // 4. the ornaments melt into the tree's light (bottom up); the tree's own card, if there was one, goes first
      once("meltFake", T.MELT, () => { S.fake.goneAt = T.MELT; S.fake.flashAt = T.MELT; });
      const wa = Math.min(seg(t, T.MELT + 0.4, T.MELT + 1), 1 - seg(t, T.MELT + 2.2, T.MELT + 2.8));
      S.ov.push((c) => { const str = tr("filmPieces", { n }), px = fit(c, str, `600 PXpx Fraunces, ${SERIF_CJK}, serif`, vh * 0.04, vw * 0.9); text(c, str, vw / 2, vh * 0.945, `600 ${px}px Fraunces, ${SERIF_CJK}, serif`, "#ffe9c9", wa, vh * 0.02); }); // below the tree: the star is on top now

      // the lights: dark until their ornament lands, a flare as it melts;
      // once the last one is on, a wave of light runs up the tree to the star
      const wave = seg(t, T.WAVE, T.WAVE + WAVE_UP);
      const lyrDim = Math.min(seg(t, T.BURST + 0.8, T.LYR + 0.6), 1 - seg(t, T.THANKS - 0.4, T.THANKS + 0.6));
      for (const d of S.dots) {
        if (d.mode !== "tree" && t >= T.BURST) { d.a = 1 - 0.65 * lyrDim; d.k = 1; continue; }
        const l = easeOut(seg(t, d.litAt, d.litAt + 0.6));
        d.a = (0.08 + 0.92 * l) * seg(t, T.I0 - 0.5, T.I0 + 0.5);
        d.k = 1 + 1.4 * (l > 0 ? 1 - seg(t, d.litAt, d.litAt + 0.9) : 0);
        if (t >= d.boostAt && t < T.BURST) d.k += 1.3 * Math.sin(Math.PI * seg(t, d.boostAt, d.boostAt + 0.9));
        if (wave > 0 && wave < 1) { const z = (d.p.h - (1 - wave)) / 0.09; d.k += 1.5 * Math.exp(-z * z); }
      }

      // 5–6. spin up, a breath in, and burst
      moveOrns(t, G);
      moveDots(t, dt, G);
      const cx = G.cx, cy = G.apexY + G.treeH * 0.55;
      if (t > T.BURST - 0.6 && t < T.BURST) {
        const e = ease(seg(t, T.BURST - 0.6, T.BURST)) * 0.12;
        for (const d of S.dots) { d.x += (cx - d.x) * e; d.y += (cy - d.y) * e; }
      }
      once("burst", T.BURST, () => dotsBurst(cx, cy));
      // 3–4. as the tree spins up (and its ornaments melt), little gold stars hop off the star one by one
      // and tumble down the tree, some in front of it, some behind; the burst
      // blows them away with everything else
      for (let i = 0; i < FSTARS; i++) once("fstar" + i, T.SPIN + 0.4 + i * 0.32, () => {
        const r = S.rnd, side = r() < 0.5 ? -1 : 1;
        S.fstars.push({ x: G.cx, y: G.apexY - G.R * 0.12, vx: side * (0.25 + r() * 0.55) * G.R, vy: -(0.25 + r() * 0.2) * vh,
          rot: r() * TAU, vr: (r() - 0.5) * 9, r: G.R * (0.045 + r() * 0.025), back: i % 2 === 1, a: 1, out: false });
      });
      for (const f of S.fstars) {
        if (t >= T.BURST && !f.out) { // blown out from the middle, like the lights
          const an = Math.atan2(f.y - cy, f.x - cx), sp = Math.max(vw, vh) * 1.1;
          Object.assign(f, { out: true, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - vh * 0.15 });
        }
        if (!f.out) { f.vy += vh * 0.75 * dt; f.vx *= 1 - 0.9 * dt; } // falls, drifting less and less wide
        f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt;
        f.a = f.out ? Math.max(0, f.a - dt * 1.6) : cl((G.baseY + G.R * 0.1 - f.y) / (G.R * 0.3)); // fades out at the foot of the tree
      }

      // 7. the ornaments come back out of the light, round the middle; in the
      // middle, the thank-you lines roll like lyrics; then the lights spell it
      if (t >= T.LYR && t < T.THANKS + 1) S.ov.push((c) => drawLyrics(c, t));
      once("thanks", T.THANKS, () => dotsTo(textTargets({ lines: tr("filmThanks"), cy: 0.47, maxW: 0.5, maxH: 0.3 }), T.THANKS, 2.2));
      once("wreath", T.BURST + 0.6, () => S.orns.forEach((o) => {
        const d = S.dots[(o.k * 53) % S.dots.length];
        // start unseen where it comes out of the light: it is drawn once before moveOrns places it
        Object.assign(o, { mode: "wreath", fx: d.x, fy: d.y, x: d.x, y: d.y, a: 0, size: 0, mini: 1, w0: T.BURST + 0.6 + (o.k / n) * 1.4, goneAt: null, shrink: 1, flashAt: null });
      }));
      // 8. 2026, then only its 6 breaks up and comes back as a 7
      once("y26", T.Y26, () => { S.years = yearTargets(); dotsTo(S.years.a, T.Y26, 1.8); });
      once("y27", T.Y27, () => S.dots.forEach((d, i) => {
        if (i < S.years.nA) return;
        const a = S.rnd() * TAU, sp = S.vh * (0.3 + S.rnd() * 0.5);
        Object.assign(d, { mode: "fly", vx: Math.cos(a) * sp, vy: Math.sin(a) * sp });
      }));
      once("y27b", T.Y27 + 0.4, () => S.dots.forEach((d, i) => {
        if (i >= S.years.nA) Object.assign(d, { mode: "morph", home: false, fx: d.x, fy: d.y, tx: S.years.b[i][0], ty: S.years.b[i][1], t0: T.Y27 + 0.4, t1: T.Y27 + 1.7, lk0: d.lk, lk1: d.lk });
      }));
      const ya = Math.min(seg(t, T.Y27 + 1.4, T.Y27 + 2.0), 1 - seg(t, T.HOME, T.HOME + 0.5));
      if (ya > 0 && S.years) S.ov.push((c) => text(c, tr("filmWishes"), vw / 2, S.years.under, `600 ${vh * 0.055}px Caveat, ${HAND_CJK}, cursive`, "#ffe9c9", ya, vh * 0.02));
      // 9. everything goes home: the lights into the tree, each ornament to its own spot
      once("home", T.HOME, () => {
        dotsHome(T.HOME, 2.6);
        S.orns.forEach((o) => Object.assign(o, { mode: "home", fx: o.x, fy: o.y, fs: o.size, fa: o.a, h0: T.HOME + 0.2 + (o.k / n) * 1.0, h1: T.HOME + 1.4 + (o.k / n) * 1.0 }));
      });
      // 10. the star, and the last words, held until T.OUT
      // the star catches when the wave of light reaches the top of the tree,
      // and again when everyone is back on it; each time it jumps a second later
      const lit1 = T.WAVE + WAVE_UP, lit2 = T.END - 0.2, jump1 = lit1 + 1, jump2 = lit2 + 1;
      S.star = t < T.HOME ? easeOut(seg(t, lit1, lit1 + 0.5)) : easeOut(seg(t, lit2, lit2 + 0.6));
      S.starPop = Math.sin(Math.PI * seg(t, lit1, lit1 + 0.9)) + Math.sin(Math.PI * seg(t, lit2, lit2 + 1.1));
      // the jump: the page's star-hop (style.css), what the star does when
      // clicked: up a little with a whole turn, swelling, a small dip, 0.9 s
      const j = t < T.HOME ? seg(t, jump1, jump1 + 0.9) : seg(t, jump2, jump2 + 0.9);
      const [hy, hr, hs] = starHop(j);
      // the rest of the time it floats, as on the page (star-float: up 5% and
      // back, rocking ±4°, every 4.2 s); once the tree spins up it stops
      // floating and turns with the tree instead, then flies off with it
      const turn = t < T.HOME ? ease(seg(t, T.SPIN, T.SPIN + 0.8)) : 0;
      const fp = (t / 4.2) * TAU, still = 1 - turn;
      S.starFloat = (-0.05 * (1 - Math.cos(fp)) / 2) * still; // a share of the star's size
      S.starHop = hy; S.starRot = hr + (-4 * Math.cos(fp) * still * Math.PI) / 180; S.starB = hs;
      if (t < T.HOME) S.starYaw += dt * turn * Math.min(treeRate, 9); else S.starYaw = 0;
      S.starOut = t < T.HOME ? easeOut(seg(t, T.BURST, T.BURST + 0.6)) : 0; // blown away with the rest
      // the unlit star comes with the dark tree, goes when the tree flies apart, and comes back with it
      S.starV = Math.min(seg(t, T.I0 - 0.3, T.I0 + 0.6), 1 - seg(t, T.BURST, T.BURST + 0.6)) + seg(t, T.HOME + 0.4, T.HOME + 1.4);
      const fa = seg(t, T.END + 0.3, T.END + 1.3);
      S.ov.push((c) => {
        const str = tr("merry"), px = fit(c, str, `700 PXpx Fraunces, ${SERIF_CJK}, serif`, vh * 0.068, vw * 0.92);
        text(c, str, vw / 2, vh * 0.13, `700 ${px}px Fraunces, ${SERIF_CJK}, serif`, "#fff1d6", fa, vh * 0.03);
        // right of the tree, once the names and the hopes are done, and stays to the end;
        // signed with your name, if you sign your cards
        const ea = seg(t, T.TOG, T.TOG + 1.2), tx = vw * 0.83, tpx = fit(c, tr("heresTo"), `600 PXpx Caveat, ${HAND_CJK}, cursive`, vh * 0.058, vw * 0.3);
        text(c, tr("heresTo"), tx, vh * 0.55, `600 ${tpx}px Caveat, ${HAND_CJK}, cursive`, "#e9c77d", ea, vh * 0.015); // where the names were
        if (ME) {
          c.font = `600 ${tpx}px Caveat, ${HAND_CJK}, cursive`;
          const right = Math.min(tx + c.measureText(tr("heresTo")).width / 2, vw * 0.97); // under its end
          const sig = "— " + ME, spx = fit(c, sig, `600 PXpx Caveat, ${HAND_CJK}, cursive`, vh * 0.04, vw * 0.26);
          text(c, sig, right, vh * 0.55 + tpx * 1.05, `600 ${spx}px Caveat, ${HAND_CJK}, cursive`, "#ead8b8", seg(t, T.TOG + 0.8, T.TOG + 2), 0, "right");
        }
      });
      // 11. the people you thanked roll up beside the tree; your hopes come and go on the other side
      if (t >= T.CRED) S.ov.push((c) => { drawCredits(c, t); drawWishes(c, t); });
    }

    // The lines in the middle, one at a time: the new one comes up bright in
    // the middle, the one before steps up, smaller and dimmer, the one before
    // that fades away. A line with "\n" in it shows as two rows that move together.
    function drawLyrics(c, t) {
      const vw = S.vw, vh = S.vh, gap = vh * 0.085, rh = vh * 0.068, cy = vh * 0.5;
      const rows = LYRICS.map((ln) => ln.split("\n"));
      // where each line's middle sits, counting from the first line's
      const P = [0];
      for (let i = 1; i < rows.length; i++) P.push(P[i - 1] + gap + ((rows[i - 1].length - 1) + (rows[i].length - 1)) * rh / 2);
      let scroll = 0;
      for (let i = 1; i < LYRICS.length; i++) scroll += ease(seg(t, T.LYR + i * LSTEP, T.LYR + i * LSTEP + 0.6));
      const k = Math.min(Math.floor(scroll), P.length - 1), at = P[k] + ((P[k + 1] ?? P[k]) - P[k]) * (scroll - k);
      const out = 1 - seg(t, T.THANKS - 0.5, T.THANKS + 0.3);
      rows.forEach((rr, i) => {
        const o = i - scroll; // 0: the current line; -1, -2: gone by
        if (o > 0.999 || o < -2.5) return;
        const come = easeOut(seg(t, T.LYR + i * LSTEP, T.LYR + i * LSTEP + 0.7));
        const near = cl(1 + o), a = come * out * (o >= 0 ? 1 : lerp(0.32, 1, near) * cl(1 - (-o - 1) / 1.2));
        const base = vh * 0.052 * lerp(0.78, 1, near);
        const px = Math.min(...rr.map((ln) => fit(c, ln, `600 PXpx Fraunces, ${SERIF_CJK}, serif`, base, vw * 0.56)));
        const mid = cy + P[i] - at + (1 - come) * vh * 0.03, rowH = rh * lerp(0.78, 1, near);
        rr.forEach((ln, j) => {
          const y = mid + (j - (rr.length - 1) / 2) * rowH;
          text(c, ln, vw / 2, y, `600 ${px}px Fraunces, ${SERIF_CJK}, serif`, o > -0.5 ? "#fff1d6" : "#e9d8bb", a, o > -0.5 ? vh * 0.03 : 0);
        });
      });
    }

    // The people you thanked, once each, in the order you thanked them, in
    // one handwritten column right of the tree under "Thanks to", rolling up
    // at a steady pace (so more names take longer; see plan()). (Rolled
    // behind the tree in the middle, the tree hid them.) Sizes are shares of
    // the screen's height.
    const CR = { top: 0.22, bot: 0.88, edge: 0.08, lh: 0.055, head: 0.09, speed: 0.11 };
    const creditTravel = (n) => CR.bot - CR.top + CR.head + n * CR.lh + CR.lh;
    const creditPx = () => Math.min(S.vh * 0.04, S.vw * 0.03);
    function drawCredits(c, t) {
      if (!CREDITS.length) return;
      const vw = S.vw, vh = S.vh, lh = vh * CR.lh;
      const top = vh * CR.top, bot = vh * CR.bot, edge = vh * CR.edge; // the band they roll through, fading at both ends
      const y0 = bot + lh - vh * CR.speed * Math.max(0, t - T.CRED);
      const fade = (y) => cl((y - top) / edge) * cl((bot - y) / edge);
      const x = vw * 0.83, px = creditPx();
      text(c, tr("thanksTo2"), x, y0, `600 ${px * 1.35}px Caveat, ${HAND_CJK}, cursive`, "#e9c77d", 0.95 * fade(y0));
      CREDITS.forEach((nm, i) => {
        const y = y0 + vh * CR.head + i * lh;
        if (y < top - lh || y > bot + lh) return;
        const sz = fit(c, nm, `600 PXpx Caveat, ${HAND_CJK}, cursive`, px, vw * 0.26);
        text(c, nm, x, y, `600 ${sz}px Caveat, ${HAND_CJK}, cursive`, "#ead8b8", 0.8 * fade(y));
      });
    }
    // Meanwhile, left of the tree, under "For 2027", your hopes one at a
    // time, in order, faded in and out (with none, the short things you
    // kept from 2026, under "From 2026"). They stop when it is time for
    // "Here's to 2027".
    const WSTEP = 3.6;
    function drawWishes(c, t) {
      if (!WISHES.length) return;
      const vw = S.vw, vh = S.vh, px = creditPx() * 1.1, font = `600 ${px}px Caveat, ${HAND_CJK}, cursive`;
      const ha = 0.95 * Math.min(seg(t, T.CRED, T.CRED + 1), 1 - seg(t, T.TOG - 0.7, T.TOG));
      if (ha > 0) text(c, WISH_HEAD, vw * 0.17, vh * 0.3, `600 ${px * 1.35 / 1.1}px Caveat, ${HAND_CJK}, cursive`, "#e9c77d", ha);
      const i = Math.floor((t - T.CRED - 0.5) / WSTEP);
      if (i < 0) return;
      const t0 = T.CRED + 0.5 + i * WSTEP, t1 = Math.min(t0 + WSTEP, T.TOG);
      if (t0 >= T.TOG - 1) return; // too little time left for another
      const a = 0.9 * Math.min(seg(t, t0, t0 + 0.7), 1 - seg(t, t1 - 0.7, t1));
      if (a <= 0) return;
      const rows = wrap(c, WISHES[i % WISHES.length], font, vw * 0.24), rh = px * 1.3;
      rows.forEach((ln, j) => text(c, ln, vw * 0.17, vh * 0.5 + (j - (rows.length - 1) / 2) * rh - (1 - a) * vh * 0.01, font, "#ead8b8", a));
    }



    /* --- the player --------------------------------------------------------- */
    // The film is a function of time: to seek, it starts over and runs the
    // script forward in small steps without drawing, so every frame is the same
    // however you got there.
    const DT = 1 / 30;
    // Worked out from this tree's entries when the film starts: the people
    // you thanked and your hopes for the end, so how long the film runs, and
    // the name it is signed with.
    let CREDITS = [], WISHES = [], WISH_HEAD = "", ME = "";
    function plan(list) {
      const say = (x) => (x || "").trim().replace(/\s+/g, " ");
      const cards = (type) => list.filter((e) => e.kind === "card" && cardType(e) === type);
      // the people you thanked, each once
      CREDITS = (() => {
        const seen = new Set(), out = [];
        for (const e of cards("thanks")) {
          const nm = say(e.thanksTo), key = nm.toLowerCase();
          if (nm && !seen.has(key)) { seen.add(key); out.push(nm); }
        }
        return out;
      })();
      // your hopes for 2027 (at most 4); with none, a few short things you kept
      // (at most 3): the film stays short enough to share
      const hopes = cards("hope").map((e) => say(e.hope)).filter((w) => w && w.length <= 90);
      const kept = list.filter((e) => chapterOf(e) === "keep").map((e) => say(e.kind === "photo" ? e.caption : e.memory)).filter((w) => w && w.length <= 60);
      WISHES = hopes.length ? hopes.slice(0, 4) : kept.slice(0, 3);
      WISH_HEAD = hopes.length ? tr("for2027") : tr("from2026");
      // your name: the one you sign with most
      const count = new Map();
      for (const e of list) { const nm = say(e.name); if (nm) count.set(nm, (count.get(nm) || 0) + 1); }
      ME = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] || "";
      // "Here's to 2027" once the names have rolled by and the hopes been
      // shown, at least 3 s on; it stays 6 s
      const names = CREDITS.length ? creditTravel(CREDITS.length) / CR.speed : 0;
      const words = WISHES.length ? 0.5 + WISHES.length * WSTEP : 0;
      T.TOG = T.CRED + Math.max(3, names, words);
      T.OUT = T.TOG + 6;
    }

    /* --- the music ---------------------------------------------------------- */
    // An original score, synthesized right here (no recording, so no licence
    // to buy): music box, celesta, bells, strings, bass, timpani. Every cue is
    // set from the timeline T, and the credits part stretches with the number
    // of names, so it always fits this tree. It is rendered once, offline, into
    // a buffer: it sounds the same every time, jumps along when the film is
    // seeked. (film/film.html can also save it as a WAV, for the recording.) The plan, section by section: docs/dev decisions/finale-video.md §6.
    const Score = (() => {
      const SR = 44100;
      let buf = null, ac = null, src = null, at0 = 0, off0 = 0, muted = false;
      const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
      const mi = (s) => {
        const m = /^([A-G])([#b]?)(\d)$/.exec(s);
        return 12 * (+m[3] + 1) + NOTE[m[1]] + (m[2] === "#" ? 1 : m[2] === "b" ? -1 : 0);
      };
      const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);
      const notes = (s) => s.trim().split(/\s+/).map(mi);

      /* the score: a list of what plays when ---------------------------- */
      function score() {
        const ev = []; // { k: instrument, t, n: midi or list, d: seconds, v }
        const add = (k, t, n, d, v, x) => ev.push(Object.assign({ k, t, n, d, v }, x));
        const rnd = seeded(1225);
        // a tune: "A5:2 F#5 -:1 ..." (note:beats, "-" a rest)
        const tune = (k, t0, beat, s, v, shift = 0) => {
          let t = t0;
          for (const tok of s.trim().split(/\s+/)) {
            const [nm, b] = tok.split(":"), bb = b ? parseFloat(b) : 1;
            if (nm !== "-") add(k, t, mi(nm) + shift, bb * beat * 0.95, v);
            t += bb * beat;
          }
          return t;
        };
        const bar3 = (s) => { // split a 3/4 tune into bars of 3 beats
          const out = [[]]; let n = 0;
          for (const tok of s.trim().split(/\s+/)) {
            out[out.length - 1].push(tok); n += parseFloat(tok.split(":")[1] || 1);
            if (n >= 3 - 1e-9) { out.push([]); n = 0; }
          }
          return out.filter((b) => b.length).map((b) => b.join(" "));
        };
        // a waltz bar: bass on 1, the chord on 2 and 3
        const waltz = (t, beat, ch, vb, vc, kc = "pluck") => {
          const [b, up] = ch.split("|");
          add("bass", t, mi(b), beat * 2.9, vb);
          for (const k of [1, 2]) add(kc, t + k * beat, notes(up), beat, vc);
        };

        const FL = T.I0 + 6.9;                // the opening card's envelope lights the first light
        const STAR = T.WAVE + WAVE_UP, HOP = STAR + 1;
        const STAR2 = T.END - 0.2, HOP2 = STAR2 + 1;

        // 0. the name: a soft chord, a few high notes like frost
        add("pad", 0.2, notes("D3 A3 F#4 A4"), T.I0 - 0.2, 0.1, { a: 1.6, r: 1.6, cut: 900 });
        ["A5", "D6", "F#6", "A6"].forEach((s, i) => add("cel", 0.7 + i * 0.55, mi(s), 1, 0.16));
        add("bell", 0.4, mi("D7"), 1, 0.06);

        // 1. one card is written and sealed: a music box on its own, 5 bars of
        // 3/4, so the first light falls on the downbeat after
        {
          const beat = (FL - T.I0) / 15;
          tune("box", T.I0, beat, "A4 D5 F#5 A5:2 G5 F#5 E5 D5 E5:2 B4 C#5 E5 A5", 0.36);
          ["D3|F#4 A4", "G3|B3 D4", "D3|F#4 A4", "E3|G4 B4", "A3|C#4 E4"].forEach((ch, i) => {
            const [b, up] = ch.split("|"), t = T.I0 + i * 3 * beat;
            add("box", t, mi(b), beat, 0.18);
            for (const k of [1, 2]) add("box", t + k * beat, notes(up), beat, 0.08);
          });
          add("pad", T.I0, notes("D3 A3 D4"), FL - T.I0, 0.05, { a: 1, r: 0.8, cut: 700 });
        }

        // 2. everyone's cards: the tune, as a waltz that keeps adding parts,
        // 16 bars from the first light to the last card hung
        {
          const t0 = FL, beat = (T.WAVE - FL) / 48;
          add("bell", FL, notes("A5 D6"), 2, 0.4);
          add("timp", FL, mi("D2"), 1, 0.18);
          const CH = ["D2|F#3 A3 D4", "F#2|A3 D4 F#4", "G2|G3 B3 D4", "A2|A3 C#4 E4", "B2|B3 D4 F#4", "G2|B3 D4 G4", "E2|G3 B3 E4", "A2|A3 C#4 G4",
            "D2|F#3 A3 D4", "F#2|A3 C#4 F#4", "G2|B3 D4 G4", "A2|A3 D4 F#4", "B2|B3 D4 F#4", "G2|B3 D4 G4", "G2|Bb3 D4 G4", "A2|A3 C#4 E4"];
          const MEL = bar3("A5:2 F#5 D5:2 A4 B4 D5 G5 F#5:2 E5 D5 F#5 B5 A5:2 G5 F#5 E5 D5 E5:3" +
            " A5:2 F#5 C#6:2 A5 B5 A5 G5 F#5:2 A5 D6:2 B5 G5 A5 B5 Bb5:2 A5 A5:2 C#6");
          CH.forEach((ch, i) => {
            const t = t0 + i * 3 * beat, grow = i / 15;
            waltz(t, beat, ch, 0.18 + 0.14 * grow, 0.08 + 0.07 * grow);
            tune("cel", t, beat, MEL[i], i < 8 ? 0.34 : 0.4);
            if (i >= 8) tune("lead", t, beat, MEL[i], 0.1 + 0.06 * grow, -12);
            const up = notes(ch.split("|")[1]);
            add("pad", t, up, 3 * beat, 0.04 + 0.12 * grow, { a: 0.25, r: 0.5, cut: 1200 + 1200 * grow });
            if (i >= 4) for (let k = 0; k < (i >= 8 ? 6 : 3); k++) add("sleigh", t + k * beat * (i >= 8 ? 0.5 : 1), 0, 0, (k % 2 ? 0.035 : 0.06) * (0.7 + 0.6 * grow));
            if (i >= 12) up.forEach((n, k) => { add("glock", t + k * beat, n + 24, 1, 0.1); add("glock", t + (k + 0.5) * beat, n + 36, 1, 0.07); });
            if (i === 8 || i === 12) add("timp", t, mi(ch.split("|")[0]) + 12, 1, 0.22);
          });
          // the last bar leans into the wave: a roll on the A
          for (let k = 0; k < 8; k++) add("timp", t0 + 15 * 3 * beat + k * beat * 3 / 8, mi("A2"), 1, 0.05 + 0.03 * k);
        }

        // 3. the wave of light runs up and the star lights; then it hops
        {
          const run = notes("D4 F#4 A4 D5 F#5 A5 D6 F#6 A6 D7");
          run.forEach((n, i) => { const t = T.WAVE + (i / run.length) * WAVE_UP; add("pluck", t, n, 0.5, 0.16 + 0.02 * i); add("cel", t, n, 0.5, 0.12 + 0.02 * i); });
          add("pad", T.WAVE, notes("A2 E3 A3 C#4 E4"), WAVE_UP, 0.14, { a: 0.4, r: 0.15, cut: 2400 });
          notes("D6 F#6 A6 D7").forEach((n, i) => add("bell", STAR + i * 0.025, n, 3, 0.3));
          add("crash", STAR, 0, 3, 0.1);
          add("timp", STAR, mi("D2"), 1, 0.32);
          add("bass", STAR, mi("D2"), T.MELT - STAR, 0.28);
          add("pad", STAR, notes("D3 A3 D4 F#4 A4"), T.MELT - STAR, 0.16, { a: 0.05, r: 0.5, cut: 2600 });
          add("cel", HOP, mi("A6"), 0.3, 0.3); add("cel", HOP + 0.08, mi("D7"), 0.6, 0.34); add("pluck", HOP + 0.08, mi("D6"), 0.6, 0.18);
        }

        // 4. the ornaments melt and the tree spins up: climbing chords, a
        // rising rush and a timpani roll, all cut off for half a second
        {
          const QUIET = T.BURST - 0.5;
          [["G2", "G3 B3 D4 G4"], ["A2", "A3 C#4 E4 A4"], ["B2", "B3 D4 F#4 B4"], ["C#3", "C#4 E4 A4 C#5"]].forEach(([b, up], i, a) => {
            const t = T.MELT + i * (QUIET - T.MELT) / a.length, d = (QUIET - T.MELT) / a.length;
            add("bass", t, mi(b), d, 0.28 + 0.05 * i);
            add("pad", t, notes(up), d, 0.14 + 0.04 * i, { a: 0.08, r: 0.05, cut: 2000 + 700 * i });
          });
          add("riser", T.MELT, 0, QUIET - T.MELT, 0.16);
          const climb = notes("D5 F#5 A5 B5 C#6 D6 E6 F#6 G6 A6 B6 C#7 D7 E7 F#7 A7");
          let t = T.MELT;
          for (let i = 0; t < QUIET - 0.03; i++) { add("cel", t, climb[i % climb.length] - (i >= climb.length ? 12 : 0), 0.3, 0.12 + 0.12 * (t - T.MELT) / (QUIET - T.MELT)); t += lerp(0.2, 0.06, (t - T.MELT) / (QUIET - T.MELT)); }
          t = T.MELT + 1;
          while (t < QUIET - 0.02) { const k = (t - T.MELT - 1) / (QUIET - T.MELT - 1); add("timp", t, mi("A2"), 1, 0.06 + 0.3 * k); t += lerp(0.22, 0.05, k); }
          add("hush", QUIET, 0, T.BURST - QUIET - 0.01, 0);
        }

        // 5. the burst: everything at once, and bells falling like sparks
        {
          const B = T.BURST;
          add("timp", B, mi("D2"), 2, 0.85);
          add("bass", B, mi("D1"), 3, 0.45); add("bass", B, mi("D2"), 3, 0.3);
          add("crash", B, 0, 4.5, 0.4);
          add("pad", B, notes("D2 A2 D3 F#3 A3 D4 F#4 A4 D5"), 2.4, 0.5, { a: 0.02, r: 2.2, cut: 4000 });
          add("lead", B, mi("A5"), 2.2, 0.16); add("lead", B, mi("F#5"), 2.2, 0.12);
          notes("D5 A5 D6").forEach((n) => add("bell", B, n, 3, 0.32));
          const sparks = notes("D6 E6 F#6 A6 B6 D7 E7 F#7 A7");
          for (let i = 0; i < 34; i++) {
            const t = B + 0.05 + 2.6 * Math.pow(i / 34, 1.6) + rnd() * 0.05;
            add(i % 3 ? "glock" : "cel", t, sparks[(rnd() * sparks.length) | 0], 1, 0.16 * (1 - i / 40));
          }
          add("pad", B + 2, notes("D3 A3 F#4 A4"), T.LYR - B - 1.5, 0.1, { a: 1, r: 1.2, cut: 1400 });
          add("cel", B + 1.6, mi("F#6"), 1, 0.12); add("cel", B + 2.3, mi("A6"), 1, 0.1);
        }

        // 6. the thank-you lines: one chord per line, warm and slow, leaning
        // on the A at the end so the "Thank you" lands home
        {
          const n = LYRICS.length;
          const PROG = [["G2", "G3 B3 D4", "B5 D6"], ["F#2", "F#3 A3 D4", "A5 F#5"], ["E2", "E3 G3 B3", "G5 B5"], ["B1", "B2 D3 F#3", "F#5 D5"], ["G2", "G3 B3 D4", "B5 G5"]];
          for (let i = 0; i < n; i++) {
            const t = T.LYR + i * LSTEP, last = i === n - 1, d = last ? T.THANKS - t : LSTEP;
            const [b, up, mel] = last ? ["A1", "A2 E3 G3 C#4", "E5 C#5"] : PROG[i % PROG.length];
            add("bass", t, mi(b), d, 0.22);
            add("pad", t, notes(up).map((x) => x + 12), d, 0.13, { a: 0.5, r: 0.8, cut: 1500 });
            const arp = notes(up).map((x) => x + 12); arp.push(arp[1] + 12);
            for (let k = 0; k * 0.5 < d - 0.05; k++) add("pluck", t + k * 0.5, arp[k % arp.length] + 12, 0.5, 0.09);
            const [m1, m2] = notes(mel);
            add("cel", t, m1, 1, 0.22); add("cel", t + 1, m2, 1, 0.18);
            add("lead", t, m1 - 12, d * 0.95, 0.07);
            if (last) for (let k = 0; k < 6; k++) add("timp", T.THANKS - 0.6 + k * 0.1, mi("A2"), 1, 0.05 + 0.03 * k);
          }
        }

        // 7. "Thank you, this year": home, with the opening of the tune on strings
        {
          const beat = (T.Y26 - T.THANKS) / 8;
          add("timp", T.THANKS, mi("D2"), 1, 0.32); add("bell", T.THANKS, notes("D6 A6"), 2, 0.24); add("crash", T.THANKS, 0, 2.5, 0.08);
          tune("lead", T.THANKS, beat, "A5:2 F#5 G5 A5:2 D6:2", 0.2);
          tune("cel", T.THANKS, beat, "A6:2 F#6 G6 A6:2 D7:2", 0.14);
          ["D2|D3 F#3 A3", "B1|B2 D3 F#3", "G1|G2 B2 D3", "A1|A2 C#3 E3"].forEach((ch, i) => {
            const [b, up] = ch.split("|"), t = T.THANKS + i * 2 * beat;
            add("bass", t, mi(b), 2 * beat, 0.26);
            add("pad", t, notes(up).map((x) => x + 12), 2 * beat, 0.17, { a: 0.3, r: 0.6, cut: 2200 });
            notes(up).concat([mi(up.split(" ")[0]) + 12]).forEach((x, k) => add("pluck", t + k * beat / 2, x + 24, 0.5, 0.08));
          });
        }

        // 8. 2026 → 2027: a turn towards E, and on the 7 the music goes up a
        // key with it (every wish, carried forward)
        {
          const mid = (T.Y26 + T.Y27) / 2;
          add("bass", T.Y26, mi("G1"), mid - T.Y26, 0.24); add("pad", T.Y26, notes("G3 B3 D4 G4"), mid - T.Y26, 0.15, { a: 0.3, r: 0.3, cut: 2000 });
          add("lead", T.Y26, mi("G5"), mid - T.Y26, 0.16);
          add("bass", mid, mi("B1"), T.Y27 - mid, 0.28); add("pad", mid, notes("A3 B3 D#4 F#4"), T.Y27 - mid, 0.18, { a: 0.2, r: 0.05, cut: 2600 });
          add("lead", mid, mi("F#5"), T.Y27 - mid, 0.18);
          notes("B4 D#5 F#5 A5 B5 D#6").forEach((x, i) => add("cel", mid + i * (T.Y27 - mid - 0.1) / 6, x, 0.4, 0.14 + 0.02 * i));
          add("riser", mid, 0, T.Y27 - mid, 0.07);
          for (let k = 0; k < 8; k++) add("timp", T.Y27 - 0.8 + k * 0.1, mi("B2"), 1, 0.05 + 0.03 * k);
          const E = T.Y27, beat = (T.HOME - E) / 6;
          add("timp", E, mi("E2"), 1.5, 0.45); add("crash", E, 0, 3, 0.18);
          notes("E6 G#6 B6").forEach((x) => add("bell", E, x, 3, 0.3));
          add("bass", E, mi("E1"), 3 * beat, 0.32); add("bass", E + 3 * beat, mi("A1"), 3 * beat, 0.28);
          add("pad", E, notes("E2 B2 E3 G#3 B3 E4 G#4"), 3 * beat, 0.26, { a: 0.03, r: 0.4, cut: 3200 });
          add("pad", E + 3 * beat, notes("A2 E3 A3 C#4 E4 A4"), 3 * beat, 0.22, { a: 0.2, r: 0.5, cut: 2800 });
          tune("lead", E, beat, "B5:2 G#5 C#6:2 B5", 0.22);
          tune("cel", E, beat, "B6:2 G#6 C#7:2 B6", 0.14);
        }

        // 9. everything goes back onto the tree: notes falling like snow, then
        // the star lights again (and hops)
        {
          const d = (STAR2 - T.HOME) / 2;
          add("bass", T.HOME, mi("C#2"), d, 0.2); add("pad", T.HOME, notes("C#3 G#3 E4"), d, 0.13, { a: 0.4, r: 0.5, cut: 1600 });
          add("bass", T.HOME + d, mi("B1"), d, 0.2); add("pad", T.HOME + d, notes("B2 F#3 D#4 A4"), d, 0.13, { a: 0.4, r: 0.2, cut: 1600 });
          const snow = notes("E7 B6 G#6 E6 C#6 B5 G#5 E5");
          for (let i = 0, t = T.HOME; t < STAR2 - 0.1; i++, t += 0.16) add(i % 2 ? "glock" : "cel", t, snow[i % snow.length], 1, 0.15 - 0.006 * Math.min(i, 12));
          notes("E6 G#6 B6 E7").forEach((x, i) => add("bell", STAR2 + i * 0.025, x, 3, 0.26));
          add("timp", STAR2, mi("E2"), 1, 0.25); add("crash", STAR2, 0, 2.5, 0.06);
          add("bass", STAR2, mi("E2"), T.CRED - STAR2 + 0.3, 0.2);
          add("pad", STAR2, notes("E3 B3 E4 G#4"), T.CRED - STAR2 + 0.4, 0.13, { a: 0.1, r: 1, cut: 2000 });
          add("cel", HOP2, mi("B6"), 0.3, 0.26); add("cel", HOP2 + 0.08, mi("E7"), 0.6, 0.3);
        }

        // 10. the names roll by: the music box again, now in E, as long as the
        // names and hopes take; it comes home on "Here's to 2027" and rings out
        {
          const span = T.TOG - T.CRED, nb = Math.max(2, Math.round(span / 1.5)), beat = span / (nb * 3);
          const CH = ["E3|G#4 B4", "C#3|G#4 C#5", "A2|A4 C#5", "B2|A4 D#5", "E3|G#4 B4", "G#2|G#4 B4", "A2|A4 C#5", "B2|A4 D#5"];
          const MEL = bar3("B4 E5 G#5 B5:2 G#5 A5 G#5 F#5 F#5:2 D#5 E5 G#5 B5 D#6:2 B5 C#6 B5 A5 F#5:3");
          for (let i = 0; i < nb; i++) {
            const t = T.CRED + i * 3 * beat, j = i === nb - 1 ? 7 : i % 8, rep = Math.floor(i / 8);
            const [b, up] = CH[j].split("|");
            add("box", t, mi(b), beat, 0.2);
            for (const k of [1, 2]) add("box", t + k * beat, notes(up), beat, 0.08);
            tune(rep % 2 ? "cel" : "box", t, beat, MEL[j], rep % 2 ? 0.26 : 0.36, rep % 2 ? 12 : 0);
            add("bass", t, mi(b) - 12, 3 * beat, 0.1);
            add("pad", t, notes(up).map((x) => x - 12), 3 * beat, 0.05, { a: 0.6, r: 0.6, cut: 900 });
          }
          const H = T.TOG, ring = T.OUT - H;
          notes("E5 B5 E6 G#6").forEach((x, i) => add("bell", H + i * 0.03, x, 4, 0.22));
          add("box", H, mi("E5"), 1, 0.34); add("box", H, mi("E3"), 1, 0.2);
          add("bass", H, mi("E2"), ring, 0.22);
          add("pad", H, notes("E2 B2 E3 G#3 B3 E4"), ring - 1, 0.15, { a: 0.4, r: 1.6, cut: 1500 });
          notes("E5 G#5 B5 E6 G#6").forEach((x, i) => add("cel", H + 0.9 + i * 0.45, x, 1, 0.16 - 0.015 * i));
          add("fade", T.OUT - 1.5, 0, 1.5, 0);
        }
        return ev;
      }

      /* the instruments ------------------------------------------------- */
      // a struck sound from sine partials: [ratio, level, how long it lasts]
      const TONES = {
        box: { p: [[1, 1, 1], [2, 0.28, 0.6], [4.02, 0.14, 0.35], [6.1, 0.05, 0.2]], decay: 2.2, atk: 0.003 },
        cel: { p: [[1, 1, 1], [2, 0.12, 0.5], [3, 0.05, 0.4], [4, 0.1, 0.3]], decay: 1.7, atk: 0.006 },
        glock: { p: [[1, 1, 1], [2.76, 0.4, 0.45], [5.4, 0.18, 0.3]], decay: 1.4, atk: 0.002 },
        bell: { p: [[1, 1, 1], [2.76, 0.45, 0.5], [5.4, 0.22, 0.3], [8.93, 0.1, 0.2]], decay: 3.2, atk: 0.003 },
        pluck: { p: [[1, 1, 1], [2, 0.4, 0.5], [3, 0.18, 0.35], [4, 0.08, 0.25]], decay: 1.1, atk: 0.004 },
      };
      // how loud each part is overall: the struck ones are kept down so the
      // strings, bass and drums can build under them
      const LEVEL = { box: 0.5, cel: 0.45, glock: 0.45, bell: 0.5, pluck: 0.5, pad: 1, lead: 1, bass: 1, timp: 1, crash: 1, sleigh: 1, riser: 1 };
      const SEND = { box: 0.35, cel: 0.35, glock: 0.4, bell: 0.45, pluck: 0.25, pad: 0.4, lead: 0.35, bass: 0.08, timp: 0.25, crash: 0.3, sleigh: 0.2, riser: 0.3 };

      async function render() {
        const len = Math.ceil((T.OUT + 0.5) * SR);
        const o = new OfflineAudioContext(2, len, SR);
        const rnd = seeded(77);
        // white noise, and a reverb made from noise dying away over 3 s
        const noise = o.createBuffer(1, SR * 2, SR);
        { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = rnd() * 2 - 1; }
        const ir = o.createBuffer(2, SR * 3, SR);
        for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] = (rnd() * 2 - 1) * Math.exp((-6.9 * i) / d.length) * (i < 400 ? i / 400 : 1); }
        const master = o.createGain(), comp = o.createDynamicsCompressor();
        comp.threshold.value = -12; comp.ratio.value = 2.5; comp.attack.value = 0.01; comp.release.value = 0.25; comp.knee.value = 8;
        master.connect(comp).connect(o.destination);
        const verb = o.createConvolver(); verb.buffer = ir;
        const verbTone = o.createBiquadFilter(); verbTone.type = "lowpass"; verbTone.frequency.value = 6000;
        const wet = o.createGain(); wet.gain.value = 0.5;
        verb.connect(verbTone).connect(wet).connect(master);
        const bus = {};
        for (const k of Object.keys(SEND)) {
          const g = o.createGain(), s = o.createGain(); g.gain.value = LEVEL[k]; s.gain.value = SEND[k];
          g.connect(master); g.connect(s).connect(verb); bus[k] = g;
        }
        const env = (g, t, v, atk, tc) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.setTargetAtTime(0, t + atk, tc); };
        function struck(k, t, f, v) {
          const tone = TONES[k];
          for (const [r, a, dk] of tone.p) {
            if (f * r > 16000) continue;
            const os = o.createOscillator(), g = o.createGain(), life = tone.decay * dk;
            os.frequency.value = f * r;
            env(g, t, v * a, tone.atk, life / 4.6);
            os.connect(g).connect(bus[k]); os.start(t); os.stop(t + tone.atk + life + 0.05);
          }
        }
        // strings: two detuned saws and a triangle per note, softened, swelling in and out
        function strings(k, t, ns, d, v, { a = 0.5, r = 1, cut = 1600, vib = 0 } = {}) {
          const lp = o.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = cut; lp.Q.value = 0.6;
          const g = o.createGain(), per = (v * 1.6) / Math.max(2, ns.length);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(per, t + a);
          g.gain.setValueAtTime(per, Math.max(t + a, t + d)); g.gain.setTargetAtTime(0, Math.max(t + a, t + d), r / 4.6);
          lp.connect(g).connect(bus[k]);
          const end = Math.max(t + a, t + d) + r + 0.05;
          let lfo = null;
          if (vib) { lfo = o.createOscillator(); lfo.frequency.value = 5.2; const lg = o.createGain(); lg.gain.value = vib; lfo.connect(lg); lfo.start(t); lfo.stop(end); lfo.out = lg; }
          for (const n of ns) for (const [type, cents, lvl] of [["sawtooth", -7, 0.5], ["sawtooth", 7, 0.5], ["triangle", 0, 0.7]]) {
            const os = o.createOscillator(), og = o.createGain();
            os.type = type; os.frequency.value = hz(n); os.detune.value = cents; og.gain.value = lvl;
            if (lfo) lfo.out.connect(os.detune);
            os.connect(og).connect(lp); os.start(t); os.stop(end);
          }
        }
        function bass(t, n, d, v) {
          const lp = o.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 500;
          const g = o.createGain();
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + 0.02); g.gain.setTargetAtTime(v * 0.55, t + 0.02, 0.3);
          g.gain.setTargetAtTime(0, t + d, 0.12);
          lp.connect(g).connect(bus.bass);
          for (const [type, m] of [["triangle", 1], ["sine", 0.5]]) {
            const os = o.createOscillator(); os.type = type; os.frequency.value = hz(n);
            const og = o.createGain(); og.gain.value = m; os.connect(og).connect(lp); os.start(t); os.stop(t + d + 0.8);
          }
        }
        const noiseSrc = (t, stop) => { const s = o.createBufferSource(); s.buffer = noise; s.loop = true; s.loopStart = rnd(); s.start(t, rnd() * 1.5); s.stop(stop); return s; };
        function timp(t, n, v) {
          const f = hz(n), os = o.createOscillator(), g = o.createGain();
          os.frequency.setValueAtTime(f * 1.5, t); os.frequency.exponentialRampToValueAtTime(f, t + 0.06);
          env(g, t, v, 0.004, 0.4);
          os.connect(g).connect(bus.timp); os.start(t); os.stop(t + 2.2);
          const nz = noiseSrc(t, t + 0.3), lp = o.createBiquadFilter(), ng = o.createGain();
          lp.type = "lowpass"; lp.frequency.value = 350; env(ng, t, v * 0.5, 0.002, 0.04);
          nz.connect(lp).connect(ng).connect(bus.timp);
        }
        function crash(t, d, v) {
          const nz = noiseSrc(t, t + d + 0.2), hp = o.createBiquadFilter(), g = o.createGain();
          hp.type = "highpass"; hp.frequency.value = 5000; env(g, t, v, 0.005, d / 4.6);
          nz.connect(hp).connect(g).connect(bus.crash);
        }
        function sleigh(t, v) {
          for (const dt of [0, 0.012, 0.027]) {
            const nz = noiseSrc(t + dt, t + dt + 0.2), bp = o.createBiquadFilter(), g = o.createGain();
            bp.type = "bandpass"; bp.frequency.value = 9000 + rnd() * 2000; bp.Q.value = 3; env(g, t + dt, v, 0.002, 0.03);
            nz.connect(bp).connect(g).connect(bus.sleigh);
          }
        }
        function riser(t, d, v) {
          const nz = noiseSrc(t, t + d + 0.05), bp = o.createBiquadFilter(), g = o.createGain();
          bp.type = "bandpass"; bp.Q.value = 1.4;
          bp.frequency.setValueAtTime(400, t); bp.frequency.exponentialRampToValueAtTime(7000, t + d);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + d - 0.02); g.gain.linearRampToValueAtTime(0, t + d);
          nz.connect(bp).connect(g).connect(bus.riser);
        }
        master.gain.value = 0.8;
        const play = (e) => {
          const ns = Array.isArray(e.n) ? e.n : [e.n];
          if (TONES[e.k]) ns.forEach((n) => struck(e.k, e.t, hz(n), e.v / Math.sqrt(ns.length)));
          else if (e.k === "pad") strings("pad", e.t, ns, e.d, e.v, e);
          else if (e.k === "lead") strings("lead", e.t, ns, e.d, e.v * 1.4, { a: 0.12, r: 0.5, cut: 2400, vib: 9 });
          else if (e.k === "bass") bass(e.t, e.n, e.d, e.v);
          else if (e.k === "timp") timp(e.t, e.n, e.v);
          else if (e.k === "crash") crash(e.t, e.d, e.v);
          else if (e.k === "sleigh") sleigh(e.t, e.v);
          else if (e.k === "riser") riser(e.t, e.d, e.v);
          else if (e.k === "hush") { // the half second of nothing before the burst: reverb tails too
            for (const [g, v0] of [[master.gain, 0.8], [wet.gain, 0.5]]) { g.setValueAtTime(v0, e.t - 0.04); g.linearRampToValueAtTime(0, e.t + 0.03); g.setValueAtTime(0, e.t + e.d - 0.005); g.linearRampToValueAtTime(v0, e.t + e.d); }
          } else if (e.k === "fade") { master.gain.setValueAtTime(0.8, e.t); master.gain.linearRampToValueAtTime(0, e.t + e.d); }
        };
        // notes are made a second ahead, not all at the start: thousands of
        // waiting nodes would each be worked on all the way through
        const evs = score().sort((a, b) => a.t - b.t);
        let ei = 0;
        const upTo = (t) => { while (ei < evs.length && evs[ei].t < t) play(evs[ei++]); };
        for (const e of evs) if (e.k === "hush" || e.k === "fade") play(e);
        evs.splice(0, evs.length, ...evs.filter((e) => e.k !== "hush" && e.k !== "fade"));
        upTo(1);
        for (let sec = 1; sec < len / SR; sec++) o.suspend(sec).then(() => { upTo(sec + 1); o.resume(); });
        const out = await o.startRendering();
        // up to just under full scale
        let peak = 0;
        for (let ch = 0; ch < 2; ch++) { const d = out.getChannelData(ch); for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i])); }
        const k = peak > 0 ? 0.89 / peak : 1;
        for (let ch = 0; ch < 2; ch++) { const d = out.getChannelData(ch); for (let i = 0; i < d.length; i++) d[i] *= k; }
        buf = out;
        return out;
      }

      /* playing it along with the film ---------------------------------- */
      function unlock() { if (!ac) ac = new AudioContext(); if (ac.state !== "running") ac.resume(); }
      function stop() { if (src) { try { src.stop(); } catch (_) {} src.disconnect(); src = null; } }
      function sync(t, on) {
        t = Math.max(0, t); // the source refuses a negative offset
        if (!buf || !ac || ac.state !== "running" || muted || !on || t >= buf.duration) { stop(); return; }
        if (src && Math.abs(ac.currentTime - at0 + off0 - t) < 0.08) return;
        stop();
        src = ac.createBufferSource(); src.buffer = buf; src.connect(ac.destination);
        at0 = ac.currentTime; off0 = t; src.start(0, t);
      }
      // the score as a 16-bit WAV file, from 0 s, to put under the recording
      function wav() {
        const n = buf.length, L = buf.getChannelData(0), R = buf.getChannelData(1);
        const dv = new DataView(new ArrayBuffer(44 + n * 4));
        const str = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
        str(0, "RIFF"); dv.setUint32(4, 36 + n * 4, true); str(8, "WAVE"); str(12, "fmt ");
        dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 2, true); dv.setUint32(24, SR, true);
        dv.setUint32(28, SR * 4, true); dv.setUint16(32, 4, true); dv.setUint16(34, 16, true); str(36, "data"); dv.setUint32(40, n * 4, true);
        for (let i = 0, p = 44; i < n; i++, p += 4) {
          dv.setInt16(p, Math.max(-1, Math.min(1, L[i])) * 32767, true);
          dv.setInt16(p + 2, Math.max(-1, Math.min(1, R[i])) * 32767, true);
        }
        return new Blob([dv], { type: "audio/wav" });
      }
      return {
        render, sync, unlock, wav,
        clear() { stop(); buf = null; }, // a new tree, or new entries: render again
        get ready() { return !!buf; },
        get muted() { return muted; },
        set muted(m) { muted = m; if (m) stop(); },
      };
    })();

    /* --- the player --------------------------------------------------- */
    function size() {
      S.vw = innerWidth; S.vh = innerHeight; S.dpr = Math.min(2, devicePixelRatio || 1);
      const w = Math.round(S.vw * S.dpr), h = Math.round(S.vh * S.dpr);
      if (S.cv.width !== w || S.cv.height !== h) { S.cv.width = w; S.cv.height = h; }
    }
    function advance(d) {
      S.t += d;
      for (const f of S.snow) { f.y += f.v * d; f.x += Math.sin(S.t * 0.6 + f.ph) * 0.004 * d; if (f.y > 1.02) { f.y = -0.02; f.x = S.rnd(); } }
      S.ov = [];
      step(S.t, d);
    }
    function seek(to) {
      to = clamp(to, 0, T.OUT);
      size();
      Object.assign(S, { t: 0, ov: [], done: new Set(), years: null, rnd: seeded(2027) });
      prep(filmList);
      while (S.t + DT <= to) advance(DT);
      if (to - S.t > 1e-6) advance(to - S.t);
      render(); ui();
    }
    function tick(now) {
      if (!S.on) return;
      if (!S.paused) {
        const dt = clamp((now - S.last) / 1000, 0, 0.05); // a frame stamped before start would step back
        advance(dt);
        if (S.t >= T.OUT) S.paused = true;
        render(); ui();
      }
      Score.sync(S.t, !S.paused);
      S.last = now;
      S.raf = requestAnimationFrame(tick);
    }

    let barHidden = false;
    function toggleBar() {
      barHidden = !barHidden;
      if (S.bar) { S.bar.style.opacity = barHidden ? "0" : "1"; S.bar.style.pointerEvents = barHidden ? "none" : ""; }
      if (S.root) S.root.style.cursor = barHidden ? "none" : "";
    }

    return {
      start, stop, prepare,
      get on() { return S.on; },
      togglePause() { toggle(); },
      seek(to) { if (S.on) seek(to); },
      get t() { return S.t; },
      pause() { if (S.on) { S.paused = true; ui(); } },
      unpause() { if (S.on) { S.paused = false; S.last = performance.now(); ui(); } },
      toggleBar,
      toggleSound() { if (S.on) S.sndBtn.click(); },
    };
  })();

  document.addEventListener("keydown", (ev) => {
    if (!Film.on) return;
    const k = ev.key;
    if (k === "Escape") { ev.preventDefault(); ev.stopPropagation(); Film.stop(); }
    else if (k === " ") { ev.preventDefault(); ev.stopPropagation(); Film.togglePause(); }
    else if (k === "ArrowLeft" || k === "ArrowRight") { ev.preventDefault(); ev.stopPropagation(); Film.seek(Film.t + (k === "ArrowLeft" ? -2 : 2)); }
    else if (k === "," || k === ".") { ev.preventDefault(); ev.stopPropagation(); Film.pause(); Film.seek(Film.t + (k === "," ? -1/30 : 1/30)); }
    else if (k === "r" || k === "R" || k === "Home") { ev.preventDefault(); ev.stopPropagation(); Film.seek(0); Film.unpause(); }
    else if (k === "m" || k === "M") { ev.preventDefault(); ev.stopPropagation(); Film.toggleSound(); }
    else if (k === "f" || k === "F") { ev.preventDefault(); ev.stopPropagation(); (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); }
    else if (k === "h" || k === "H") { ev.preventDefault(); ev.stopPropagation(); Film.toggleBar(); }
  }, true);

  /* ------------------------------------------------------------------ */
  /* Play menu                                                           */
  /* ------------------------------------------------------------------ */
  // One Play button in the dock; it asks which of the two to watch. They are
  // different things (docs/gameplay.md 2.5): Replay opens the ornaments one by
  // one, as long as you like; the finale is the short film made from them.
  // On a phone held upright there is no Play button: the music button opens
  // this menu instead, and the menu gains the music switch (.pm-music).
  const playBtn = $("openPlay"), playMenu = $("playMenu");
  const menuAnchor = () => (PHONE_PORT.matches ? $("musicBtn") : playBtn);
  function setPlayMenu(open) {
    if (open && (busy || showing || Film.on)) return;
    if (open && !introDone) finishIntro();
    playMenu.hidden = !open;
    const anchor = menuAnchor();
    for (const b of [playBtn, $("musicBtn")]) b.removeAttribute("aria-expanded");
    anchor.setAttribute("aria-expanded", String(open));
    if (!open) return;
    // above the button that opened it, its right edge in line with the button's
    const r = anchor.getBoundingClientRect();
    playMenu.style.right = Math.max(8, document.documentElement.clientWidth - r.right) + "px";
    playMenu.style.bottom = (innerHeight - r.top + 10) + "px";
    playMenu.querySelector("button").focus({ preventScroll: true });
  }
  playBtn.addEventListener("click", () => setPlayMenu(playMenu.hidden));
  playMenu.addEventListener("click", (ev) => {
    const b = ev.target.closest("button[data-play]");
    if (!b) return;
    // the music switch keeps the menu open, so the new state shows
    if (b.dataset.play === "music") { setMusic(!musicOn); return; }
    setPlayMenu(false);
    if (b.dataset.play === "replay") startShow(); else Film.start();
  });
  document.addEventListener("pointerdown", (ev) => {
    if (!playMenu.hidden && !ev.target.closest("#playMenu, #openPlay, #musicBtn")) setPlayMenu(false);
  });
  document.addEventListener("keydown", (ev) => {
    if (playMenu.hidden) return;
    if (ev.key === "Escape") { const a = menuAnchor(); setPlayMenu(false); a.focus(); }
    else if (ev.key === "ArrowDown" || ev.key === "ArrowUp") {
      const items = [...playMenu.querySelectorAll("button")];
      const i = items.indexOf(document.activeElement);
      items[(i + (ev.key === "ArrowDown" ? 1 : -1) + items.length) % items.length].focus();
      ev.preventDefault();
    }
  });
  addEventListener("resize", () => setPlayMenu(false));

  /* music on/off */
  let musicOn = lsGet("tree2026.music", true);
  function setMusic(on) {
    musicOn = on;
    lsSet("tree2026.music", on);
    $("musicBtn").setAttribute("aria-pressed", String(on));
    labelMusicBtn(); markMusicItem();
    if (on && introDone) Music.play(); else if (!on) Music.stop();
  }
  // On a phone the button opens the Play menu, so it is named for that; its
  // look (aria-pressed: the crossed-out note) still shows whether music is on.
  function labelMusicBtn() {
    const b = $("musicBtn"), phone = PHONE_PORT.matches;
    b.setAttribute("aria-label", phone ? tr("playMusic") : musicOn ? tr("musicOn") : tr("musicOff"));
    if (phone) { b.setAttribute("aria-haspopup", "menu"); b.setAttribute("aria-controls", "playMenu"); }
    else { b.removeAttribute("aria-haspopup"); b.removeAttribute("aria-controls"); b.removeAttribute("aria-expanded"); }
  }
  PHONE_PORT.addEventListener("change", () => labelMusicBtn());
  // the switch inside the Play menu, used on phones
  function markMusicItem() {
    const item = playMenu.querySelector(".pm-music");
    item.setAttribute("aria-checked", String(musicOn));
    $("pmMusic").textContent = musicOn ? tr("musicOn") : tr("musicOff");
    $("pmMusicSub").textContent = musicOn ? tr("musicTapOff") : tr("musicTapOn");
  }
  markMusicItem(); labelMusicBtn();
  $("musicBtn").addEventListener("click", () => {
    if (PHONE_PORT.matches) setPlayMenu(playMenu.hidden);
    else setMusic(!musicOn);
  });

  /* ------------------------------------------------------------------ */
  /* Language (i18n.js)                                                  */
  /* ------------------------------------------------------------------ */
  // EN / 中文 at the top of "Make it yours". i18n.js has already redone the
  // page's fixed words; here go the ones script wrote.
  const langSeg = $("langSeg");
  function markLang() {
    for (const b of langSeg.querySelectorAll("[data-lang]")) b.setAttribute("aria-checked", String(b.dataset.lang === window.I18N.lang));
  }
  markLang();
  langSeg.addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-lang]");
    if (b) window.I18N.set(b.dataset.lang);
  });
  addEventListener("langchange", () => {
    markLang();
    localizeWelcome();
    for (const o of orns.values()) {
      labelOrnament(o.el, o.e);
      const eg = o.el.querySelector(".orn-eg");
      if (eg && o.e.sample && !o.e.welcome && o.e.kind !== "hook") eg.textContent = tr("exampleBadge");
    }
    updateCount();
    $("keepBtn").setAttribute("aria-label", tr("keepBtn"));
    labelMusicBtn(); markMusicItem();
    setCardType(cardKind);
    setEditing(editing);
    // the header and the bars change width: measure again, as on a resize
    reserveTop();
    layoutDock();
    dispatchEvent(new Event("resize"));
  });

  /* ------------------------------------------------------------------ */
  /* Intro: tap to light the tree                                        */
  /* ------------------------------------------------------------------ */
  let introTimers = [];
  // Each intro comes with trees that suit it: snow gathers and fireflies settle
  // into the light tree; the shooting star and the spiral garland need a solid
  // tree, whose string lights they switch on.
  //   shuffle - (default) a random intro + tree pair on every visit
  //   meteor, spiral, gather, fireflies - always this intro, with a tree that suits it
  // Saved per device, so a fixed intro stays until it is changed.
  const INTROS = ["shuffle", "meteor", "spiral", "gather", "fireflies"];
  const SOLID_TREES = ["storybook", "paper", "lowpoly"];
  const LIGHT_INTROS = ["gather", "fireflies"], SOLID_INTROS = ["meteor", "spiral"];
  let introMode = lsGet("tree2026.intro", "shuffle");
  if (!INTROS.includes(introMode)) introMode = "shuffle";
  let curIntro = "meteor";
  function setIntroMode(m) {
    introMode = INTROS.includes(m) ? m : "shuffle";
    lsSet("tree2026.intro", introMode);
    segSet("intro", introMode);
  }
  const pickOne = (a) => a[(Math.random() * a.length) | 0];
  const introsFor = (tree) => (tree === "lights" ? LIGHT_INTROS : SOLID_INTROS);
  const introSuits = (m, tree) => introsFor(tree).includes(m);
  function pickIntro() {
    // shuffle: the tree is already random (see boot), so the intro follows it
    if (introMode === "shuffle") { curIntro = pickOne(introsFor(treeStyle)); return; }
    curIntro = introMode;
    if (introSuits(curIntro, treeStyle)) return;
    setTreeStyle(LIGHT_INTROS.includes(curIntro) ? "lights" : pickOne(SOLID_TREES), false);
  }
  function prepareIntro() {
    introTimers.forEach(clearTimeout); introTimers = [];
    introDone = false; tweens = [];
    intro.reveal = 0; intro.lights = 0; intro.fx = null;
    treeSnow.clear(); // the scene starts bare and gathers snow again
    pickIntro();
    intro.dir = curIntro === "meteor" ? "down" : "fade"; // spiral and fireflies light from the bottom up
    document.body.classList.add("pre-intro", "star-off");
    for (const o of orns.values()) o.el.classList.remove("is-drop");
    const gate = $("gate");
    gate.hidden = false; gate.classList.remove("is-leaving");
    $("lightBtn").focus({ preventScroll: true });
  }
  const at = (ms, fn) => introTimers.push(setTimeout(fn, ms));
  // the star's chime in the intro is high-pitched, so it plays softer than the other chimes
  function starOn(notes) { document.body.classList.remove("star-off"); chime(notes, 0.05); burst(starEl, 14, true); }
  function startIntro() {
    const short = lsGet("tree2026.seen", false) && !replayFull;
    replayFull = false;
    lsSet("tree2026.seen", true);
    if (musicOn) Music.play();
    const gate = $("gate");
    gate.classList.add("is-leaving");
    at(700, () => { gate.hidden = true; });
    const T = short ? 0.5 : 1, now = performance.now();
    if (curIntro === "meteor") {
      // a shooting star crosses the sky, lands on top, and lights the tree from the top down
      const fly = 1600 * T, land = 400 * T + fly;
      intro.fx = { type: "meteor", t0: now + 400 * T, dur: fly };
      at(land, () => starOn([1568, 2093, 2637]));
      tween(intro, "reveal", 1, 1500 * T, land + 120 * T);
      tween(intro, "lights", 1, 1700 * T, land + 300 * T);
      at(land + 1500 * T, () => dropOrnaments(T));
    } else if (curIntro === "spiral") {
      // the tree appears unlit, then a spark runs up the garland from the bottom,
      // switching each light on as it passes, and becomes the star at the top
      tween(intro, "reveal", 1, 900 * T, 150 * T);
      const t0 = now + 900 * T, dur = 3200 * T;
      intro.fx = { type: "spiral", t0, dur, notes: 0 };
      at(900 * T + dur, () => { intro.fx = null; intro.lights = 1; starOn([1318.5, 1568, 2093]); });
      at(900 * T + dur + 250 * T, () => dropOrnaments(T));
    } else if (curIntro === "fireflies") {
      // warm fireflies drift up from the ground and settle into the tree,
      // bottom first; the tree glows in where they land
      if (!particles) buildParticles();
      const body = particles.filter((p) => !p.o);
      const flies = Array.from({ length: 150 }, () => {
        const tp = body[(Math.random() * body.length) | 0];
        return {
          tp, sx: innerWidth * (0.05 + Math.random() * 0.9), sy: innerHeight * (1.02 + Math.random() * 0.12),
          d: ((1 - tp.h) * 1500 + Math.random() * 500) * T, dur: (1700 + Math.random() * 500) * T,
          amp: 18 + Math.random() * 40, fq: 1.5 + Math.random() * 2.5, ph: Math.random() * TAU,
          r: 1.2 + Math.random() * 1.6, col: Math.random() < 0.75 ? "255,206,120" : "232,240,150",
        };
      });
      const t0 = now + 250 * T, end = 250 * T + 2000 * T + 2200 * T;
      intro.fx = { type: "fireflies", t0, flies, T };
      tween(intro, "reveal", 1, 2000 * T, 250 * T + 1500 * T);
      tween(intro, "lights", 1, 2000 * T, 250 * T + 1500 * T);
      at(end, () => starOn([1046.5, 1318.5, 1568]));
      at(end + 250 * T, () => dropOrnaments(T));
    } else {
      // falling snow swirls together into the shape of the tree
      const parts = Array.from({ length: 340 }, () => ({
        sx: Math.random() * innerWidth, sy: Math.random() * innerHeight * 0.9,
        h: Math.sqrt(0.01 + Math.random() * 0.99), a: (Math.random() - 0.5) * 2.8,
        d: Math.random() * 600 * T, sw: (Math.random() - 0.5) * 120, r: 1 + Math.random() * 1.6,
      }));
      const dur = 2100 * T;
      intro.fx = { type: "gather", t0: now + 300 * T, dur, parts };
      tween(intro, "reveal", 1, 1100 * T, 300 * T + dur - 300 * T);
      tween(intro, "lights", 1, 1500 * T, 300 * T + dur + 200 * T);
      at(300 * T + dur + 900 * T, () => starOn([1046.5, 1568, 2093]));
      at(300 * T + dur + 1150 * T, () => dropOrnaments(T));
    }
  }
  function drawIntroFx(now) {
    const fx = intro.fx, c = sctx, sr = stage.getBoundingClientRect(), G = geo();
    if (now < fx.t0) return;
    c.globalCompositeOperation = "lighter";
    if (fx.type === "meteor") {
      const tx = sr.left + G.cx, ty = sr.top + G.apexY;
      const sx = innerWidth * 0.04, sy = innerHeight * 0.05;
      const cx = sx + (tx - sx) * 0.62, cy = sy + (ty - sy) * 0.02;
      const pt = (u) => { const e = Math.pow(clamp(u, 0, 1), 1.6); return [(1 - e) ** 2 * sx + 2 * (1 - e) * e * cx + e * e * tx, (1 - e) ** 2 * sy + 2 * (1 - e) * e * cy + e * e * ty]; };
      const q = (now - fx.t0) / fx.dur;
      if (q <= 1) {
        for (let k = 30; k >= 1; k--) { // the tail
          const u = q - k * 0.012;
          if (u < 0) continue;
          const [x, y] = pt(u), a = 1 - k / 30, sz = 2 + 11 * a;
          c.globalAlpha = a * 0.75;
          c.drawImage(sprite("255,222,160"), x - sz, y - sz, sz * 2, sz * 2);
          if (k % 3 === 0 && Math.random() < 0.6) { // sparks shed along the way
            c.globalAlpha = a * 0.9;
            c.drawImage(sprite("255,240,210"), x + (Math.random() - 0.5) * 14 - 3, y + (Math.random() - 0.5) * 14 - 3, 6, 6);
          }
        }
        const [hx, hy] = pt(q);
        c.globalAlpha = 1;
        c.drawImage(sprite("255,236,190"), hx - 18, hy - 18, 36, 36);
      } else {
        const f = (now - fx.t0 - fx.dur) / 800;
        if (f >= 1) intro.fx = null;
        else {
          const r = 24 + f * 220, g = c.createRadialGradient(tx, ty, 0, tx, ty, r);
          g.addColorStop(0, `rgba(255,236,190,${0.85 * (1 - f)})`); g.addColorStop(1, "rgba(255,236,190,0)");
          c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(tx, ty, r, 0, TAU); c.fill();
        }
      }
    } else if (fx.type === "spiral") {
      // drawn on the tree canvas (see drawSpark) so it can pass in front of the
      // tree; here it only moves the "lit up to" line and plays a rising note per turn
      const u = clamp((now - fx.t0) / fx.dur, 0, 1);
      intro.lights = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      const turn = Math.floor(sparkH() * GARLAND_TURNS);
      if (fx.turn !== undefined && turn < fx.turn) {
        const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
        chime([scale[Math.min(scale.length - 1, fx.notes++)]], 0.035);
      }
      fx.turn = turn;
    } else if (fx.type === "fireflies") {
      let alive = false;
      const tt = now / 1000;
      for (const f of fx.flies) {
        const u = (now - fx.t0 - f.d) / f.dur;
        if (u < 0) { alive = true; continue; }
        const land = (now - fx.t0 - f.d - f.dur) / (500 * fx.T); // fades into the tree after landing
        if (land >= 1) continue;
        alive = true;
        const e = 1 - Math.pow(1 - clamp(u, 0, 1), 3);
        const t = project(f.tp.h, f.tp.th + rot, G, 1);
        const tx = sr.left + t.x, ty = sr.top + t.y;
        const wob = Math.sin(tt * f.fq + f.ph) * f.amp * (1 - e);
        const x = lerp(f.sx, tx, e) + wob, y = lerp(f.sy, ty, Math.pow(e, 0.8));
        const blink = u < 1 ? 0.45 + 0.55 * Math.max(0, Math.sin(tt * f.fq * 1.7 + f.ph)) : 1;
        const sz = f.r * (4 + (u >= 1 ? 2 * (1 - clamp(land, 0, 1)) : 0));
        c.globalAlpha = blink * (land > 0 ? 1 - land : 1) * clamp(u * 4, 0, 1);
        c.drawImage(sprite(f.col), x - sz, y - sz, sz * 2, sz * 2);
      }
      if (!alive) intro.fx = null;
    } else if (fx.type === "gather") {
      const end = fx.t0 + fx.dur + 700;
      if (now > end) intro.fx = null;
      const fade = clamp(1 - (now - fx.t0 - fx.dur) / 700, 0, 1);
      for (const p of fx.parts) {
        const u = clamp((now - fx.t0 - p.d) / (fx.dur - 600), 0, 1);
        const e = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        const t = project(p.h, p.a, G, 1);
        const tx = sr.left + t.x, ty = sr.top + t.y;
        const sw = Math.sin(e * Math.PI) * p.sw;
        const x = lerp(p.sx, tx, e) + sw, y = lerp(p.sy, ty, e) - Math.abs(sw) * 0.3;
        const sz = p.r * (3 + 2 * Math.sin(e * Math.PI));
        c.globalAlpha = 0.85 * fade;
        c.drawImage(sprite(e > 0.85 ? "255,226,160" : "236,244,250"), x - sz, y - sz, sz * 2, sz * 2);
      }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }
  // The garland's spark: rides the string lights' own spiral (see `lights`),
  // so it passes exactly over each bulb as that bulb comes on.
  const sparkH = () => clamp(1 - intro.lights * 1.08, 0, 1);
  function drawSpark(c, G) {
    const h = sparkH();
    c.globalCompositeOperation = "lighter";
    for (let k = 22; k >= 0; k--) { // a tail trailing back down the garland
      const hh = Math.min(1, h + k * 0.006), phi = hh * GARLAND_TURNS * TAU + rot, z = Math.cos(phi);
      const p = project(hh, phi, G, 1.04), a = (1 - k / 23) * clamp((z + 0.35) / 0.6, 0.1, 1);
      const zs = 0.8 + 0.2 * z;
      if (k) {
        const sz = 14 * U * zs * (1 - k / 30);
        c.globalAlpha = a * 0.7;
        c.drawImage(sprite("255,214,150"), p.x - sz, p.y - sz, sz * 2, sz * 2);
      } else { // the head: a wide warm halo and a hot core
        const halo = 60 * U * zs, core = 22 * U * zs, flick = 0.85 + 0.15 * Math.sin(performance.now() / 45);
        c.globalAlpha = a * 0.55 * flick;
        c.drawImage(sprite("255,200,120"), p.x - halo, p.y - halo, halo * 2, halo * 2);
        c.globalAlpha = a;
        c.drawImage(sprite("255,246,220"), p.x - core, p.y - core, core * 2, core * 2);
      }
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = "source-over";
  }
  function dropOrnaments(T) {
    const list = [...orns.values()].sort((a, b) => a.ht - b.ht);
    const step = Math.min(70, 1300 / Math.max(1, list.length)) * T;
    list.forEach((o, i) => { o.el.style.setProperty("--di", Math.round(i * step) + "ms"); o.el.classList.add("is-drop"); });
    document.body.classList.remove("pre-intro");
    at(list.length * step + 900 * T, () => { introDone = true; });
  }
  function finishIntro() {
    introTimers.forEach(clearTimeout); introTimers = []; tweens = [];
    intro.reveal = 1; intro.lights = 1; intro.fx = null;
    document.body.classList.remove("pre-intro", "star-off");
    for (const o of orns.values()) o.el.classList.remove("is-drop");
    $("gate").hidden = true;
    introDone = true;
  }
  let replayFull = false;
  $("lightBtn").addEventListener("click", () => startIntro());
  // a tap during the intro skips to the end
  stage.addEventListener("click", () => { if (!introDone && $("gate").hidden) finishIntro(); });

  /* ------------------------------------------------------------------ */
  /* Hanging a new ornament: letter → envelope → flies to the tree      */
  /* ------------------------------------------------------------------ */
  const anim = (el, kf, opts) => el.animate(kf, { fill: "forwards", easing: "cubic-bezier(.2,.8,.2,1)", ...opts }).finished;

  function fromSheet(el, from) {
    const r = el.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (r.left + r.width / 2);
    const dy = from.top + from.height / 2 - (r.top + r.height / 2);
    const s = Math.min(3, from.width / r.width);
    return [{ transform: `translate(${dx}px,${dy}px) scale(${s})`, opacity: 0.2 }, { transform: "none", opacity: 1 }];
  }

  async function letterIntoEnvelope(e, from) {
    const fly = document.createElement("div");
    const col = cardColor(e);
    fly.className = "flyer flyer-card " + col;
    fly.style.setProperty("--envc", CARD_HEX[col]);
    const snippet = e.memory || e.hope || e.thanksWhy || (e.thanksTo ? "Thank you, " + e.thanksTo : "");
    fly.innerHTML = '<div class="fe-back"></div><div class="fe-letter"><p class="fe-text"></p><p class="fe-sign"></p></div><div class="fe-front"></div><div class="fe-flap"></div><div class="fe-seal"></div>';
    fly.querySelector(".fe-text").textContent = snippet.length > 80 ? snippet.slice(0, 78) + "…" : snippet;
    fly.querySelector(".fe-sign").textContent = signed(e);
    fly.querySelector(".fe-seal").textContent = sealLetter(e);
    document.body.appendChild(fly);
    const letter = fly.querySelector(".fe-letter"), flap = fly.querySelector(".fe-flap"), seal = fly.querySelector(".fe-seal");
    const parts = fly.querySelectorAll(".fe-back, .fe-front, .fe-flap");
    parts.forEach((p) => anim(p, [{ opacity: 0, translate: "0 24px" }, { opacity: 1, translate: "0 0" }], { duration: 500, delay: 250 }));
    await anim(letter, fromSheet(letter, from), { duration: 700 });
    await anim(letter, [{ transform: "translateY(0)" }, { transform: "translateY(71%)" }], { duration: 650, easing: "cubic-bezier(.5,0,.3,1)" });
    flap.style.zIndex = "4";
    await anim(flap, [{ transform: "rotateX(180deg)" }, { transform: "rotateX(0deg)" }], { duration: 450 });
    anim(seal, [{ opacity: 0, transform: "translate(-50%,-50%) scale(2.6)" }, { opacity: 1, transform: "translate(-50%,-50%) scale(1)" }], { duration: 320, easing: "cubic-bezier(.5,0,.75,0)" });
    await sleep(300);
    thump();
    await anim(fly, [{ rotate: "0deg" }, { rotate: "-3deg" }, { rotate: "2deg" }, { rotate: "0deg" }], { duration: 280, fill: "none" });
    await sleep(250);
    return fly;
  }

  async function developPolaroid(e, from) {
    const fly = document.createElement("div");
    fly.className = "flyer flyer-photo";
    fly.innerHTML = '<div class="fp-card"><div class="fp-img"></div><p class="fp-cap"></p></div><span class="fp-peg"></span>';
    fly.querySelector(".fp-img").style.backgroundImage = cssUrl(e.thumb);
    const cap = e.caption || "";
    fly.querySelector(".fp-cap").textContent = cap.length > 40 ? cap.slice(0, 38) + "…" : cap;
    document.body.appendChild(fly);
    const card = fly.querySelector(".fp-card"), peg = fly.querySelector(".fp-peg");
    await anim(card, fromSheet(card, from), { duration: 700 });
    fly.classList.add("is-developing");
    await sleep(1400);
    await anim(peg, [{ opacity: 0, transform: "translate(-50%,-60px)" }, { opacity: 1, transform: "translate(-50%,0)" }], { duration: 320, easing: "cubic-bezier(.34,1.56,.64,1)" });
    tick();
    await sleep(300);
    return fly;
  }

  function flyTo(fly, o) {
    return new Promise((res) => {
      const r = fly.getBoundingClientRect();
      const sx = r.left + r.width / 2, sy = r.top + r.height / 2;
      fly.style.left = "0px"; fly.style.top = "0px"; fly.style.translate = "none";
      const dur = 1150, t0 = performance.now();
      let lastSpark = 0;
      const stepF = (now) => {
        const q = Math.min(1, (now - t0) / dur), e = q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
        const sr = stage.getBoundingClientRect();
        const tx = sr.left + o.x, ty = sr.top + o.y;
        const cx = (sx + tx) / 2 + (tx > sx ? -1 : 1) * innerWidth * 0.08, cy = Math.min(sy, ty) - innerHeight * 0.22;
        const x = (1 - e) * (1 - e) * sx + 2 * (1 - e) * e * cx + e * e * tx;
        const y = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * cy + e * e * ty;
        const k = lerp(1, o.sz / r.width, e);
        fly.style.transform = `translate(${x - r.width / 2}px,${y - r.height / 2}px) scale(${k}) rotate(${Math.sin(q * Math.PI * 2) * 8}deg)`;
        if (now - lastSpark > 28 && q < 0.97) {
          lastSpark = now;
          const s = document.createElement("span");
          s.className = "trail";
          s.style.left = x + (Math.random() - 0.5) * 16 + "px"; s.style.top = y + (Math.random() - 0.5) * 16 + "px";
          document.body.appendChild(s);
          s.addEventListener("animationend", () => s.remove());
        }
        if (q < 1) requestAnimationFrame(stepF); else res();
      };
      requestAnimationFrame(stepF);
    });
  }

  // The first real ornament takes over from the welcome card: as it flies in,
  // the welcome card rises into the star and goes out as a few sparks of
  // light, and the new one lands where it hung (both are the tree's first slot).
  function welcomeAway(w) {
    w.el.classList.add("is-leaving");
    w.ht = 0;   // placeOrnaments eases it up the tree to the apex, under the star
    setTimeout(() => {
      burst(starEl, 10, true);
      w.el.remove();
      if (orns.get(w.e.id) === w) orns.delete(w.e.id);
    }, 950);
  }

  async function celebrate(entry, from) {
    busy = true; vel = 0;
    // Kept on the tree through render() below, until it has made way.
    const welcome = entries.length === 0 ? orns.get(WELCOME.id) : null;
    if (welcome) welcome.leaving = true;
    // A background refresh can, in a narrow window, have put this very entry
    // on the tree already. Take that copy off so the hanging animation runs once.
    const early = orns.get(entry.id);
    if (early) { early.el.remove(); orns.delete(entry.id); }
    entries = entries.filter((x) => x.id !== entry.id);
    entries.push(entry);
    const o = addOrnament(entry, true);
    render();
    const spun = spinTo(o.th, 1900);
    let fly = null;
    try {
      fly = entry.kind === "card" ? await letterIntoEnvelope(entry, from) : await developPolaroid(entry, from);
      await spun;
      if (welcome) welcomeAway(welcome);
      if (fly) { await flyTo(fly, o); fly.remove(); }
    } catch { if (fly) fly.remove(); }
    if (welcome && orns.get(WELCOME.id) === welcome && !welcome.el.classList.contains("is-leaving")) welcomeAway(welcome);
    o.el.classList.remove("is-pending");
    o.el.classList.add("is-hanging");
    setTimeout(() => o.el.classList.remove("is-hanging"), 1700);
    burst(o.el, 16);
    addRipple(o.x, o.y);
    starBounce();
    chime([783.99, 1174.66, 1568]);
    const num = $("countNum");
    num.classList.remove("bump"); void num.offsetWidth; num.classList.add("bump");
    toast(entry.kind === "card" ? tr("cardHung") : tr("photoHung"));
    busy = false;
  }

  /* ------------------------------------------------------------------ */
  /* Add an ornament                                                     */
  /* ------------------------------------------------------------------ */
  const addDialog = $("addDialog"), addForm = $("addForm");
  let kind = "card";
  let picked = null; // { photoBlob, thumbBlob, url }

  function setKind(k) {
    kind = k;
    $("tabCard").setAttribute("aria-selected", String(k === "card"));
    $("tabPhoto").setAttribute("aria-selected", String(k === "photo"));
    $("paneCard").hidden = k !== "card";
    $("panePhoto").hidden = k !== "photo";
    $("formError").hidden = true;
  }
  $("tabCard").addEventListener("click", () => setKind("card"));
  $("tabPhoto").addEventListener("click", () => setKind("photo"));

  // What the card is: a memory, a wish or a thank-you. One box for the words;
  // its label, and which extra fields show, follow the choice.
  const CARD_TEXT = {
    memory: { label: "memoryLabel", ph: "memoryPh" },
    hope: { label: "hopeLabel", ph: "hopePh" },
    thanks: { label: "thanksLabel", ph: "thanksPh" },
  };
  const typeButtons = [...$("cardType").querySelectorAll("[data-type]")];
  let cardKind = "memory";
  function setCardType(t) {
    cardKind = t;
    for (const b of typeButtons) {
      const on = b.dataset.type === t;
      b.setAttribute("aria-checked", String(on));
      b.tabIndex = on ? 0 : -1;
    }
    $("cardTextLabel").textContent = window.I18N.t(CARD_TEXT[t].label);
    $("fCardText").placeholder = window.I18N.t(CARD_TEXT[t].ph);
    $("thanksToField").hidden = t !== "thanks";
    $("cardDateField").hidden = t !== "memory";   // a wish or a thank-you has no day
  }
  $("cardType").addEventListener("click", (ev) => {
    const b = ev.target.closest("[data-type]");
    if (b) { setCardType(b.dataset.type); $("formError").hidden = true; }
  });
  $("cardType").addEventListener("keydown", (ev) => {   // arrow keys move along a radio group
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[ev.key];
    if (!step) return;
    ev.preventDefault();
    const i = typeButtons.findIndex((b) => b.dataset.type === cardKind);
    const next = typeButtons[(i + step + typeButtons.length) % typeButtons.length];
    setCardType(next.dataset.type); next.focus();
  });
  // The form's words as a card: only the chosen kind's field is filled.
  function cardFromForm() {
    const v = (id) => $(id).value.trim(), text = v("fCardText");
    return {
      name: v("fCardName"),
      date: cardKind === "memory" ? v("fCardDate") : "",
      memory: cardKind === "memory" ? text : "",
      hope: cardKind === "hope" ? text : "",
      thanksWhy: cardKind === "thanks" ? text : "",
      thanksTo: cardKind === "thanks" ? v("fThanksTo") : "",
    };
  }
  const cardIsEmpty = (c) => !c.memory && !c.hope && !c.thanksWhy && !c.thanksTo;

  /* "Hang an ornament": any number of cards and photos, up to MAX_ORNAMENTS in
     all (docs/design.md, decision 13). The examples don't count. */
  const realCount = () => entries.filter((e) => !e.sample).length;

  $("openAdd").addEventListener("click", () => {
    if (realCount() >= MAX_ORNAMENTS) {
      toast(tr("treeFull", { max: MAX_ORNAMENTS }));
      return;
    }
    openHangForm();
  });

  function openHangForm() {
    setEditing(null);
    showError("");
    restoreDraft();          // only ever set by a failed submit; usually a no-op
    for (const k of ["card", "photo"]) $(k === "card" ? "tabCard" : "tabPhoto").disabled = false;
    addDialog.showModal();
  }

  addDialog.addEventListener("click", (ev) => { if (ev.target === addDialog) addDialog.close(); });
  addForm.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", () => addDialog.close()));
  addDialog.addEventListener("close", () => setEditing(null));

  /* ------------------------------------------------------------------ */
  /* Editing an existing ornament                                        */
  /* ------------------------------------------------------------------ */
  // Reuses the "hang an ornament" sheet rather than introducing a second form,
  // so the fields, limits and counters stay in one place.
  let editing = null;   // { id, kind } while editing, otherwise null

  function setEditing(state) {
    editing = state;
    const on = state !== null;
    // The kind cannot change: a card cannot become a photo.
    $("tabCard").disabled = on;
    $("tabPhoto").disabled = on;
    $("tabCard").hidden = on && state.kind !== "card";
    $("tabPhoto").hidden = on && state.kind !== "photo";
    // The picture itself is not replaceable, so hide the file picker.
    $("drop").hidden = on;
    $("addTitle").textContent = on ? tr("editTitle") : tr("hangOrnament");
    $("submitBtn").textContent = on ? tr("saveChanges") : tr("hangIt");
  }

  async function openEdit(entry) {
    closeViewers();
    resetForm();
    setKind(entry.kind);
    if (entry.kind === "card") {
      const t = cardType(entry);
      setCardType(t);
      $("fCardText").value = (t === "memory" ? entry.memory : t === "hope" ? entry.hope : entry.thanksWhy) || "";
      $("fThanksTo").value = entry.thanksTo || "";
      $("fCardName").value = entry.name || "";
      $("fCardDate").value = entry.date || "";
    } else {
      $("fPhotoName").value = entry.name || "";
      $("fPhotoDate").value = entry.date || "";
      $("fCaption").value = entry.caption || "";
      updateCaptionCount();
    }
    setEditing({ id: entry.id, kind: entry.kind });
    addDialog.showModal();
  }

  // Applies an edited entry to the tree without rebuilding the ornament, so it
  // keeps its position on the tree.
  function refreshOrnament(entry) {
    const o = orns.get(entry.id);
    if (!o) return;
    Object.assign(o.e, entry);          // the click handler closes over o.e
    const ini = o.el.querySelector(".orn-ini");
    if (ini) { ini.textContent = initials(entry.name); ini.hidden = !ini.textContent; }
    labelOrnament(o.el, o.e);
  }


  const drop = $("drop"), fileInput = $("fFile");
  drop.addEventListener("click", () => fileInput.click());
  drop.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); fileInput.click(); } });
  drop.addEventListener("dragover", (ev) => { ev.preventDefault(); drop.classList.add("is-over"); });
  drop.addEventListener("dragleave", () => drop.classList.remove("is-over"));
  drop.addEventListener("drop", (ev) => { ev.preventDefault(); drop.classList.remove("is-over"); if (ev.dataTransfer.files[0]) pickFile(ev.dataTransfer.files[0]); });
  fileInput.addEventListener("change", () => { if (fileInput.files[0]) pickFile(fileInput.files[0]); });

  async function pickFile(file) {
    showError("");
    try {
      const img = await loadImage(file);
      const photoBlob = await resize(img, 1600, false);
      const thumbBlob = await resize(img, 320, true);
      if (picked) URL.revokeObjectURL(picked.url);
      picked = { photoBlob, thumbBlob, url: URL.createObjectURL(photoBlob) };
      $("dropPreview").src = picked.url;
      $("dropPreview").hidden = false;
      $("dropEmpty").hidden = true;
    } catch {
      showError(tr("badPhoto"));
    }
  }
  function loadImage(file) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); res(img); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error("decode")); };
      img.src = url;
    });
  }
  function resize(img, max, square) {
    const w = img.naturalWidth, h = img.naturalHeight;
    const c = document.createElement("canvas");
    const g = c.getContext("2d");
    if (square) {
      const m = Math.min(w, h); c.width = c.height = max;
      g.drawImage(img, (w - m) / 2, (h - m) / 2.6, m, m, 0, 0, max, max);
    } else {
      const sc = Math.min(1, max / Math.max(w, h));
      c.width = Math.round(w * sc); c.height = Math.round(h * sc);
      g.drawImage(img, 0, 0, c.width, c.height);
    }
    return new Promise((res) => c.toBlob(res, "image/jpeg", square ? 0.8 : 0.85));
  }

  const CAPTION_MAX = 140;
  function updateCaptionCount() {
    const n = $("fCaption").value.length;
    $("captionCount").textContent = `${n} / ${CAPTION_MAX}`;
    $("captionCount").classList.toggle("is-near", n > CAPTION_MAX - 20);
  }
  $("fCaption").addEventListener("input", updateCaptionCount);

  // `tone` "info" is for things that aren't the visitor's mistake, like a
  // restored draft: the same slot, without the alarm colours.
  function showError(msg, tone = "error") {
    const el = $("formError");
    el.textContent = msg;
    el.hidden = !msg;
    el.classList.toggle("is-info", tone === "info");
  }

  /* The words from a submission that didn't make it, so they aren't lost.

     Written only when a submit fails — on a network blip, while a redeploy
     restarts the backend, or when the server refuses (the per-person limit can
     be retried after taking an ornament down). Not written as you type: a
     half-finished message left sitting in the browser is the next person's to
     read on a shared machine, and typing something then thinking better of it
     shouldn't leave a trace. Text only; a photo stays on the visitor's device,
     so that one has to be picked again. */
  const LS_DRAFT = "tree2026.draft";
  const DRAFT_MAX_AGE = 7 * 24 * 3600 * 1000;

  function saveDraft(kindOf, values) {
    lsSet(LS_DRAFT, { kind: kindOf, cardKind, values, at: Date.now() });
  }
  function clearDraft() {
    try { localStorage.removeItem(LS_DRAFT); } catch { /* nothing we can do */ }
  }
  function takeDraft() {
    const d = lsGet(LS_DRAFT, null);
    if (!d || !d.values || Date.now() - (d.at || 0) > DRAFT_MAX_AGE) { clearDraft(); return null; }
    return d;
  }
  // Called when the form is opened fresh. Restores the fields and says so,
  // rather than silently filling boxes the visitor doesn't remember typing.
  // Skipped if anything is already typed in: the dialog keeps its contents when
  // closed, and whatever is in there now is newer than the draft.
  function restoreDraft() {
    const d = takeDraft();
    if (!d) return;
    const ids = Object.keys(d.values);
    if (ids.some((id) => $(id) && $(id).value.trim())) return;
    setKind(d.kind === "photo" ? "photo" : "card");
    for (const [id, value] of Object.entries(d.values)) {
      const el = $(id);
      if (el) el.value = value;
    }
    if (CARD_TEXT[d.cardKind]) setCardType(d.cardKind);
    updateCaptionCount();
    showError(d.kind === "photo"
      ? tr("draftPhoto")
      : tr("draftCard"), "info");
  }

  function resetForm() {
    addForm.reset();
    setCardType("memory");
    if (picked) URL.revokeObjectURL(picked.url);
    picked = null;
    $("dropPreview").hidden = true; $("dropPreview").removeAttribute("src");
    $("dropEmpty").hidden = false;
    updateCaptionCount();
    showError("");
  }

  addForm.addEventListener("submit", async (ev) => {
    ev.preventDefault();
    if (busy) return;
    const v = (id) => $(id).value.trim();
    let entry;
    const btn = $("submitBtn");

    // ---- editing an existing ornament ----
    if (editing) {
      const values = editing.kind === "card"
        ? cardFromForm()
        : { name: v("fPhotoName"), date: v("fPhotoDate"), caption: v("fCaption") };

      if (editing.kind === "card" && cardIsEmpty(values)) {
        showError(tr("writeFirst")); $("fCardText").focus(); return;
      }

      btn.disabled = true; btn.textContent = tr("saving");
      let updated;
        try {
        updated = await Store.edit(editing.id, values);
        keepNoteChange();
      } catch (err) {
        showError(err instanceof StoreError ? err.message : tr("saveChangesFailed"));
        return;
      } finally {
        btn.disabled = false; btn.textContent = tr("saveChanges");
      }

        const i = entries.findIndex((x) => x.id === editing.id);
      if (i >= 0) entries[i] = { ...entries[i], ...updated };
      refreshOrnament(entries[i >= 0 ? i : 0] || updated);
      addDialog.close();
      resetForm();
      toast(tr("updated"));
      return;
    }

    // Kept out here so the catch below can put the words in a draft. The field
    // ids double as the draft keys, which is what lets restoreDraft() put them
    // straight back.
    const typed = kind === "card"
      ? { fCardText: v("fCardText"), fThanksTo: v("fThanksTo"), fCardName: v("fCardName"), fCardDate: v("fCardDate") }
      : { fPhotoName: v("fPhotoName"), fPhotoDate: v("fPhotoDate"), fCaption: v("fCaption") };

    try {
      if (kind === "card") {
        const card = cardFromForm();
        if (cardIsEmpty(card)) { showError(tr("writeFirst")); $("fCardText").focus(); return; }
        btn.disabled = true; btn.textContent = "Hanging…";
        entry = await Store.addCard(card);
      } else {
        if (!picked) { showError(tr("choosePhotoFirst")); drop.focus(); return; }
        btn.disabled = true; btn.textContent = "Hanging…";
        entry = await Store.addPhoto({ photoBlob: picked.photoBlob, thumbBlob: picked.thumbBlob, caption: typed.fCaption, name: typed.fPhotoName, date: typed.fPhotoDate });
      }
    } catch (err) {
      // Nothing reached the tree. The dialog stays open with everything still
      // in it, so retrying is one more click; the draft is for the visitor who
      // gives up and closes the tab.
      saveDraft(kind, typed);
      showError(err instanceof StoreError ? err.message
                : tr("saveFailed"));
      return;
    } finally {
      btn.disabled = false; btn.textContent = tr("hangIt");
    }
    clearDraft();
    keepNoteChange();
    const from = addForm.getBoundingClientRect();
    addDialog.close();
    resetForm();
    celebrate(entry, from);
  });

  /* ------------------------------------------------------------------ */
  /* Toast                                                               */
  /* ------------------------------------------------------------------ */
  let toastTimer = null;
  function toast(msg) {
    const t = $("toast");
    t.textContent = msg; t.hidden = false;
    t.style.animation = "none"; void t.offsetWidth; t.style.animation = "";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { t.hidden = true; }, 3200);
  }

  /* ------------------------------------------------------------------ */
  /* Boot                                                                */
  /* ------------------------------------------------------------------ */
  // The header is positioned out of flow, so the space under it has to be
  // reserved explicitly. Measuring beats hardcoding: the title size is a clamp
  // on viewport width, the subtitle wraps to a different number of lines
  // depending on how wide the window is, and the header stacks vertically below
  // 560px. One measurement covers all of that.
  //
  // Never measured while the spin view is open. That view puts a shorter
  // sentence in a bigger handwritten font, and reserving space for *that* is
  // what used to make the tree jump on entering it. The default view's header
  // is the one that defines the layout.
  function reserveTop() {
    if (!topEl) return;
    const h = topEl.offsetHeight;
    if (h) document.documentElement.style.setProperty("--top-h", h + "px");
  }

  // The bottom-right corner. A CSS breakpoint can only guess, but the bars change
  // width (labels shorten on phones), so measure and give up room only when
  // things really stop fitting. Stages are described next to body[data-dock] in
  // style.css. Only positions change between stages, never sizes, so one
  // measurement is enough.
  const DOCK_GAP = 12; // least space between the primary bar and its neighbours
  function layoutDock() {
    const mainEl = dockMain;
    const side = $("dockSide"), music = $("musicBtn"), deco = $("decoBtn");
    if (!mainEl || !music || !deco) return;
    const rs = document.documentElement.style;
    // A phone on its side has its own fixed arrangement in style.css: the
    // bars stacked in the bottom-right corner, beside the tree, not below it.
    if (phoneLand()) {
      document.body.dataset.dock = "side";
      rs.setProperty("--dock-shift", "0px");
      rs.removeProperty("--keep-bottom");
      return;
    }
    // On a phone held upright the arrangement is fixed in style.css (two
    // corners, two buttons each, the bar centred between them); only the
    // room it takes is measured, below.
    if (PHONE_PORT.matches) {
      document.body.dataset.dock = "phone";
      rs.setProperty("--dock-shift", "0px");
      rs.removeProperty("--keep-bottom");
      reserveDock([mainEl, $("dockSide"), music, deco, $("keepBtn")]);
      return;
    }
    const vw = document.documentElement.clientWidth;
    // `round` spans both round buttons, from the leftmost (look) one
    const lead = deco;
    const mr = music.getBoundingClientRect(), dr = deco.getBoundingClientRect(), lr = lead.getBoundingClientRect();
    const edge = vw - mr.right, round = mr.right - lr.left, roundGap = dr.right < mr.left ? mr.left - dr.right : 10;
    const main = mainEl.getBoundingClientRect();
    const P = main.width, S = side.hidden ? 0 : side.getBoundingClientRect().width;
    const keep = $("keepBtn"), kr = keep ? keep.getBoundingClientRect() : null;
    const keepRight = kr && kr.width ? kr.right : 0;
    const leftBound = keepRight ? keepRight + DOCK_GAP : edge;
    const centredRight = (vw + P) / 2;
    let stage, shift = 0;
    if (centredRight + DOCK_GAP + (S ? S + roundGap : 0) + round + edge <= vw) stage = 1;
    else if (!S || centredRight + DOCK_GAP + S + edge <= vw) stage = 2;
    else if (leftBound + P + DOCK_GAP + S + edge <= vw) {
      stage = 3;
      shift = Math.max(leftBound - (vw - P) / 2, vw - edge - S - DOCK_GAP - centredRight);
    } else if (S && edge + S + roundGap + round + edge <= vw) stage = 4;
    else stage = 5;
    document.body.dataset.dock = stage;
    rs.setProperty("--dock-shift", shift + "px");
    rs.setProperty("--row-h", main.height + "px");
    // The keep button, bottom-left, on the bottom row unless the centred bar
    // would run into it (stages 4 and 5, on phones); then up a row, beside the
    // secondary bar, or one more, beside the round buttons.
    let keepRow = 1;
    if (keepRight && (stage >= 4) && (vw - P) / 2 < leftBound) {
      const sideLeft = stage === 4 ? vw - edge - round - roundGap - S : vw - edge - S;
      keepRow = leftBound <= sideLeft ? 2 : 3;
    }
    if (keepRow === 1) rs.removeProperty("--keep-bottom");
    else rs.setProperty("--keep-bottom", keepRow === 2
      ? "calc(var(--dock-bottom) + var(--row-h) + 8px + var(--dock-pad) + 1px)"
      : "calc(var(--dock-bottom) + var(--row-h) + var(--dock-h) + 16px + var(--dock-pad) + 1px)");
    reserveDock([mainEl, side, music, deco, lead, keep]);
  }
  // How much of the bottom edge the controls now cover, for the phone layout
  // to size the tree into the space that is left (see .stage in style.css).
  function reserveDock(els) {
    let top = Infinity;
    for (const el of els) {
      if (!el || el.hidden) continue;
      const t = el.getBoundingClientRect().top;
      if (t) top = Math.min(top, t);
    }
    if (top < Infinity) document.documentElement.style.setProperty("--dock-reserve", Math.max(0, window.innerHeight - top) + "px");
  }
  if ("ResizeObserver" in window) {
    const ro = new ResizeObserver(() => layoutDock());
    for (const id of ["dockCollect", "dockSide"]) ro.observe($(id));
  }
  addEventListener("resize", layoutDock);

  function fitStage() {
    // The layout size, not getBoundingClientRect(): with the look panel open on
    // a phone the stage is scaled down (.86, style.css body.deco-open), and a
    // resize then (the header rewrapping after a language switch) used to size
    // everything to the shrunken box. The star and the ornaments then hung
    // off to the left of the tree, and stayed there after the panel closed.
    const r = { width: stage.offsetWidth, height: stage.offsetHeight };
    if (!r.width) return;
    W = r.width; H = r.height; U = W / 500;
    DPR = canvasDpr();
    treeCanvas.width = Math.round(W * DPR); treeCanvas.height = Math.round(H * DPR);
    giftFront.width = treeCanvas.width; giftFront.height = treeCanvas.height;
    assignSlots();
    if (photoDialog.open) sizePolaroid();
  }
  let resizeTimer = null;
  addEventListener("resize", () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { buildSnow(); reserveTop(); fitStage(); }, 120); });
  if ("ResizeObserver" in window) new ResizeObserver(() => fitStage()).observe(stage);

  /* ------------------------------------------------------------------ */
  /* Onboarding tour: coachmark bubbles for first-time visitors          */
  /* ------------------------------------------------------------------ */
  // The why (steps, placement, when it auto-starts) is in
  // docs/dev decisions/onboarding.md.
  const LS_TOUR = "tree2026.tourDone";
  const tourOverlay = $("tourOverlay");
  const tourSpot    = $("tourSpot");
  const tourArrow   = $("tourArrow");
  const tourBubble  = $("tourBubble");
  const tourTitle   = $("tourTitle");
  const tourBody    = $("tourBody");
  const tourDots    = $("tourDots");
  const tourSkip    = $("tourSkip");
  const tourNext    = $("tourNext");

  // target: ids to spotlight together (one box around all of them), or null
  // for a centred bubble over a fully dimmed page. done: the last step's
  // button, and what it does besides ending the tour.
  // Worked out when the tour starts: a new tree (docs/gameplay.md 2.1) ends on
  // its empty hooks, so the tour leads straight into hanging the first one.
  function tourSteps() {
    const fresh = !entries.some((e) => !e.sample);
    return [
      {
        title: tr("tour1Title"),
        body: tr("tour1Body"),
        target: null
      },
      {
        title: tr("tour2Title"),
        body: fresh ? tr("tour2BodyFresh") : tr("tour2Body"),
        target: ["ornaments"],
        arrow: false   // the whole tree: an arrow at it says nothing, the rim is enough
      },
      {
        title: tr("tour3Title"),
        body: PHONE_PORT.matches ? tr("tour3BodyPhone") : tr("tour3Body"),
        // on a phone Play lives in the music button
        target: PHONE_PORT.matches ? ["musicBtn"] : ["dockSide"]
      },
      {
        title: tr("tour4Title"),
        body: tr("tour4Body"),
        target: ["decoBtn", "musicBtn"]
      },
      fresh ? {
        title: tr("tour5Title"),
        body: tr("tour5Body"),
        target: ["ornaments"],
        arrow: false,
        done: { label: tr("tour5Done"), run: () => openHangForm() }
      } : {
        title: tr("tourEndTitle"),
        body: tr("tourEndBody", { max: MAX_ORNAMENTS }),
        target: null
      }
    ];
  }
  let TOUR_STEPS = tourSteps();

  const TOUR_PAD = 10;   // spotlight padding around the target
  const TOUR_GAP = 12;   // between the spotlight and the bubble
  const TOUR_ARROW_GAP = 50; // the same, when an arrow sits in between
  const TOUR_EDGE = 16;  // keep the bubble this far from the window edge

  let tourStep = -1;
  let tourActive = false;
  let tourHideTimer = null;
  let tourReturnFocus = null;

  // One rect around every target of the step. Hidden targets are shown while their step is up; tourCleanRevealed()
  // hides them again.
  function tourTargetRect(ids) {
    let r = null;
    for (const id of ids) {
      const el = $(id);
      if (!el) continue;
      if (el.hidden) { el.hidden = false; el.dataset.tourRevealed = "1"; }
      const b = el.getBoundingClientRect();
      if (!b.width && !b.height) continue;
      r = r
        ? { left: Math.min(r.left, b.left), top: Math.min(r.top, b.top), right: Math.max(r.right, b.right), bottom: Math.max(r.bottom, b.bottom) }
        : { left: b.left, top: b.top, right: b.right, bottom: b.bottom };
    }
    return r;
  }

  // Where the bubble goes, given the spotlight box. Uses the bubble's real
  // rendered size, so it never covers what it points at.
  // side: where the bubble sits relative to the spot, or null for the
  // corner fallback (no arrow then).
  function tourPlaceBubble(s, gap) {
    const W = window.innerWidth, H = window.innerHeight;
    const bw = tourBubble.offsetWidth, bh = tourBubble.offsetHeight;
    const clampX = (x) => Math.max(TOUR_EDGE, Math.min(x, W - bw - TOUR_EDGE));
    const clampY = (y) => Math.max(TOUR_EDGE, Math.min(y, H - bh - TOUR_EDGE));
    const fits = (p) => p.left >= TOUR_EDGE && p.top >= TOUR_EDGE &&
                        p.left + bw <= W - TOUR_EDGE && p.top + bh <= H - TOUR_EDGE;
    const cx = (s.left + s.right) / 2, cy = (s.top + s.bottom) / 2;
    const tries = [
      { side: "below", left: clampX(cx - bw / 2), top: s.bottom + gap },
      { side: "above", left: clampX(cx - bw / 2), top: s.top - gap - bh },
      { side: "right", left: s.right + gap, top: clampY(cy - bh / 2) },
      { side: "left",  left: s.left - gap - bw, top: clampY(cy - bh / 2) }
    ];
    for (const p of tries) if (fits(p)) return p;
    // Nothing fits beside it (the whole tree): take the upper corner on the
    // roomier side, where the cone is still narrow.
    const right = W - s.right > s.left;
    return { side: null, left: right ? W - bw - TOUR_EDGE : TOUR_EDGE, top: clampY(s.top + gap) };
  }

  // Spotlight + bubble position for the current step. Re-run on resize.
  function tourLayout() {
    const step = TOUR_STEPS[tourStep];
    if (!step) return;
    const r = step.target ? tourTargetRect(step.target) : null;
    tourOverlay.classList.toggle("is-plain", !r);
    if (!r) {
      tourArrow.hidden = true;
      tourSpot.classList.add("is-hidden");
      tourBubble.style.left = "50%";
      tourBubble.style.top = "50%";
      tourBubble.style.transform = "translate(-50%, -50%)";
      return;
    }
    const s = { left: r.left - TOUR_PAD, top: r.top - TOUR_PAD, right: r.right + TOUR_PAD, bottom: r.bottom + TOUR_PAD };
    tourSpot.style.left   = s.left + "px";
    tourSpot.style.top    = s.top + "px";
    tourSpot.style.width  = (s.right - s.left) + "px";
    tourSpot.style.height = (s.bottom - s.top) + "px";
    tourSpot.classList.remove("is-hidden");
    tourBubble.style.transform = "";
    const wantArrow = step.arrow !== false;
    const p = tourPlaceBubble(s, wantArrow ? TOUR_ARROW_GAP : TOUR_GAP);
    tourBubble.style.left = p.left + "px";
    tourBubble.style.top = p.top + "px";
    tourPlaceArrow(wantArrow && p.side, p, s);
  }

  // Put the arrow in the gap between the bubble (at p) and the spot s,
  // across from where the two overlap, pointing at the spot.
  function tourPlaceArrow(side, p, s) {
    tourArrow.hidden = !side;
    if (!side) return;
    const bw = tourBubble.offsetWidth, bh = tourBubble.offsetHeight;
    const mid = (a0, a1, b0, b1) => {   // middle of the overlap, or nearest end
      const lo = Math.max(a0, b0), hi = Math.min(a1, b1);
      return lo <= hi ? (lo + hi) / 2 : (a1 < b0 ? a1 : a0);
    };
    let x, y, deg;
    if (side === "below" || side === "above") {
      x = mid(p.left + 28, p.left + bw - 28, s.left, s.right);
      y = side === "below" ? (s.bottom + p.top) / 2 : (p.top + bh + s.top) / 2;
      deg = side === "below" ? -90 : 90;
    } else {
      y = mid(p.top + 24, p.top + bh - 24, s.top, s.bottom);
      x = side === "right" ? (s.right + p.left) / 2 : (p.left + bw + s.left) / 2;
      deg = side === "right" ? 180 : 0;
    }
    tourArrow.style.left = x + "px";
    tourArrow.style.top = y + "px";
    tourArrow.style.rotate = deg + "deg";
  }

  function tourShow(idx) {
    tourStep = idx;
    const step = TOUR_STEPS[idx];
    const total = TOUR_STEPS.length;

    tourCleanRevealed();   // re-hide anything the previous step revealed

    tourTitle.textContent = step.title;
    tourBody.textContent = step.body;

    tourDots.textContent = "";
    tourDots.setAttribute("aria-label", tr("step", { i: idx + 1, n: total }));
    for (let i = 0; i < total; i++) {
      const d = document.createElement("span");
      d.className = "tour-dot" + (i === idx ? " is-active" : "");
      tourDots.append(d);
    }

    tourNext.textContent = idx === total - 1 ? (step.done ? step.done.label : tr("done")) : tr("next");
    tourSkip.hidden = idx === total - 1;

    tourLayout();   // after the text, so the bubble is measured at its real size

    // fresh pop animation
    tourBubble.style.animation = tourArrow.style.animation = "none";
    void tourBubble.offsetWidth;
    tourBubble.style.animation = tourArrow.style.animation = "";

    tourNext.focus({ preventScroll: true });
  }

  function tourCleanRevealed() {
    for (const el of document.querySelectorAll("[data-tour-revealed]")) {
      el.hidden = true;
      delete el.dataset.tourRevealed;
    }
  }

  function tourStart() {
    if (tourActive) return;
    clearTimeout(tourHideTimer);
    tourReturnFocus = document.activeElement;
    tourActive = true;
    TOUR_STEPS = tourSteps();
    tourOverlay.classList.remove("is-fading");
    tourOverlay.hidden = false;
    tourShow(0);
  }

  // Done, Skip and Esc all count as "seen". Closing the page mid-tour doesn't.
  function tourEnd() {
    if (!tourActive) return;
    tourActive = false;
    tourCleanRevealed();
    tourOverlay.classList.add("is-fading");
    tourHideTimer = setTimeout(() => {
      tourOverlay.hidden = true;
      tourOverlay.classList.remove("is-fading");
    }, 350);
    lsSet(LS_TOUR, true);
    const f = tourReturnFocus;
    tourReturnFocus = null;
    if (f && f !== document.body && document.contains(f)) f.focus({ preventScroll: true });
  }

  tourNext.addEventListener("click", () => {
    if (tourStep < TOUR_STEPS.length - 1) { tourShow(tourStep + 1); return; }
    const done = TOUR_STEPS[tourStep].done;
    tourEnd();
    if (done) setTimeout(done.run, 380);   // once the overlay has faded
  });
  tourSkip.addEventListener("click", tourEnd);
  // Clicking the dimmed page does nothing on purpose: people click there to
  // "continue", and ending the tour would mark it seen for good.

  // While the tour is up it owns the keyboard: Esc ends it, Tab cycles between
  // its two buttons, and no other shortcut (deco Esc) reaches the page.
  document.addEventListener("keydown", (ev) => {
    if (!tourActive) return;
    ev.stopPropagation();
    if (ev.key === "Escape") { ev.preventDefault(); tourEnd(); return; }
    if (ev.key === "Tab") {
      ev.preventDefault();
      const f = [tourSkip, tourNext].filter((b) => !b.hidden);
      const i = f.indexOf(document.activeElement);
      f[i < 0 ? 0 : (i + (ev.shiftKey ? -1 : 1) + f.length) % f.length].focus();
    }
  }, true);

  let tourResizeTimer = null;
  addEventListener("resize", () => {
    if (!tourActive) return;
    clearTimeout(tourResizeTimer);
    // after the page's own resize handling (120ms) has moved things
    tourResizeTimer = setTimeout(tourLayout, 180);
  });

  // From the deco panel's Scene tab.
  $("tourAgain").addEventListener("click", () => {
    setDeco(false);
    setTimeout(tourStart, 350);   // once the panel has closed
  });

  // Auto-start for first-time visitors (rules in onboarding.md §5): once the
  // tree is lit, never under an open dialog.
  function tourAutoStart() {
    if (lsGet(LS_TOUR, false)) return;   // already seen
    const ready = () => introDone && !document.querySelector("dialog[open]");
    // Poll: the intro is variable length and there's no event for it
    const check = setInterval(() => {
      if (!ready()) return;
      clearInterval(check);
      // one more beat so the ornaments settle, then check again
      setTimeout(() => {
        if (lsGet(LS_TOUR, false)) return;
        if (ready()) tourStart(); else tourAutoStart();
      }, 600);
    }, 200);
  }

  // An app's own browser (WeChat, Xiaohongshu, Weibo, QQ, Douyin, DingTalk,
  // Feishu, Facebook, Instagram, LINE): its storage is separate from the
  // phone's browser and can be cleared with the app's cache (docs/design.md
  // section 5). Say so once per visit; `?inapp=1` shows it anywhere, to check.
  const IN_APP = /MicroMessenger|xhsdiscover|XiaoHongShu|Weibo|\bQQ\/|aweme|DingTalk|Lark|Feishu|FBAN|FBAV|Instagram|\bLine\//i;
  if (IN_APP.test(navigator.userAgent) || qs.get("inapp") === "1") {
    $("inapp").hidden = false;
    $("inappClose").addEventListener("click", () => { $("inapp").hidden = true; });
  }

  async function boot() {
    // every visit gets a random tree unless ?tree= pins one. The last pick is
    // still saved, but only used while the page stays open (deco panel + replay).
    const randomTree = TREE_STYLES[(Math.random() * TREE_STYLES.length) | 0];
    setTreeStyle(qs.get("tree") || randomTree, false);
    setPhotoStyle(qs.get("photo") || lsGet("tree2026.photoStyle", "bauble"));
    setMusic(musicOn);
    segSet("intro", introMode);
    try { localStorage.removeItem("tree2026.ground"); } catch {} // the old "where the snow settles" choice
    buildSnow();
    reserveTop();
    fitStage();
    layoutDock();
    try { entries = (await Store.list()).sort((a, b) => a.createdAt - b.createdAt); }
    catch (err) {
      // No IndexedDB (some private modes, some in-app browsers): show the
      // examples, and say why nothing of yours can be kept here.
      entries = samples();
      setTimeout(() => toast(err instanceof StoreError ? err.message : tr("errNoDb")), 1500);
    }
    render();
    grow = growTarget;
    // just restored from a copy (see "Keep your tree")
    try {
      const restored = sessionStorage.getItem("tree2026.restored");
      if (restored != null) {
        sessionStorage.removeItem("tree2026.restored");
        const n = Number(restored);
        setTimeout(() => toast(tr("restored", { n })), 1200);
      }
    } catch { /* no session storage: no toast */ }
    prepareIntro();
    tourAutoStart();
    requestAnimationFrame(frame);
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(boot); else boot();
})();
