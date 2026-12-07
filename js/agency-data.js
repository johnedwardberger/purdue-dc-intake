/*
 * agency-data.js: loads js/data/agencies.json and provides helpers to search
 * it and describe a submission's agency.
 *
 * The lists themselves live ONLY in js/data/agencies.json (see README for how
 * to edit it). Nothing here hard-codes an agency.
 */
(function (PDC) {
  "use strict";

  var DATA_URL = "js/data/agencies.json";
  var loading = null;
  var A = {
    data: null,
    byId: {},          // federal entries by id
    childrenOf: {},    // federal parent id -> [entries]
    legislativeById: {},
    internationalById: {},
    stateById: {},
    countryById: {}
  };

  /** Load the data file once; returns a Promise of the parsed JSON. */
  A.load = function () {
    if (!loading) {
      loading = fetch(DATA_URL, { cache: "no-cache" })
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then(index)
        .catch(function (err) { loading = null; throw err; });
    }
    return loading;
  };

  function index(data) {
    A.data = data;
    data.federal.forEach(function (e) {
      A.byId[e.id] = e;
      if (e.parent) (A.childrenOf[e.parent] = A.childrenOf[e.parent] || []).push(e);
    });
    data.legislative.forEach(function (e) { A.legislativeById[e.id] = e; });
    data.internationalOrganizations.forEach(function (e) { A.internationalById[e.id] = e; });
    data.states.forEach(function (e) { A.stateById[e.id] = e; });
    data.countries.forEach(function (e) { A.countryById[e.id] = e; });
    return data;
  }

  // ------------------------------------------------------------- search

  /** Lower-case, strip accents and punctuation, collapse spaces. */
  A.normalize = function (s) {
    return String(s || "").normalize("NFKD").replace(/[̀-ͯ]/g, "")
      .toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim();
  };

  function byName(a, b) { return a.name.localeCompare(b.name); }

  /** Turn data entries into combobox options with a pre-built search string. */
  A.toOptions = function (entries, opts) {
    opts = opts || {};
    return entries.slice().sort(byName).map(function (e) {
      var parent = opts.withParent && e.parent ? A.byId[e.parent] : null;
      var words = [e.name, e.abbreviation || ""].concat(e.aliases || []);
      if (parent) words.push(parent.name, parent.abbreviation || "");
      return {
        id: (opts.prefix || "") + e.id,
        label: e.name + (e.abbreviation ? " (" + e.abbreviation + ")" : ""),
        sublabel: parent ? parent.name : (opts.sublabel || ""),
        name: e.name,
        abbr: A.normalize(e.abbreviation),
        search: A.normalize(words.join(" | ")),
        squashed: A.normalize(words.join(" ")).replace(/ /g, "")
      };
    });
  };

  /**
   * Filter and rank options for a query. Matches full names, abbreviations
   * and aliases; ignores case, accents and punctuation ("ARPA-E" = "arpa e").
   */
  A.search = function (options, query) {
    var q = A.normalize(query);
    if (!q) return options.slice();
    var words = q.split(" ");
    var squashed = q.replace(/ /g, "");
    var scored = [];
    options.forEach(function (o, i) {
      var all = words.every(function (w) { return o.search.indexOf(w) !== -1; });
      if (!all && o.squashed.indexOf(squashed) === -1) return;
      var name = A.normalize(o.name);
      var score = o.abbr === q || o.abbr.replace(/ /g, "") === squashed ? 0
        : name.indexOf(q) === 0 ? 1
        : (" " + name).indexOf(" " + words[0]) !== -1 ? 2 : 3;
      // Options marked tier 1 (e.g. sub-agencies offered in the department
      // box) rank below equally good top-level matches.
      scored.push({ o: o, s: score + (o.tier ? 2 : 0), i: i });
    });
    scored.sort(function (a, b) { return a.s - b.s || a.i - b.i; });
    return scored.map(function (x) { return x.o; });
  };

  // ------------------------------------------------- lists for the form

  A.federalTop = function () { return A.data.federal.filter(function (e) { return !e.parent; }); };
  A.federalChildren = function (parentId) { return A.childrenOf[parentId] || []; };
  A.federalComponents = function () { return A.data.federal.filter(function (e) { return e.parent; }); };

  // --------------------------------------------- describing a submission

  function nameOf(map, id) { return map[id] ? map[id].name : ""; }

  /**
   * Fill in the human-readable labels for a submission's agency answers so
   * they survive later edits to agencies.json. Called when a form is saved.
   */
  A.withLabels = function (a) {
    var out = Object.assign({}, a);
    if (a.orgType === "federal") {
      out.agencyLabel = a.agencyId === "other" ? "" : nameOf(A.byId, a.agencyId);
      out.subAgencyLabel = a.subAgencyId && a.subAgencyId !== "other" ? nameOf(A.byId, a.subAgencyId) : "";
    } else if (a.orgType === "legislative") {
      out.agencyLabel = a.agencyId === "other" ? "" : nameOf(A.legislativeById, a.agencyId);
    } else if (a.orgType === "international") {
      out.agencyLabel = a.agencyId === "other" ? "" : nameOf(A.internationalById, a.agencyId);
    }
    if (a.stateCode) out.stateName = nameOf(A.stateById, a.stateCode);
    if (a.countryId) out.countryName = nameOf(A.countryById, a.countryId);
    return out;
  };

  /**
   * Summarise a submission's agency (uses the labels saved with it, so it
   * works even without agencies.json loaded). Returns:
   *   primary, secondary, display ("Department → Sub-agency"), unlisted,
   *   group (for the Top agencies panel), filterKeys (for the agency filter)
   */
  A.describe = function (a) {
    a = a || {};
    var t = a.orgType || "";
    var primary = "", secondary = "", unlisted = false, group = "";
    var other = function (text) { unlisted = true; return text ? text : "Unlisted"; };
    switch (t) {
      case "federal":
        primary = a.agencyId === "other" ? other(a.agencyOther) : (a.agencyLabel || a.agencyId || "");
        if (a.subAgencyId === "other") secondary = other(a.subAgencyOther);
        else secondary = a.subAgencyLabel || "";
        group = primary;
        break;
      case "legislative":
        primary = a.agencyId === "other" ? other(a.agencyOther) : (a.agencyLabel || "");
        secondary = a.memberName || "";
        group = "Congress: " + primary;
        break;
      case "state":
        primary = (a.stateName || a.stateCode || "") + " state government";
        secondary = a.officeName || "";
        group = primary;
        break;
      case "local":
        primary = [a.jurisdiction, a.stateCode].filter(Boolean).join(", ");
        secondary = a.officeName || "";
        group = primary + " (local)";
        break;
      case "tribal":
        primary = a.tribalNation || "";
        group = primary;
        break;
      case "foreign":
        primary = a.countryName || "";
        secondary = a.foreignOffice || "";
        group = primary + " (foreign government)";
        break;
      case "international":
        primary = a.agencyId === "other" ? other(a.agencyOther) : (a.agencyLabel || "");
        group = primary;
        break;
    }
    var keys = A.routingKeys(a);
    return {
      primary: primary,
      secondary: secondary,
      display: primary && secondary ? primary + " → " + secondary : primary,
      unlisted: unlisted,
      group: t && t !== "none" ? group : "",
      filterKeys: [keys.agency, keys.subAgency, unlisted ? "unlisted" : ""].filter(Boolean)
    };
  };

  // Prefixes keep ids from different lists apart in routing rules and filters.
  var PREFIX = { federal: "fed:", legislative: "leg:", international: "intl:" };

  /** Keys used by routing rules and the admin agency filter. */
  A.routingKeys = function (a) {
    var p = PREFIX[a.orgType];
    return {
      orgType: a.orgType || "",
      agency: p && a.agencyId && a.agencyId !== "other" ? p + a.agencyId : "",
      subAgency: a.orgType === "federal" && a.subAgencyId && a.subAgencyId !== "other" ? "fed:" + a.subAgencyId : ""
    };
  };

  /** Options for "department or agency" pickers in the admin (filters, routing rules). */
  A.agencyKeyOptions = function () {
    return A.toOptions(A.federalTop(), { prefix: "fed:", sublabel: "Federal" })
      .concat(A.toOptions(A.data.legislative, { prefix: "leg:", sublabel: "Congress / legislative" }))
      .concat(A.toOptions(A.data.internationalOrganizations, { prefix: "intl:", sublabel: "International organization" }));
  };
  A.subAgencyKeyOptions = function () {
    return A.toOptions(A.federalComponents(), { prefix: "fed:", withParent: true });
  };

  /** Human label for a routing/filter key such as "fed:dod-darpa". */
  A.keyLabel = function (key) {
    var m = /^(fed|leg|intl):(.+)$/.exec(key || "");
    if (!m) return key || "";
    var map = m[1] === "fed" ? A.byId : m[1] === "leg" ? A.legislativeById : A.internationalById;
    var e = map[m[2]];
    if (!e) return key + " (no longer in agencies.json)";
    var label = e.abbreviation ? e.abbreviation : e.name;
    if (m[1] === "fed" && e.parent && A.byId[e.parent]) {
      var parent = A.byId[e.parent];
      return label + " (" + (parent.abbreviation || parent.name) + ")";
    }
    return e.name + (e.abbreviation ? " (" + e.abbreviation + ")" : "");
  };

  PDC.agencies = A;
})(window.PDC = window.PDC || {});
