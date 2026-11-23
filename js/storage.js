/*
 * storage.js: ALL data storage for the app lives in this file.
 *
 * Submissions are saved in the browser's localStorage, so each visitor
 * (and each browser) has its own private copy of the data. Nothing is sent
 * to a server.
 *
 * FOR PURDUE IT: to connect a real backend, rewrite the six functions in
 * the "Submissions API" section to call your API, for example:
 *
 *     getAll:  () => fetch("/api/submissions").then(r => r.json())
 *     update:  (id, changes) => fetch(`/api/submissions/${id}`, { method: "PATCH", ... })
 *
 * They already return Promises, so nothing else in the app needs to change.
 *
 * Every localStorage call is wrapped in try/catch. If storage is blocked
 * (some private-browsing modes), the app keeps working with an in-memory
 * copy for the current page visit.
 */
(function (PDC) {
  "use strict";

  var DATA_KEY = "purdue-dc-intake:submissions:v1";

  // ------------------------------------------------------------------
  // Low-level safe wrappers around localStorage / sessionStorage
  // ------------------------------------------------------------------

  function safeStore(getStore) {
    var memory = {};
    var persistent = true;
    function store() {
      try { return getStore(); } catch (e) { return null; }
    }
    return {
      get: function (key) {
        try {
          var raw = store().getItem(key);
          return raw === null ? null : JSON.parse(raw);
        } catch (e) {
          persistent = false;
          return Object.prototype.hasOwnProperty.call(memory, key) ? memory[key] : null;
        }
      },
      set: function (key, value) {
        memory[key] = value;
        try { store().setItem(key, JSON.stringify(value)); }
        catch (e) { persistent = false; }
      },
      remove: function (key) {
        delete memory[key];
        try { store().removeItem(key); } catch (e) { persistent = false; }
      },
      isPersistent: function () { return persistent; }
    };
  }

  var local = safeStore(function () { return window.localStorage; });
  // Session storage (cleared when the tab closes): used for form drafts and
  // the demo admin login.
  var session = safeStore(function () { return window.sessionStorage; });

  // ------------------------------------------------------------------
  // Internal helpers
  // ------------------------------------------------------------------

  function nowIso() { return new Date().toISOString(); }

  function newId(prefix) {
    var rand = (window.crypto && window.crypto.randomUUID)
      ? window.crypto.randomUUID().slice(0, 8)
      : Math.random().toString(36).slice(2, 10);
    return prefix + Date.now().toString(36) + rand;
  }

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  /** Read all records, seeding demo data the very first time. */
  function readAll() {
    var data = local.get(DATA_KEY);
    if (!Array.isArray(data)) {
      data = PDC.seedData.build(newId);
      local.set(DATA_KEY, data);
    }
    return data;
  }

  function writeAll(list) { local.set(DATA_KEY, list); }

  function byNewest(a, b) { return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0; }

  // ------------------------------------------------------------------
  // Submissions API (swap these six for real API calls later)
  // ------------------------------------------------------------------

  /** All submissions, newest first. */
  function getAll() {
    return Promise.resolve(clone(readAll()).sort(byNewest));
  }

  /** One submission, or null if it doesn't exist. */
  function getById(id) {
    var found = readAll().filter(function (s) { return s.id === id; })[0];
    return Promise.resolve(found ? clone(found) : null);
  }

  /** Save a new submission from the public form. Returns the saved record. */
  function add(fields) {
    var list = readAll();
    var ts = nowIso();
    var record = {
      id: newId("s_"),
      createdAt: ts,
      updatedAt: ts,
      firstName: fields.firstName || "",
      lastName: fields.lastName || "",
      organization: fields.organization || "",
      email: fields.email || "",
      phone: fields.phone || "",
      affiliations: (fields.affiliations || []).slice(),
      affiliationOther: fields.affiliationOther || "",
      inquiry: fields.inquiry || "",
      purdueContact: fields.purdueContact || "",
      status: "New",
      assignedTo: "",
      notes: []
    };
    list.push(record);
    writeAll(list);
    return Promise.resolve(clone(record));
  }

  /**
   * Change a submission. `changes` may include status, assignedTo, and
   * `newNote: { author, body, kind }` to append a timestamped note.
   * Returns the updated record, or null if not found.
   */
  function update(id, changes) {
    var list = readAll();
    var record = list.filter(function (s) { return s.id === id; })[0];
    if (!record) return Promise.resolve(null);
    var ts = nowIso();
    if (changes.status !== undefined) record.status = changes.status;
    if (changes.assignedTo !== undefined) record.assignedTo = changes.assignedTo;
    if (changes.newNote) {
      record.notes.push({
        id: newId("n_"),
        createdAt: ts,
        author: changes.newNote.author,
        body: changes.newNote.body,
        kind: changes.newNote.kind || "note"
      });
    }
    record.updatedAt = ts;
    writeAll(list);
    return Promise.resolve(clone(record));
  }

  /** Delete a submission. Returns true if something was deleted. */
  function remove(id) {
    var list = readAll();
    var kept = list.filter(function (s) { return s.id !== id; });
    writeAll(kept);
    return Promise.resolve(kept.length !== list.length);
  }

  /** Replace everything with fresh demo data. */
  function reset() {
    writeAll(PDC.seedData.build(newId));
    return Promise.resolve(true);
  }

  PDC.storage = {
    getAll: getAll,
    getById: getById,
    add: add,
    update: update,
    remove: remove,
    reset: reset,
    /** false when the browser blocks storage and data won't survive a reload */
    isPersistent: function () { readAll(); return local.isPersistent(); },
    session: session
  };
})(window.PDC = window.PDC || {});
