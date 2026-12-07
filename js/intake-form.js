/*
 * intake-form.js: the public four-step form.
 *
 *   Step 1  affiliation (checkboxes; "Other" reveals a required text box)
 *   Step 2  your agency (organization type, then fields for that type)
 *   Step 3  contact details + inquiry, then Submit
 *   Step 4  confirmation
 *
 * Features: inline validation, an error summary that is focused and
 * announced, Back button (and browser Back/Forward) that keeps answers,
 * live character counter, draft saved for the browser tab so a refresh
 * doesn't lose answers, honeypot spam check.
 *
 * The agency lists come from js/data/agencies.json (via js/agency-data.js).
 */
(function (PDC) {
  "use strict";

  var DRAFT_KEY = "purdue-dc-intake:draft";
  var BASE_TITLE = "Contact Purdue@DC";
  var LAST = 4;
  var STEP_NAMES = { 1: "Affiliation", 2: "Your agency", 3: "Contact & inquiry", 4: "Confirmation" };
  var STEP_HASH = { 1: "", 2: "#agency", 3: "#contact", 4: "#submitted" };
  var OTHER = "Other / not listed";

  // Every field on the agency page except the two radio groups, in page order.
  var AGENCY_FIELDS = ["fedAgency", "fedAgencyOther", "fedSub", "fedSubOther",
    "legBody", "legBodyOther", "memberName", "stateCode", "stateOffice",
    "jurisdiction", "localState", "localOffice", "tribalNation", "countryId",
    "foreignOffice", "intlOrg", "intlOrgOther", "officeDivision", "relationshipOther"];

  var STEP_FIELDS = {
    1: ["affiliations", "affiliationOther"],
    2: ["orgType"].concat(AGENCY_FIELDS.slice(0, -1), ["relationship", "relationshipOther"]),
    3: ["firstName", "lastName", "organization", "email", "phone", "inquiry", "purdueContact"]
  };
  var TEXT_FIELDS = ["affiliationOther"].concat(STEP_FIELDS[3]);
  var RADIO_GROUPS = { affiliations: 1, orgType: 1, relationship: 1 };
  var PHONE_RE = /^\+?[\d\s().\-\/]+((x|ext\.?)\s*\d+)?$/i;

  var form = document.getElementById("intake-form");
  var summary = document.getElementById("error-summary");
  var confirmation = document.getElementById("step-4");
  var submitBtn = form.querySelector("[data-submit]");
  var inquiry = document.getElementById("inquiry");
  var currentStep = 1;
  var pushed = {};       // steps we added a browser-history entry for
  var agenciesReady = false;
  var combos = {};       // name -> PDC.Combobox

  // ------------------------------------------- build checkboxes and radios

  document.getElementById("affiliation-list").innerHTML = PDC.AFFILIATIONS.map(function (a) {
    var id = "affiliation-" + a[0].replace(/_/g, "-");
    var extra = a[0] === "other" ? PDC.html` aria-controls="other-wrap" aria-expanded="false"` : "";
    return PDC.html`<div class="checkbox">
        <input type="checkbox" id="${id}" name="affiliations" value="${a[0]}"${extra}>
        <label for="${id}">${a[1]}</label>
      </div>`;
  }).join("");

  function radios(name, list) {
    document.getElementById(name + "-list").innerHTML = list.map(function (r) {
      var id = name + "-" + r[0];
      return PDC.html`<div class="radio">
          <input type="radio" id="${id}" name="${name}" value="${r[0]}">
          <label for="${id}">${r[1]}</label>
        </div>`;
    }).join("");
  }
  radios("orgType", PDC.ORG_TYPES);
  radios("relationship", PDC.RELATIONSHIPS);

  var otherBox = document.getElementById("affiliation-other");
  var otherWrap = document.getElementById("other-wrap");
  form.hidden = false;

  // ---------------------------------------------------------------- values

  /**
   * The element holding a field's value, looked up by name only. (form.elements
   * also matches ids, and a combobox's visible text box has the same id as
   * the name of its hidden value input.)
   */
  function named(name) { return form.querySelector('[name="' + name + '"]'); }

  function val(name) {
    if (RADIO_GROUPS[name]) {
      var on = form.querySelector('input[name="' + name + '"]:checked');
      return on ? on.value : "";
    }
    var el = named(name);
    return el ? String(el.value || "").trim() : "";
  }

  function checkedAffiliations() {
    return Array.prototype.slice.call(form.querySelectorAll('input[name="affiliations"]:checked'))
      .map(function (el) { return el.value; });
  }

  /** Is a field displayed on its step? (Ignores whether the step itself is showing.) */
  function isShown(id) {
    var el = document.getElementById(id);
    if (!el) return false;
    for (; el && !el.hasAttribute("data-step"); el = el.parentElement) if (el.hidden) return false;
    return true;
  }

  /** The form field a validation name belongs to (what gets focus). */
  function fieldEl(name) {
    if (RADIO_GROUPS[name]) return form.querySelector('input[name="' + name + '"]');
    return document.getElementById(name); // comboboxes: the visible text input
  }

  /** Text typed into a combobox that doesn't match a list option. */
  function unchosenText(name) {
    return combos[name] && !val(name) && combos[name].input.value.trim() !== "";
  }

  function legEntry() { return PDC.agencies.legislativeById[val("legBody")]; }

  // ------------------------------------------------------------ validation

  var PICK = "Please choose an option from the list, or choose “" + OTHER + ".”";

  /** Error message for one field, or "" when valid. Hidden fields are always valid. */
  function check(name) {
    if (!RADIO_GROUPS[name] && name !== "affiliationOther" && STEP_FIELDS[2].indexOf(name) !== -1 && !isShown(name)) return "";
    var v = RADIO_GROUPS[name] ? "" : val(name);
    switch (name) {
      case "affiliations":
        return checkedAffiliations().length ? "" : "Please select at least one affiliation.";
      case "affiliationOther":
        return otherBox.checked && !v ? "Please describe your affiliation." : "";

      case "orgType":
        if (!agenciesReady) return "The list of agencies hasn't loaded. Please reload the page.";
        return val("orgType") ? "" : "Please choose the type of organization.";
      case "fedAgency":
        return unchosenText(name) ? PICK : v ? "" : "Please choose a department or agency.";
      case "fedSub":
        return unchosenText(name) ? PICK : "";
      case "intlOrg":
        return unchosenText(name) ? PICK : v ? "" : "Please choose an international organization.";
      case "legBody":
        return unchosenText(name) ? "Please choose an option from the list, or choose “Other.”"
          : v ? "" : "Please choose an office or legislative agency.";
      case "fedAgencyOther": return v ? "" : "Please enter the name of the department or agency.";
      case "fedSubOther": return v ? "" : "Please enter the name of the sub-agency or component.";
      case "intlOrgOther": return v ? "" : "Please enter the name of the organization.";
      case "legBodyOther": return v ? "" : "Please describe the office.";
      case "memberName": return v ? "" : "Please enter the member or committee name.";
      case "stateCode": return v ? "" : "Please choose a state or territory.";
      case "stateOffice": return v ? "" : "Please enter the agency or office name.";
      case "jurisdiction": return v ? "" : "Please enter the city, county, or jurisdiction.";
      case "localState": return v ? "" : "Please choose a state.";
      case "tribalNation": return v ? "" : "Please enter the tribal nation or government.";
      case "countryId": return v ? "" : "Please choose a country.";
      case "relationship":
        return !val("orgType") || val("orgType") === "none" || val("relationship")
          ? "" : "Please choose your relationship to this agency.";
      case "relationshipOther":
        return val("relationship") === "other" && !v ? "Please describe your relationship." : "";

      case "firstName":
        return v ? "" : "Please enter your first name.";
      case "lastName":
        return v ? "" : "Please enter your last name.";
      case "email":
        if (!v) return "Please enter your email address.";
        return PDC.EMAIL_RE.test(v) ? "" : "Please enter a valid email address, like name@example.com.";
      case "phone":
        if (!v) return "";
        var digits = v.replace(/\D/g, "").length;
        return PHONE_RE.test(v) && digits >= 7 && digits <= 20
          ? "" : "Please enter a valid phone number, including country code if outside the U.S.";
      case "inquiry":
        if (!v) return "Please describe the nature of your inquiry.";
        return inquiry.value.length > PDC.MAX_LEN.inquiry ? "Please keep this under 2000 characters." : "";
      default:
        return "";
    }
  }

  function setError(name, message) {
    var err = document.getElementById(name + "-error");
    if (!err) return; // optional fields without rules
    err.querySelector(".field-error__text").textContent = message;
    err.hidden = !message;
    var group = name === "affiliations" ? "affiliations-group" : RADIO_GROUPS[name] ? name + "-group" : null;
    var wrapper = group ? document.getElementById(group) : fieldEl(name).closest(".field");
    wrapper.classList.toggle("field--invalid", !!message);
    if (!RADIO_GROUPS[name]) {
      if (message) fieldEl(name).setAttribute("aria-invalid", "true");
      else fieldEl(name).removeAttribute("aria-invalid");
    }
  }

  function validateStep(n) {
    var errors = [];
    STEP_FIELDS[n].forEach(function (name) {
      var msg = check(name);
      setError(name, msg);
      if (msg) errors.push({ name: name, message: msg });
    });
    return errors;
  }

  function stepIsValid(n) {
    return STEP_FIELDS[n].every(function (name) { return !check(name); });
  }

  /** Highest step the visitor may be on, given their answers so far. */
  function furthestAllowed(step) {
    for (var i = 1; i < Math.min(step, LAST); i++) if (!stepIsValid(i)) return i;
    return step;
  }

  // --------------------------------------------------------- error summary

  function updateTitle() {
    document.title = (summary.hidden ? "" : "Error: ") + "Step " + currentStep + " of " + LAST + ": " +
      STEP_NAMES[currentStep] + " | " + BASE_TITLE;
  }

  function hideSummary() {
    summary.hidden = true;
    summary.querySelector(".error-summary__list").innerHTML = "";
    updateTitle();
  }

  function showSummary(errors) {
    summary.querySelector(".error-summary__title").textContent = "Please fix " + errors.length + " " +
      (errors.length === 1 ? "problem" : "problems") + " before continuing";
    summary.querySelector(".error-summary__list").innerHTML = errors.map(function (e) {
      return PDC.html`<li><a href="#${fieldEl(e.name).id}">${e.message}</a></li>`;
    }).join("");
    summary.hidden = false;
    updateTitle();
    summary.focus();
    summary.scrollIntoView({ block: "start" });
  }

  // Summary links move keyboard focus to the field (a plain anchor wouldn't).
  summary.addEventListener("click", function (e) {
    var link = e.target.closest("a[href^='#']");
    if (!link) return;
    e.preventDefault();
    var target = document.getElementById(link.getAttribute("href").slice(1));
    if (target) { target.focus(); target.scrollIntoView({ block: "center" }); }
  });

  // ----------------------------------------------------------------- steps

  function showStep(n, opts) {
    opts = opts || {};
    currentStep = n;
    form.hidden = n === LAST;
    confirmation.hidden = n !== LAST;
    form.querySelectorAll("[data-step]").forEach(function (s) { s.hidden = Number(s.dataset.step) !== n; });

    document.querySelectorAll("[data-progress-step]").forEach(function (li) {
      var i = Number(li.dataset.progressStep);
      var done = i < n || n === LAST;
      li.classList.toggle("is-complete", done);
      li.classList.toggle("is-current", i === n && n !== LAST);
      if (i === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      li.querySelector(".progress__state").textContent = done ? " (completed)" : i === n ? " (current)" : "";
    });
    document.getElementById("progress-status").textContent = "Step " + n + " of " + LAST;
    updateTitle();

    if (opts.focus !== false) {
      window.scrollTo(0, 0);
      document.getElementById("step-" + n + "-title").focus({ preventScroll: true });
    }
  }

  function goNext() {
    var errors = validateStep(currentStep);
    if (errors.length) { showSummary(errors); return; }
    hideSummary();
    var next = currentStep + 1;
    history.pushState({ step: next }, "", STEP_HASH[next]);
    pushed[next] = true;
    showStep(next);
  }

  function goBack() {
    hideSummary();
    if (pushed[currentStep]) {
      history.back(); // the popstate handler shows the previous step
    } else {
      var prev = currentStep - 1;
      history.replaceState({ step: prev }, "", STEP_HASH[prev] || location.pathname);
      showStep(prev);
    }
  }

  window.addEventListener("popstate", function (e) {
    var step = (e.state && e.state.step) || 1;
    if (step === LAST) step = 1; // after submitting, Back starts a fresh form
    var allowed = furthestAllowed(step);
    if (allowed !== step) history.replaceState({ step: allowed }, "", STEP_HASH[allowed] || location.pathname);
    pushed = {};
    for (var i = 2; i <= allowed; i++) pushed[i] = true;
    hideSummary();
    showStep(allowed);
  });

  form.querySelectorAll("[data-next]").forEach(function (b) { b.addEventListener("click", goNext); });
  form.querySelectorAll("[data-back]").forEach(function (b) { b.addEventListener("click", goBack); });

  // ---------------------------------------------------------------- submit

  /** The agency answers in the shape storage.js saves (only visible fields). */
  function buildAgency() {
    var t = val("orgType");
    if (!t || t === "none") return { orgType: "none" };
    var a = { orgType: t };
    function put(key, field) { if (isShown(field) && val(field)) a[key] = val(field); }
    switch (t) {
      case "federal":
        put("agencyId", "fedAgency"); put("agencyOther", "fedAgencyOther");
        put("subAgencyId", "fedSub"); put("subAgencyOther", "fedSubOther");
        break;
      case "legislative":
        put("agencyId", "legBody"); put("agencyOther", "legBodyOther"); put("memberName", "memberName");
        break;
      case "state":
        put("stateCode", "stateCode"); put("officeName", "stateOffice");
        break;
      case "local":
        put("jurisdiction", "jurisdiction"); put("stateCode", "localState"); put("officeName", "localOffice");
        break;
      case "tribal":
        put("tribalNation", "tribalNation");
        break;
      case "foreign":
        put("countryId", "countryId"); put("foreignOffice", "foreignOffice");
        break;
      case "international":
        put("agencyId", "intlOrg"); put("agencyOther", "intlOrgOther");
        break;
    }
    put("officeDivision", "officeDivision");
    a.relationship = val("relationship");
    put("relationshipOther", "relationshipOther");
    return a;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (currentStep !== 3) { goNext(); return; } // Enter pressed on an earlier step
    for (var n = 1; n <= 3; n++) {
      var errors = validateStep(n);
      if (errors.length) {
        if (n !== currentStep) showStep(n, { focus: false });
        showSummary(errors);
        return;
      }
    }

    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting…";

    var finish = function () {
      PDC.storage.session.remove(DRAFT_KEY);
      form.reset();
      clearAgency();
      syncOther();
      syncAgency();
      updateCount();
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit";
      history.replaceState({ step: LAST }, "", STEP_HASH[LAST]);
      pushed = {};
      showStep(LAST);
    };

    // Honeypot filled in: almost certainly a bot. Pretend it worked, save nothing.
    if (form.elements.website.value) { finish(); return; }

    var fields = { affiliations: checkedAffiliations(), agency: buildAgency() };
    TEXT_FIELDS.forEach(function (name) { fields[name] = val(name); });
    if (!otherBox.checked) fields.affiliationOther = "";
    PDC.storage.add(fields).then(finish, function () {
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit";
      showSummary([{ name: "inquiry", message: "Sorry, your submission could not be saved. Please try again." }]);
    });
  });

  confirmation.querySelector("[data-restart]").addEventListener("click", function () {
    history.replaceState({ step: 1 }, "", location.pathname);
    showStep(1);
  });

  // ----------------------------------------------------- inline validation

  /** Validation name for an element (combobox text boxes have no name of their own). */
  function nameOf(el) {
    if (el.name) return el.name;
    var combo = el.closest && el.closest("[data-combo]");
    return combo ? combo.dataset.combo : "";
  }

  var dirty = {};
  form.addEventListener("input", function (e) {
    var name = nameOf(e.target);
    if (!name || RADIO_GROUPS[name]) return;
    dirty[name] = true;
    // Clear an error as soon as the field is fixed.
    if (fieldEl(name).getAttribute("aria-invalid") === "true") setError(name, check(name));
  });
  form.addEventListener("focusout", function (e) {
    var name = nameOf(e.target);
    if (!name || RADIO_GROUPS[name] || !dirty[name]) return;
    // Comboboxes settle their value just after blur.
    setTimeout(function () { setError(name, check(name)); }, combos[name] ? 200 : 0);
  });
  form.addEventListener("change", function (e) {
    var name = e.target.name;
    if (name === "affiliations") {
      if (e.target === otherBox) syncOther();
      if (!document.getElementById("affiliations-error").hidden) setError("affiliations", check("affiliations"));
    } else if (name === "orgType") {
      clearAgency();
      syncAgency();
      setError("orgType", "");
    } else if (name === "relationship") {
      syncAgency();
      setError("relationship", "");
      setError("relationshipOther", "");
    } else if (name === "legBody") {
      clearFields(["legBodyOther", "memberName"]);
      syncAgency();
    } else if (name === "intlOrg") {
      syncAgency();
    } else if (name === "fedSub") {
      syncAgency();
    }
    // Re-check a field that is showing an error once its value changes.
    if (name && document.getElementById(name + "-error") && !document.getElementById(name + "-error").hidden) {
      setError(name, check(name));
    }
  });

  // ------------------------------------------------------ "Other" checkbox

  function syncOther() {
    var on = otherBox.checked;
    otherWrap.hidden = !on;
    otherBox.setAttribute("aria-expanded", String(on));
    if (!on) setError("affiliationOther", "");
  }

  // --------------------------------------------------- the agency page

  function show(id, on) { document.getElementById(id).hidden = !on; }

  /** Show the fields that apply to the current answers. */
  function syncAgency() {
    var t = val("orgType");
    show("agency-details", !!t && t !== "none");
    form.querySelectorAll("[data-panel]").forEach(function (p) { p.hidden = p.dataset.panel !== t; });

    var dept = val("fedAgency");
    var hasChildren = !!dept && dept !== "other" && agenciesReady && PDC.agencies.federalChildren(dept).length > 0;
    show("fedAgencyOther-wrap", dept === "other");
    show("fedSub-wrap", hasChildren);
    show("fedSubOther-wrap", hasChildren && val("fedSub") === "other");

    var leg = val("legBody");
    show("legBodyOther-wrap", leg === "other");
    show("memberName-wrap", !!(agenciesReady && legEntry() && legEntry().needsName));

    show("intlOrgOther-wrap", val("intlOrg") === "other");
    show("relationshipOther-wrap", val("relationship") === "other");

    // Errors on fields that just disappeared no longer apply.
    STEP_FIELDS[2].forEach(function (name) { if (!RADIO_GROUPS[name] && !isShown(name)) setError(name, ""); });
  }

  function clearFields(names) {
    names.forEach(function (name) {
      if (combos[name]) combos[name].clear();
      else if (RADIO_GROUPS[name]) form.querySelectorAll('input[name="' + name + '"]').forEach(function (r) { r.checked = false; });
      else if (named(name)) named(name).value = "";
      setError(name, "");
    });
  }

  /** Changing the organization type clears every other answer on the page. */
  function clearAgency() {
    clearFields(AGENCY_FIELDS.concat("relationship"));
    if (combos.fedSub) combos.fedSub.setOptions([]);
  }

  function subAgencyOptions(dept) {
    return dept && dept !== "other" ? PDC.agencies.toOptions(PDC.agencies.federalChildren(dept)) : [];
  }

  function setupAgencyFields() {
    var A = PDC.agencies;

    // Department box: departments and independent agencies, plus (only when
    // searching) their components, so typing "DARPA" finds it right away.
    var components = A.toOptions(A.federalComponents(), { prefix: "sub:", withParent: true })
      .map(function (o) {
        o.sublabel = "Part of " + o.sublabel;
        o.tier = 1;
        o.onlyWhenSearching = true;
        return o;
      });
    combos.fedAgency = new PDC.Combobox(document.querySelector('[data-combo="fedAgency"]'), {
      options: A.toOptions(A.federalTop()).concat(components),
      otherOption: OTHER,
      onChange: function (id) {
        var sub = "";
        if (id.indexOf("sub:") === 0) { // a component was picked: fill in both boxes
          sub = id.slice(4);
          id = A.byId[sub].parent;
          combos.fedAgency.setValue(id);
        }
        clearFields(["fedAgencyOther", "fedSub", "fedSubOther"]);
        combos.fedSub.setOptions(subAgencyOptions(id));
        if (sub) combos.fedSub.setValue(sub);
        syncAgency();
      }
    });
    combos.fedSub = new PDC.Combobox(document.querySelector('[data-combo="fedSub"]'), {
      options: [], otherOption: OTHER
    });
    combos.legBody = new PDC.Combobox(document.querySelector('[data-combo="legBody"]'), {
      options: A.data.legislative.map(function (e) { // keep the order from agencies.json
        return A.toOptions([e])[0];
      }),
      otherOption: "Other"
    });
    combos.intlOrg = new PDC.Combobox(document.querySelector('[data-combo="intlOrg"]'), {
      options: A.toOptions(A.data.internationalOrganizations), otherOption: OTHER
    });

    form.querySelectorAll("select[data-list]").forEach(function (sel) {
      var entries = A.data[sel.dataset.list].slice().sort(function (a, b) { return a.name.localeCompare(b.name); });
      sel.insertAdjacentHTML("beforeend", entries.map(function (e) {
        return PDC.html`<option value="${e.id}">${e.name}</option>`;
      }).join(""));
    });
  }

  // ----------------------------------------------------- character counter

  var countEl = document.querySelector("#inquiry-count [data-count]");
  var countWrap = document.getElementById("inquiry-count");
  var countLive = document.getElementById("inquiry-count-live");
  var lastAnnounced = null;

  function updateCount() {
    var len = inquiry.value.length;
    var remaining = PDC.MAX_LEN.inquiry - len;
    countEl.textContent = len;
    countWrap.classList.toggle("is-near", remaining <= 200 && remaining > 0);
    countWrap.classList.toggle("is-max", remaining <= 0);
    // Announce only at a few thresholds so screen readers aren't flooded.
    var threshold = remaining <= 0 ? 0 : remaining <= 50 ? 50 : remaining <= 200 ? 200 : null;
    if (threshold !== lastAnnounced) {
      lastAnnounced = threshold;
      countLive.textContent = threshold === null ? ""
        : threshold === 0 ? "Character limit reached." : remaining + " characters remaining.";
    }
  }
  inquiry.addEventListener("input", updateCount);

  // ------------------------------------------------------ draft (this tab)

  var draftRestored = false; // don't overwrite the saved agency answers before they're restored

  function saveDraft() {
    var old = PDC.storage.session.get(DRAFT_KEY) || {};
    var data = { affiliations: checkedAffiliations(), fields: {}, agency: old.agency || {} };
    TEXT_FIELDS.forEach(function (name) { data.fields[name] = named(name).value; });
    if (draftRestored) {
      data.agency = { orgType: val("orgType"), relationship: val("relationship") };
      AGENCY_FIELDS.forEach(function (name) { data.agency[name] = named(name).value; });
    }
    PDC.storage.session.set(DRAFT_KEY, data);
  }

  function restoreDraft() {
    var data = PDC.storage.session.get(DRAFT_KEY);
    if (!data) return;
    form.querySelectorAll('input[name="affiliations"]').forEach(function (cb) {
      cb.checked = (data.affiliations || []).indexOf(cb.value) !== -1;
    });
    Object.keys(data.fields || {}).forEach(function (name) {
      if (named(name)) named(name).value = data.fields[name];
    });
  }

  function setRadio(name, value) {
    form.querySelectorAll('input[name="' + name + '"]').forEach(function (r) { r.checked = r.value === value; });
  }

  function restoreAgencyDraft() {
    var data = PDC.storage.session.get(DRAFT_KEY);
    var a = data && data.agency;
    if (a) {
      setRadio("orgType", a.orgType);
      setRadio("relationship", a.relationship);
      AGENCY_FIELDS.forEach(function (name) {
        var v = a[name] || "";
        if (name === "fedSub") combos.fedSub.setOptions(subAgencyOptions(a.fedAgency));
        if (combos[name]) combos[name].setValue(v);
        else if (named(name)) named(name).value = v;
      });
    }
    draftRestored = true;
  }

  form.addEventListener("input", saveDraft);
  form.addEventListener("change", saveDraft);

  // ------------------------------------------------------------------ init

  restoreDraft();
  syncOther();
  updateCount();
  syncAgency();
  history.replaceState({ step: 1 }, "", location.pathname + (location.hash === "#submitted" ? "" : location.hash));
  showStep(1, { focus: false });

  PDC.agencies.load().then(function () {
    agenciesReady = true;
    setupAgencyFields();
    restoreAgencyDraft();
    syncAgency();
  }, function () {
    document.getElementById("agency-load-error").hidden = false;
    form.querySelector('[data-step="2"] [data-next]').disabled = true;
    draftRestored = false;
  }).then(function () {
    // Refreshed part-way through? Go back to the same step if the earlier ones are complete.
    var wanted = location.hash === "#contact" ? 3 : location.hash === "#agency" ? 2 : 1;
    var start = furthestAllowed(wanted);
    for (var i = 2; i <= start; i++) pushed[i] = false;
    history.replaceState({ step: start }, "", STEP_HASH[start] || location.pathname);
    showStep(start, { focus: false });
  });
})(window.PDC);
