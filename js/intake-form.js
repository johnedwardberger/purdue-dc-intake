/*
 * intake-form.js: the public three-step form.
 *
 *   Step 1  affiliation (checkboxes; "Other" reveals a required text box)
 *   Step 2  contact details + inquiry, then Submit
 *   Step 3  confirmation
 *
 * Features: inline validation, an error summary that is focused and
 * announced, Back button (and browser Back/Forward) that keeps answers,
 * live character counter, draft saved for the browser tab so a refresh
 * doesn't lose answers, honeypot spam check.
 */
(function (PDC) {
  "use strict";

  var DRAFT_KEY = "purdue-dc-intake:draft";
  var BASE_TITLE = "Contact Purdue@DC";
  var STEP_NAMES = { 1: "Affiliation", 2: "Contact & inquiry", 3: "Confirmation" };
  var STEP_FIELDS = {
    1: ["affiliations", "affiliationOther"],
    2: ["firstName", "lastName", "organization", "email", "phone", "inquiry", "purdueContact"]
  };
  var TEXT_FIELDS = STEP_FIELDS[1].slice(1).concat(STEP_FIELDS[2]);
  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  var PHONE_RE = /^\+?[\d\s().\-\/]+((x|ext\.?)\s*\d+)?$/i;

  var form = document.getElementById("intake-form");
  var summary = document.getElementById("error-summary");
  var confirmation = document.getElementById("step-3");
  var submitBtn = form.querySelector("[data-submit]");
  var inquiry = document.getElementById("inquiry");
  var currentStep = 1;
  var pushedStep2 = false; // did we add the step-2 browser history entry?

  // ------------------------------------------------------ build checkboxes

  var list = document.getElementById("affiliation-list");
  list.innerHTML = PDC.AFFILIATIONS.map(function (a) {
    var id = "affiliation-" + a[0].replace(/_/g, "-");
    var extra = a[0] === "other" ? PDC.html` aria-controls="other-wrap" aria-expanded="false"` : "";
    return PDC.html`<div class="checkbox">
        <input type="checkbox" id="${id}" name="affiliations" value="${a[0]}"${extra}>
        <label for="${id}">${a[1]}</label>
      </div>`;
  }).join("");
  var otherBox = document.getElementById("affiliation-other");
  var otherWrap = document.getElementById("other-wrap");
  form.hidden = false;

  // ---------------------------------------------------------------- values

  function val(name) { return form.elements[name].value.trim(); }

  function checkedAffiliations() {
    return Array.prototype.slice.call(form.querySelectorAll('input[name="affiliations"]:checked'))
      .map(function (el) { return el.value; });
  }

  // ------------------------------------------------------------ validation

  /** Error message for one field, or "" when valid. */
  function check(name) {
    var v = name === "affiliations" ? "" : val(name);
    switch (name) {
      case "affiliations":
        return checkedAffiliations().length ? "" : "Please select at least one affiliation.";
      case "affiliationOther":
        return otherBox.checked && !v ? "Please describe your affiliation." : "";
      case "firstName":
        return v ? "" : "Please enter your first name.";
      case "lastName":
        return v ? "" : "Please enter your last name.";
      case "email":
        if (!v) return "Please enter your email address.";
        return EMAIL_RE.test(v) ? "" : "Please enter a valid email address, like name@example.com.";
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

  function fieldEl(name) {
    return name === "affiliations" ? form.querySelector('input[name="affiliations"]') : document.getElementById(name);
  }

  function setError(name, message) {
    var err = document.getElementById(name + "-error");
    if (!err) return; // optional fields without rules
    err.querySelector(".field-error__text").textContent = message;
    err.hidden = !message;
    var wrapper = name === "affiliations" ? document.getElementById("affiliations-group") : fieldEl(name).closest(".field");
    wrapper.classList.toggle("field--invalid", !!message);
    if (name !== "affiliations") {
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

  // --------------------------------------------------------- error summary

  function updateTitle() {
    document.title = (summary.hidden ? "" : "Error: ") + "Step " + currentStep + " of 3: " +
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
    form.hidden = n === 3;
    confirmation.hidden = n !== 3;
    form.querySelectorAll("[data-step]").forEach(function (s) { s.hidden = Number(s.dataset.step) !== n; });

    document.querySelectorAll("[data-progress-step]").forEach(function (li) {
      var i = Number(li.dataset.progressStep);
      var done = i < n || n === 3;
      li.classList.toggle("is-complete", done);
      li.classList.toggle("is-current", i === n && n !== 3);
      if (i === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      li.querySelector(".progress__state").textContent = done ? " (completed)" : i === n ? " (current)" : "";
    });
    document.getElementById("progress-status").textContent = "Step " + n + " of 3";
    updateTitle();

    if (opts.focus !== false) {
      window.scrollTo(0, 0);
      document.getElementById("step-" + n + "-title").focus({ preventScroll: true });
    }
  }

  function goToStep2() {
    var errors = validateStep(1);
    if (errors.length) { showSummary(errors); return; }
    hideSummary();
    history.pushState({ step: 2 }, "", "#contact");
    pushedStep2 = true;
    showStep(2);
  }

  function goBack() {
    hideSummary();
    if (pushedStep2) {
      history.back(); // the popstate handler shows step 1
    } else {
      history.replaceState({ step: 1 }, "", location.pathname);
      showStep(1);
    }
  }

  window.addEventListener("popstate", function (e) {
    var step = (e.state && e.state.step) || 1;
    if (step === 3) step = 1; // after submitting, Back starts a fresh form
    if (step === 2 && !stepIsValid(1)) step = 1;
    pushedStep2 = step === 2;
    hideSummary();
    showStep(step);
  });

  form.querySelector("[data-next]").addEventListener("click", goToStep2);
  form.querySelector("[data-back]").addEventListener("click", goBack);

  // ---------------------------------------------------------------- submit

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var errors1 = validateStep(1);
    if (errors1.length) { showStep(1, { focus: false }); showSummary(errors1); return; }
    var errors2 = validateStep(2);
    if (errors2.length) { showSummary(errors2); return; }

    submitBtn.disabled = true;
    submitBtn.textContent = "Submitting…";

    var finish = function () {
      PDC.storage.session.remove(DRAFT_KEY);
      form.reset();
      syncOther();
      updateCount();
      submitBtn.disabled = false;
      submitBtn.textContent = "Submit";
      history.replaceState({ step: 3 }, "", "#submitted");
      pushedStep2 = false;
      showStep(3);
    };

    // Honeypot filled in: almost certainly a bot. Pretend it worked, save nothing.
    if (form.elements.website.value) { finish(); return; }

    var fields = { affiliations: checkedAffiliations() };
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

  var dirty = {};
  form.addEventListener("input", function (e) {
    var name = e.target.name;
    if (!name || name === "affiliations") return;
    dirty[name] = true;
    // Clear an error as soon as the field is fixed.
    if (e.target.getAttribute("aria-invalid") === "true") setError(name, check(name));
  });
  form.addEventListener("focusout", function (e) {
    var name = e.target.name;
    if (name && dirty[name] && name !== "affiliations") setError(name, check(name));
  });
  form.addEventListener("change", function (e) {
    if (e.target.name !== "affiliations") return;
    if (e.target === otherBox) syncOther();
    if (!document.getElementById("affiliations-error").hidden) setError("affiliations", check("affiliations"));
  });

  // ------------------------------------------------------ "Other" checkbox

  function syncOther() {
    var on = otherBox.checked;
    otherWrap.hidden = !on;
    otherBox.setAttribute("aria-expanded", String(on));
    if (!on) setError("affiliationOther", "");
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

  function saveDraft() {
    var data = { affiliations: checkedAffiliations(), fields: {} };
    TEXT_FIELDS.forEach(function (name) { data.fields[name] = form.elements[name].value; });
    PDC.storage.session.set(DRAFT_KEY, data);
  }

  function restoreDraft() {
    var data = PDC.storage.session.get(DRAFT_KEY);
    if (!data) return;
    form.querySelectorAll('input[name="affiliations"]').forEach(function (cb) {
      cb.checked = (data.affiliations || []).indexOf(cb.value) !== -1;
    });
    Object.keys(data.fields || {}).forEach(function (name) {
      if (form.elements[name]) form.elements[name].value = data.fields[name];
    });
  }

  form.addEventListener("input", saveDraft);
  form.addEventListener("change", saveDraft);

  // ------------------------------------------------------------------ init

  restoreDraft();
  syncOther();
  updateCount();
  var start = location.hash === "#contact" && stepIsValid(1) ? 2 : 1; // refreshed on step 2
  history.replaceState({ step: start }, "", start === 2 ? "#contact" : location.pathname);
  showStep(start, { focus: false });
})(window.PDC);
