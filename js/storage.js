/*
 * storage.js: ALL data storage for the app lives in this file
 * (submissions and routing rules).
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
 * The routing-rule functions (getRules, saveRule, removeRule) work the same way.
 *
 * Every localStorage call is wrapped in try/catch. If storage is blocked
 * (some private-browsing modes), the app keeps working with an in-memory
 * copy for the current page visit.
 */
(function (PDC) {
  "use strict";

  // v2: submissions gained agency details. Older demo data (v1) is replaced.
  var DATA_KEY = "purdue-dc-intake:submissions:v2";
  var RULES_KEY = "purdue-dc-intake:routing-rules:v1";
  var OLD_KEYS = ["purdue-dc-intake:submissions:v1"];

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

  /** Load fresh demo submissions and routing rules. */
  function seedEverything() {
    var rules = PDC.seedData.buildRules(newId);
    local.set(RULES_KEY, rules);
    local.set(DATA_KEY, PDC.seedData.build(newId, rules));
  }

  /**
   * Everything waits for the agency list (js/data/agencies.json), which the
   * demo data and routing need. Seeds demo data the very first time.
   */
  var readyPromise = null;
  function ready() {
    if (!readyPromise) {
      readyPromise = PDC.agencies.load().then(function () {
        OLD_KEYS.forEach(function (k) { local.remove(k); });
        if (!Array.isArray(local.get(DATA_KEY)) || !Array.isArray(local.get(RULES_KEY))) seedEverything();
      });
      readyPromise.catch(function () { readyPromise = null; });
    }
    return readyPromise;
  }

  function readAll() { return local.get(DATA_KEY) || []; }
  function writeAll(list) { local.set(DATA_KEY, list); }
  function readRules() { return local.get(RULES_KEY) || []; }
  function writeRules(list) { local.set(RULES_KEY, list); }

  function byNewest(a, b) { return a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0; }

  // ------------------------------------------------------------------
  // Submissions API (swap these six for real API calls later)
  // ------------------------------------------------------------------

  /** All submissions, newest first. */
  function getAll() {
    return ready().then(function () { return clone(readAll()).sort(byNewest); });
  }

  /** One submission, or null if it doesn't exist. */
  function getById(id) {
    return ready().then(function () {
      var found = readAll().filter(function (s) { return s.id === id; })[0];
      return found ? clone(found) : null;
    });
  }

  /**
   * Save a new submission from the public form. It is assigned automatically
   * using the routing rules (most specific match wins). Returns the record.
   */
  function add(fields) {
    return ready().then(function () { return addNow(fields); });
  }

  function addNow(fields) {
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
      agency: PDC.agencies.withLabels(fields.agency || { orgType: "none" }),
      status: "New",
      assignedTo: "",
      routedBy: null,
      notes: []
    };
    applyRouting(record, readRules(), ts, newId);
    list.push(record);
    writeAll(list);
    return clone(record);
  }

  /** Set assignedTo from the routing rules and log it. Shared with seed-data.js. */
  function applyRouting(record, rules, ts, makeId) {
    var rule = PDC.routing.match(record.agency, rules);
    record.assignedTo = rule ? rule.ownerName : PDC.routing.UNROUTED;
    record.routedBy = rule
      ? { ruleId: rule.id, rule: PDC.routing.describe(rule), ownerName: rule.ownerName, ownerEmail: rule.ownerEmail }
      : null;
    record.notes.push({
      id: makeId("n_"),
      createdAt: ts,
      author: "Routing",
      body: rule
        ? "Auto-assigned via routing rule: " + PDC.routing.describe(rule) + " \u2192 " + rule.ownerName + " (" + rule.ownerEmail + ")."
        : "No routing rule matched, so this submission is Unrouted.",
      kind: "activity"
    });
  }

  /**
   * Change a submission. `changes` may include status, assignedTo, and
   * `newNote: { author, body, kind }` to append a timestamped note.
   * Returns the updated record, or null if not found.
   */
  function update(id, changes) {
    return ready().then(function () { return updateNow(id, changes); });
  }

  function updateNow(id, changes) {
    var list = readAll();
    var record = list.filter(function (s) { return s.id === id; })[0];
    if (!record) return null;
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
    return clone(record);
  }

  /** Delete a submission. Returns true if something was deleted. */
  function remove(id) {
    return ready().then(function () {
      var list = readAll();
      var kept = list.filter(function (s) { return s.id !== id; });
      writeAll(kept);
      return kept.length !== list.length;
    });
  }

  /** Replace submissions AND routing rules with fresh demo data. */
  function reset() {
    return ready().then(function () { seedEverything(); return true; });
  }

  // ------------------------------------------------------------------
  // Routing rules API
  // ------------------------------------------------------------------

  /** All routing rules, most specific first. */
  function getRules() {
    return ready().then(function () { return PDC.routing.sort(clone(readRules())); });
  }

  /** Add a rule (no id) or replace an existing one (with id). Returns the saved rule. */
  function saveRule(rule) {
    return ready().then(function () {
      var rules = readRules();
      var saved = {
        id: rule.id || newId("r_"),
        level: rule.level,
        target: rule.level === "default" ? "" : rule.target,
        ownerName: rule.ownerName,
        ownerEmail: rule.ownerEmail
      };
      var i = rules.map(function (r) { return r.id; }).indexOf(saved.id);
      if (i === -1) rules.push(saved); else rules[i] = saved;
      writeRules(rules);
      return clone(saved);
    });
  }

  function removeRule(id) {
    return ready().then(function () {
      var rules = readRules();
      var kept = rules.filter(function (r) { return r.id !== id; });
      writeRules(kept);
      return kept.length !== rules.length;
    });
  }

  PDC.storage = {
    getAll: getAll,
    getById: getById,
    add: add,
    update: update,
    remove: remove,
    reset: reset,
    getRules: getRules,
    saveRule: saveRule,
    removeRule: removeRule,
    ready: ready,
    applyRouting: applyRouting,
    /** false when the browser blocks storage and data won't survive a reload */
    isPersistent: function () { local.get(DATA_KEY); return local.isPersistent(); },
    session: session
  };
})(window.PDC = window.PDC || {});
