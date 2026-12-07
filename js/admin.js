/*
 * admin.js: the admin page.
 *
 * Views (switched by the URL hash so the browser Back button works):
 *   admin.html              submissions list
 *   admin.html#/s/<id>      one submission
 *   admin.html#/routing     routing rules (who new submissions go to)
 * Anyone not signed in sees the login form instead.
 *
 * All data goes through PDC.storage (js/storage.js); all user-entered text
 * is rendered through PDC.html, which escapes it.
 */
(function (PDC) {
  "use strict";

  var html = PDC.html;
  var FILTER_KEY = "purdue-dc-intake:admin-filters";
  var A = PDC.agencies;
  var agencyFilter = null; // PDC.Combobox for the Agency filter

  var views = {
    login: document.getElementById("login-view"),
    list: document.getElementById("list-view"),
    routing: document.getElementById("routing-view"),
    detail: document.getElementById("detail-view")
  };
  var filtersForm = document.getElementById("filters");
  var flashEl = document.getElementById("flash");
  var pendingFlash = null;
  var firstRoute = true;
  var lastFiltered = [];

  // =================================================================
  // Routing
  // =================================================================

  function route() {
    var match = location.hash.match(/^#\/s\/([\w-]+)$/);
    var loggedIn = PDC.auth.isLoggedIn();
    document.getElementById("header-user").hidden = !loggedIn;
    document.getElementById("header-username").textContent = PDC.auth.currentUser();

    var render = !loggedIn ? showLogin
      : match ? function () { return showDetail(match[1]); }
      : location.hash === "#/routing" ? showRouting
      : showList;
    Promise.resolve(render()).then(function (viewName) {
      Object.keys(views).forEach(function (k) { views[k].hidden = k !== viewName; });
      var tabs = document.getElementById("admin-tabs");
      tabs.hidden = viewName === "login" || viewName === "detail";
      tabs.querySelectorAll("[data-tab]").forEach(function (a) {
        if (a.dataset.tab === viewName) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
      });
      showPendingFlash();
      if (!firstRoute) {
        var heading = views[viewName].querySelector("h1");
        if (heading) heading.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
      firstRoute = false;
    }, function () {
      flashEl.innerHTML = html`<p class="flash flash--error">Sorry, the agency list (js/data/agencies.json) could not be loaded. Please reload the page.</p>`;
    });
  }

  window.addEventListener("hashchange", route);

  function go(hash) {
    if (location.hash === hash || (hash === "" && (!location.hash || location.hash === "#/"))) route();
    else location.hash = hash;
  }

  // =================================================================
  // Flash messages
  // =================================================================

  function flash(message, type) { pendingFlash = { message: message, type: type || "success" }; }

  function showPendingFlash() {
    flashEl.innerHTML = pendingFlash
      ? html`<p class="flash flash--${pendingFlash.type}">${pendingFlash.message}</p>` : "";
    pendingFlash = null;
  }

  // =================================================================
  // Confirmation modal: returns a Promise<boolean>
  // =================================================================

  var dialog = document.getElementById("confirm-dialog");

  function confirmModal(opts) {
    var opener = document.activeElement;
    document.getElementById("confirm-title").textContent = opts.title;
    document.getElementById("confirm-message").textContent = opts.message;
    var ok = dialog.querySelector("[data-dialog-confirm]");
    var cancel = dialog.querySelector("[data-dialog-cancel]");
    ok.textContent = opts.confirmLabel;
    return new Promise(function (resolve) {
      var result = false;
      function done(value) { result = value; dialog.close(); }
      function onOk() { done(true); }
      function onCancel() { done(false); }
      function onBackdrop(e) { if (e.target === dialog) done(false); }
      function onClose() {
        ok.removeEventListener("click", onOk);
        cancel.removeEventListener("click", onCancel);
        dialog.removeEventListener("click", onBackdrop);
        dialog.removeEventListener("close", onClose);
        if (!result && opener && opener.focus) opener.focus();
        resolve(result);
      }
      ok.addEventListener("click", onOk);
      cancel.addEventListener("click", onCancel);
      dialog.addEventListener("click", onBackdrop);
      dialog.addEventListener("close", onClose); // also fires on Escape
      dialog.showModal();
      cancel.focus(); // safest default
    });
  }

  // =================================================================
  // Login
  // =================================================================

  function showLogin() {
    document.getElementById("login-error").hidden = true;
    return "login";
  }

  document.getElementById("login-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var user = document.getElementById("username");
    var pass = document.getElementById("password");
    var error = document.getElementById("login-error");
    if (PDC.auth.login(user.value.trim(), pass.value)) {
      pass.value = "";
      [user, pass].forEach(function (el) { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); });
      firstRoute = false;
      route();
    } else {
      error.hidden = false;
      [user, pass].forEach(function (el) {
        el.setAttribute("aria-invalid", "true");
        el.setAttribute("aria-describedby", "login-error");
      });
      pass.value = "";
      pass.focus();
    }
  });

  document.getElementById("logout-btn").addEventListener("click", function () {
    PDC.auth.logout();
    flash("You have been logged out.", "info");
    history.replaceState(null, "", location.pathname);
    firstRoute = false;
    route();
  });

  // =================================================================
  // List view
  // =================================================================

  // Fill the filter dropdowns.
  document.getElementById("f-status").insertAdjacentHTML("beforeend",
    PDC.STATUSES.map(function (s) { return html`<option value="${s}">${s}</option>`; }).join(""));
  document.getElementById("f-affiliation").insertAdjacentHTML("beforeend",
    PDC.AFFILIATIONS.map(function (a) {
      return html`<option value="${a[0]}">${a[1].replace(" (please describe)", "")}</option>`;
    }).join(""));
  document.getElementById("f-orgtype").insertAdjacentHTML("beforeend",
    PDC.ORG_TYPES.map(function (t) { return html`<option value="${t[0]}">${t[2]}</option>`; }).join(""));

  var UNLISTED_LABEL = "Any unlisted agency (\u201cOther / not listed\u201d)";

  /** The Agency filter needs agencies.json, so it is set up once that has loaded. */
  function setupAgencyFilter() {
    agencyFilter = new PDC.Combobox(filtersForm.querySelector('[data-combo="agency"]'), {
      options: A.agencyKeyOptions().concat(A.subAgencyKeyOptions().map(function (o) {
        o.sublabel = "Sub-agency of " + o.sublabel;
        o.tier = 1;
        return o;
      })),
      otherOption: UNLISTED_LABEL
    });
  }

  function getFilters() {
    return {
      q: filtersForm.elements.q.value.trim(),
      status: filtersForm.elements.status.value,
      affiliation: filtersForm.elements.affiliation.value,
      orgType: filtersForm.elements.orgType.value,
      agency: agencyFilter ? agencyFilter.value : "",
      from: filtersForm.elements.from.value,
      to: filtersForm.elements.to.value
    };
  }

  function setFilters(f) {
    f = f || {};
    ["q", "status", "affiliation", "orgType", "from", "to"].forEach(function (k) { filtersForm.elements[k].value = f[k] || ""; });
    if (agencyFilter) agencyFilter.setValue(f.agency || "");
  }

  function clearFilters() { setFilters({}); refreshList(); }

  function hasFilters(f) { return Object.keys(f).some(function (k) { return f[k]; }); }

  /** Local midnight at the start of a YYYY-MM-DD date, as a timestamp. */
  function dayStart(ymd, addDays) {
    var p = ymd.split("-").map(Number);
    return new Date(p[0], p[1] - 1, p[2] + (addDays || 0)).getTime();
  }

  function applyFilters(list, f) {
    var q = f.q.toLowerCase();
    var from = f.from ? dayStart(f.from) : null;
    var before = f.to ? dayStart(f.to, 1) : null; // "To" date is inclusive
    return list.filter(function (s) {
      var t = new Date(s.createdAt).getTime();
      if (f.status && s.status !== f.status) return false;
      if (f.affiliation && s.affiliations.indexOf(f.affiliation) === -1) return false;
      if (f.orgType && s.agency.orgType !== f.orgType) return false;
      if (f.agency) {
        var key = f.agency === "other" ? "unlisted" : f.agency;
        if (A.describe(s.agency).filterKeys.indexOf(key) === -1) return false;
      }
      if (from !== null && t < from) return false;
      if (before !== null && t >= before) return false;
      if (q) {
        var d = A.describe(s.agency);
        var hay = [s.firstName + " " + s.lastName, s.email, s.organization, d.display, s.agency.officeDivision || ""]
          .join("\n").toLowerCase();
        if (hay.indexOf(q) === -1) return false;
      }
      return true;
    });
  }

  function showList() {
    return PDC.storage.getAll().then(function (all) {
      renderList(all);
      return "list";
    });
  }

  function renderList(all) {
    var f = getFilters();
    var rows = applyFilters(all, f);
    lastFiltered = rows;
    var filtered = hasFilters(f);

    // Summary cards (counts across ALL submissions). Clicking one filters by status.
    var counts = { Total: all.length };
    PDC.STATUSES.forEach(function (s) { counts[s] = 0; });
    all.forEach(function (s) { counts[s.status] = (counts[s.status] || 0) + 1; });
    document.getElementById("summary").innerHTML = ["Total"].concat(PDC.STATUSES).map(function (label) {
      var status = label === "Total" ? "" : label;
      var active = f.status === status && !f.q && !f.affiliation && !f.orgType && !f.agency && !f.from && !f.to;
      return html`<li><button type="button" class="summary__card summary__card--${PDC.statusSlug(label)}${active ? " is-active" : ""}"
          data-status="${status}" aria-pressed="${active ? "true" : "false"}">
          <span class="summary__count">${counts[label]}</span>
          <span class="summary__label">${label}<span class="visually-hidden"> submissions${label === "Total" ? "" : ": show only these"}</span></span>
        </button></li>`;
    }).join("");

    renderTopAgencies(all, f);

    document.getElementById("results-count").textContent = filtered
      ? "Showing " + rows.length + " of " + all.length + " submissions"
      : all.length + " submissions";
    document.getElementById("export-label").textContent = filtered
      ? "Export CSV (" + rows.length + " filtered)" : "Export CSV";

    var container = document.getElementById("table-container");
    if (!rows.length) {
      container.innerHTML = html`<div class="empty card"><p class="empty__title">No submissions match these filters.</p>
        ${filtered ? html`<p><button class="btn btn--secondary btn--sm" type="button" data-clear>Clear filters</button></p>` : ""}</div>`;
      return;
    }
    container.innerHTML = html`<div class="table-wrap"><table class="data-table">
      <caption class="visually-hidden">Submissions, newest first. Select a name to open the full submission.</caption>
      <thead><tr>
        <th scope="col">Date</th><th scope="col">Name</th><th scope="col">Organization type</th>
        <th scope="col">Agency</th><th scope="col">Relationship</th><th scope="col">Organization</th><th scope="col">Email</th>
        <th scope="col">Affiliation(s)</th><th scope="col">Inquiry</th><th scope="col">Requested contact</th>
        <th scope="col">Status</th><th scope="col">Assigned to</th>
      </tr></thead>
      <tbody>${rows.map(rowHtml)}</tbody>
    </table></div>`;
  }

  function rowHtml(s) {
    var href = "#/s/" + s.id;
    var noteCount = s.notes.filter(function (n) { return n.kind === "note"; }).length;
    var preview = s.inquiry.length > 110 ? s.inquiry.slice(0, 108).trim() + "…" : s.inquiry;
    var d = A.describe(s.agency);
    var none = s.agency.orgType === "none";
    return html`<tr class="is-clickable" data-href="${href}">
      <td class="nowrap"><time datetime="${s.createdAt}">${PDC.formatDate(s.createdAt, { month: "short", day: "numeric", year: "numeric" })}</time>
        <span class="cell-sub">${PDC.formatDate(s.createdAt, { hour: "numeric", minute: "2-digit" })}</span></td>
      <td class="nowrap"><a class="row-link" href="${href}">${s.firstName} ${s.lastName}</a>${noteCount
        ? html`<span class="note-pill" title="${noteCount} note(s)"><span class="visually-hidden">, </span>${noteCount}<span class="visually-hidden"> notes</span><svg aria-hidden="true" viewBox="0 0 16 16" width="11" height="11"><path d="M3 2h10v9H7l-4 3z" fill="currentColor"/></svg></span>` : ""}</td>
      <td class="cell-type">${PDC.orgTypeLabel(s.agency.orgType, true) || "—"}</td>
      <td class="cell-agency">${none ? html`<span class="muted">—</span>` : html`${d.display || "—"}${d.unlisted
        ? html`<br><span class="badge badge--unlisted">Unlisted agency</span>` : ""}`}</td>
      <td class="nowrap">${none ? "—" : relationshipText(s.agency)}</td>
      <td class="cell-org">${s.organization || "—"}</td>
      <td><span class="cell-email">${s.email}</span></td>
      <td><ul class="chips">${s.affiliations.map(function (a) { return html`<li class="chip">${PDC.affiliationLabel(a, true)}</li>`; })}</ul></td>
      <td class="cell-preview"><span>${preview}</span></td>
      <td class="cell-contact">${s.purdueContact || "—"}</td>
      <td><span class="badge badge--${PDC.statusSlug(s.status)}">${s.status}</span></td>
      <td class="nowrap">${s.assignedTo || "—"}</td>
    </tr>`;
  }

  function relationshipText(a) {
    if (!a.relationship) return "—";
    return a.relationship === "other" && a.relationshipOther ? "Other: " + a.relationshipOther : PDC.relationshipLabel(a.relationship);
  }

  /** "Top agencies" panel: the five most common agencies across all submissions. */
  function renderTopAgencies(all, f) {
    var groups = {};
    all.forEach(function (s) {
      var d = A.describe(s.agency);
      if (!d.group) return;
      var keys = A.routingKeys(s.agency);
      var id = keys.agency || "q:" + d.primary;
      var g = groups[id] = groups[id] || { id: id, label: d.group, count: 0 };
      g.count++;
    });
    var top = Object.keys(groups).map(function (k) { return groups[k]; })
      .sort(function (a, b) { return b.count - a.count || a.label.localeCompare(b.label); }).slice(0, 5);
    document.getElementById("top-agencies-list").innerHTML = top.length
      ? html`<ol>${top.map(function (g) {
          var active = f.agency === g.id || (g.id.indexOf("q:") === 0 && f.q === g.id.slice(2));
          return html`<li><button type="button" data-top="${g.id}" aria-pressed="${active ? "true" : "false"}">${g.label}<span class="visually-hidden">: show only these</span></button>
            <span class="count">${g.count}</span></li>`;
        })}</ol>`
      : html`<p class="muted small">No agency information yet.</p>`;
  }

  document.getElementById("top-agencies").addEventListener("click", function (e) {
    var btn = e.target.closest("[data-top]");
    if (!btn) return;
    var id = btn.dataset.top;
    setFilters(id.indexOf("q:") === 0 ? { q: id.slice(2) } : { agency: id });
    refreshList();
  });

  function refreshList() {
    PDC.storage.session.set(FILTER_KEY, getFilters());
    PDC.storage.getAll().then(renderList);
  }

  filtersForm.addEventListener("input", refreshList);
  filtersForm.addEventListener("change", refreshList);
  filtersForm.addEventListener("submit", function (e) { e.preventDefault(); });
  filtersForm.addEventListener("reset", function (e) { e.preventDefault(); clearFilters(); });

  document.getElementById("summary").addEventListener("click", function (e) {
    var card = e.target.closest("[data-status]");
    if (!card) return;
    setFilters({ status: card.dataset.status });
    refreshList();
  });

  document.getElementById("table-container").addEventListener("click", function (e) {
    if (e.target.closest("[data-clear]")) { clearFilters(); return; }
    var row = e.target.closest("tr[data-href]");
    if (!row || e.target.closest("a, button")) return;
    if (String(window.getSelection())) return; // let people select and copy text
    location.hash = row.dataset.href;
  });

  document.getElementById("export-btn").addEventListener("click", exportCsv);

  document.getElementById("reset-btn").addEventListener("click", function () {
    confirmModal({
      title: "Reset demo data?",
      message: "This deletes every submission, note, and routing rule in this browser, including any you added or changed, and restores the 15 demo submissions and the demo routing rules.",
      confirmLabel: "Reset demo data"
    }).then(function (yes) {
      if (!yes) return;
      PDC.storage.reset().then(function () {
        setFilters({});
        PDC.storage.session.remove(FILTER_KEY);
        flash("Demo data has been reset.");
        go("");
      });
    });
  });

  // =================================================================
  // CSV export (exactly the rows currently shown)
  // =================================================================

  function csvCell(value) {
    var v = value === null || value === undefined ? "" : String(value);
    // Stop spreadsheets from running cell contents as formulas.
    if (/^[=+\-@\t\r]/.test(v) && !/^[+-]\d/.test(v)) v = "'" + v;
    return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }

  function exportCsv() {
    var header = ["Submitted", "Status", "Assigned to", "Routing rule", "First name", "Last name", "Organization", "Email",
      "Phone", "Affiliations", "Other affiliation",
      "Organization type", "Department or agency", "Department or agency (other, not listed)",
      "Sub-agency or component", "Sub-agency (other, not listed)", "Member or committee name",
      "State", "City, county, or jurisdiction", "Agency or office name", "Tribal nation or government",
      "Country", "Ministry, embassy, or office", "Specific office or division",
      "Relationship to agency", "Relationship (other)", "Unlisted agency",
      "Inquiry", "Requested Purdue contact", "Notes", "ID"];
    var lines = [header.map(csvCell).join(",")];
    lastFiltered.forEach(function (s) {
      var notes = s.notes.map(function (n) {
        return PDC.formatDate(n.createdAt) + " (" + n.author + "): " + n.body;
      }).join(" | ");
      var a = s.agency || {};
      lines.push([
        PDC.formatDate(s.createdAt), s.status, s.assignedTo, s.routedBy ? s.routedBy.rule : "",
        s.firstName, s.lastName, s.organization, s.email,
        s.phone, s.affiliations.map(function (x) { return PDC.affiliationLabel(x); }).join("; "),
        s.affiliationOther,
        PDC.orgTypeLabel(a.orgType), a.agencyLabel || "", a.agencyOther || "",
        a.subAgencyLabel || "", a.subAgencyOther || "", a.memberName || "",
        a.stateName || a.stateCode || "", a.jurisdiction || "", a.officeName || "", a.tribalNation || "",
        a.countryName || "", a.foreignOffice || "", a.officeDivision || "",
        a.relationship ? PDC.relationshipLabel(a.relationship) : "", a.relationshipOther || "",
        A.describe(a).unlisted ? "Yes" : "No",
        s.inquiry, s.purdueContact, notes, s.id
      ].map(csvCell).join(","));
    });
    // The BOM makes Excel read accented characters correctly.
    var blob = new Blob(["﻿" + lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "purdue-dc-submissions-" + new Date().toISOString().slice(0, 10) + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  // =================================================================
  // Detail view
  // =================================================================

  function showDetail(id) {
    return Promise.all([PDC.storage.getById(id), PDC.storage.getRules()]).then(function (r) {
      var s = r[0];
      if (!s) {
        flash("That submission no longer exists.", "error");
        history.replaceState(null, "", location.pathname);
        return showList();
      }
      teamMembers = uniqueOwners(r[1]);
      renderDetail(s);
      return "detail";
    });
  }

  var teamMembers = [];
  function uniqueOwners(rules) {
    var seen = {};
    return rules.map(function (r) { return r.ownerName; })
      .filter(function (n) { return n && !seen[n] && (seen[n] = true); }).sort();
  }

  /** The "Agency" card on the detail page: every answer from the agency step. */
  function agencyCard(a) {
    var d = A.describe(a);
    var rows = [];
    function row(label, value, extra) { if (value) rows.push(html`<div><dt>${label}</dt><dd>${value}${extra || ""}</dd></div>`); }
    var unlisted = html` <span class="badge badge--unlisted">Unlisted agency</span>`;
    row("Organization type", PDC.orgTypeLabel(a.orgType));
    if (a.orgType === "federal") {
      row("Department or agency", a.agencyId === "other" ? "Other / not listed: " + (a.agencyOther || "") : a.agencyLabel,
        a.agencyId === "other" ? unlisted : "");
      row("Sub-agency or component", a.subAgencyId === "other" ? "Other / not listed: " + (a.subAgencyOther || "") : a.subAgencyLabel,
        a.subAgencyId === "other" ? unlisted : "");
    } else if (a.orgType === "legislative") {
      row("Office or legislative agency", a.agencyId === "other" ? "Other: " + (a.agencyOther || "") : a.agencyLabel);
      row("Member or committee name", a.memberName);
    } else if (a.orgType === "international") {
      row("International organization", a.agencyId === "other" ? "Other / not listed: " + (a.agencyOther || "") : a.agencyLabel,
        a.agencyId === "other" ? unlisted : "");
    }
    row("City, county, or jurisdiction", a.jurisdiction);
    row(a.orgType === "local" ? "State" : "State or territory", a.stateName || a.stateCode);
    row("Agency or office name", a.officeName);
    row("Tribal nation or government", a.tribalNation);
    row("Country", a.countryName);
    row("Ministry, embassy, or office", a.foreignOffice);
    row("Specific office or division", a.officeDivision);
    if (a.relationship) row("Relationship to this agency", relationshipText(a));
    return html`<section class="card" aria-labelledby="agency-heading">
        <h2 class="card__title" id="agency-heading">Agency${d.unlisted ? unlisted : ""}</h2>
        <dl class="detail-list">${rows}</dl>
      </section>`;
  }

  function renderDetail(s) {
    var statusIndex = PDC.STATUSES.indexOf(s.status);
    var notProvided = html`<span class="muted">Not provided</span>`;
    views.detail.innerHTML = html`
      <p class="breadcrumb"><a href="#"><span aria-hidden="true">&larr;</span> All submissions</a></p>
      <div class="detail-head">
        <div>
          <h1 class="page-title" tabindex="-1">${s.firstName} ${s.lastName}</h1>
          <p class="muted">Received <time datetime="${s.createdAt}">${PDC.formatDate(s.createdAt)}</time>${s.organization ? html` &middot; ${s.organization}` : ""}</p>
        </div>
        <span class="badge badge--lg badge--${PDC.statusSlug(s.status)}">${s.status}</span>
      </div>

      <div class="detail-grid">
        <div class="detail-main">
          <section class="card" aria-labelledby="sub-heading">
            <h2 class="card__title" id="sub-heading">Submission</h2>
            <dl class="detail-list">
              <div><dt>Affiliation(s)</dt><dd>
                <ul class="chips">${s.affiliations.map(function (a) {
                  return html`<li class="chip chip--lg">${PDC.affiliationLabel(a).replace(" (please describe)", "")}</li>`; })}</ul>
                ${s.affiliationOther ? html`<p class="other-desc"><span class="muted">Other:</span> ${s.affiliationOther}</p>` : ""}
              </dd></div>
              <div><dt>Email</dt><dd><a href="mailto:${s.email}">${s.email}</a></dd></div>
              <div><dt>Phone</dt><dd>${s.phone ? html`<a href="tel:${s.phone.replace(/[^\d+]/g, "")}">${s.phone}</a>` : notProvided}</dd></div>
              <div><dt>Organization</dt><dd>${s.organization || notProvided}</dd></div>
              <div class="detail-list__wide"><dt>Inquiry</dt><dd><div class="inquiry-text">${s.inquiry}</div></dd></div>
              <div class="detail-list__wide"><dt>Requested Purdue contact</dt><dd>${s.purdueContact || html`<span class="muted">None specified</span>`}</dd></div>
            </dl>
          </section>

          ${agencyCard(s.agency || { orgType: "none" })}

          <section class="card" aria-labelledby="notes-heading">
            <h2 class="card__title" id="notes-heading">Internal notes &amp; activity</h2>
            ${s.notes.length ? html`<ol class="timeline">${s.notes.map(function (n) {
              return html`<li class="timeline__item timeline__item--${n.kind}">
                <div class="timeline__meta"><strong>${n.author}</strong>
                  <time datetime="${n.createdAt}">${PDC.formatDate(n.createdAt)}</time>
                  ${n.kind === "activity" ? html`<span class="timeline__tag">Activity</span>` : ""}</div>
                <div class="timeline__body">${n.body}</div>
              </li>`; })}</ol>` : html`<p class="muted">No notes yet.</p>`}
            <form class="note-form" id="note-form" novalidate>
              <label class="field__label" for="note-body">Add a note</label>
              <textarea class="input textarea" id="note-body" rows="3" maxlength="${PDC.MAX_LEN.note}"
                placeholder="Visible to the Purdue@DC team only" aria-describedby="note-error"></textarea>
              <p class="field-error" id="note-error" hidden><span class="field-error__icon" aria-hidden="true">!</span><span class="field-error__text">Please type a note first.</span></p>
              <div class="actions actions--end"><button class="btn btn--primary btn--sm" type="submit">Add note</button></div>
            </form>
          </section>
        </div>

        <aside class="detail-side" aria-label="Workflow">
          <section class="card" aria-labelledby="wf-heading">
            <h2 class="card__title" id="wf-heading">Workflow</h2>
            <ol class="stepper" aria-label="Status progress">${PDC.STATUSES.map(function (st, i) {
              return html`<li class="stepper__item${i < statusIndex ? " is-done" : i === statusIndex ? " is-current" : ""}"${i === statusIndex ? html` aria-current="step"` : ""}>${st}</li>`; })}</ol>
            <form class="wf-form" id="wf-form" novalidate>
              <div class="field">
                <label class="field__label" for="wf-status">Status</label>
                <select class="input" id="wf-status">${PDC.STATUSES.map(function (st) {
                  return html`<option value="${st}"${st === s.status ? html` selected` : ""}>${st}</option>`; })}</select>
              </div>
              <div class="field">
                <label class="field__label" for="wf-assigned">Assigned to</label>
                <input class="input" id="wf-assigned" value="${s.assignedTo}" list="team-members" maxlength="${PDC.MAX_LEN.assignedTo}"
                  placeholder="Team member name" autocomplete="off">
                <datalist id="team-members">${teamMembers.map(function (m) { return html`<option value="${m}">`; })}</datalist>
              </div>
              <button class="btn btn--primary btn--block" type="submit">Save changes</button>
            </form>
            <p class="muted small">${s.routedBy
              ? html`Auto-assigned by routing rule \u201c${s.routedBy.rule}\u201d to ${s.routedBy.ownerName} (<a href="mailto:${s.routedBy.ownerEmail}">${s.routedBy.ownerEmail}</a>).`
              : "No routing rule matched when this was submitted."}</p>
            <p class="muted small">Last updated ${PDC.formatDate(s.updatedAt)}</p>
          </section>

          <section class="card card--danger" aria-labelledby="danger-heading">
            <h2 class="card__title" id="danger-heading">Delete submission</h2>
            <p class="small muted">Permanently removes this submission and its notes.</p>
            <button class="btn btn--danger btn--block" type="button" id="delete-btn">Delete submission</button>
          </section>
        </aside>
      </div>`;

    // --- workflow: status + assignee (changes are logged as activity)
    document.getElementById("wf-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var status = document.getElementById("wf-status").value;
      var assignedTo = document.getElementById("wf-assigned").value.trim();
      var changes = [];
      if (status !== s.status) changes.push("Status changed from " + s.status + " to " + status + ".");
      if (assignedTo !== s.assignedTo) {
        changes.push(assignedTo ? "Assigned to " + assignedTo + "." : "Unassigned (was " + s.assignedTo + ").");
      }
      if (!changes.length) { flash("No changes to save.", "info"); showPendingFlash(); return; }
      PDC.storage.update(s.id, {
        status: status, assignedTo: assignedTo,
        newNote: { author: PDC.auth.currentUser(), body: changes.join(" "), kind: "activity" }
      }).then(function (updated) {
        flash("Submission updated.");
        renderDetail(updated);
        showPendingFlash();
        document.getElementById("wf-status").focus();
      });
    });

    // --- notes
    document.getElementById("note-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var box = document.getElementById("note-body");
      var err = document.getElementById("note-error");
      var body = box.value.trim();
      if (!body) {
        err.hidden = false;
        box.setAttribute("aria-invalid", "true");
        box.focus();
        return;
      }
      PDC.storage.update(s.id, { newNote: { author: PDC.auth.currentUser(), body: body, kind: "note" } })
        .then(function (updated) {
          flash("Note added.");
          renderDetail(updated);
          showPendingFlash();
          document.getElementById("note-body").focus();
        });
    });

    // --- delete
    document.getElementById("delete-btn").addEventListener("click", function () {
      confirmModal({
        title: "Delete this submission?",
        message: "The submission from " + s.firstName + " " + s.lastName +
          " and all of its notes will be permanently deleted from this browser. This cannot be undone.",
        confirmLabel: "Delete"
      }).then(function (yes) {
        if (!yes) return;
        PDC.storage.remove(s.id).then(function () {
          flash("Deleted the submission from " + s.firstName + " " + s.lastName + ".");
          go("");
        });
      });
    });
  }

  // =================================================================
  // Routing rules view
  // =================================================================

  var editingRuleId = null; // id of the rule in the form, or null when adding

  function showRouting() {
    return PDC.storage.getRules().then(function (rules) {
      renderRouting(rules);
      return "routing";
    });
  }

  function comboMarkup(id, name, label, hint) {
    return html`<div class="field" data-target-field="${name}" hidden>
        <label class="field__label" for="${id}">${label}</label>
        <p class="field__hint" id="${id}-hint">${hint}</p>
        <div class="combo" data-combo="${name}">
          <input class="input combo__input" type="text" id="${id}" aria-describedby="${id}-hint ${id}-error">
          <button class="combo__toggle" type="button" tabindex="-1" aria-label="Show all options" aria-controls="${id}-listbox"><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16"><path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <ul class="combo__list" id="${id}-listbox" role="listbox" aria-label="${label}" hidden></ul>
          <p class="visually-hidden" id="${id}-status" aria-live="polite"></p>
          <input type="hidden" name="${name}">
        </div>
        <p class="field-error" id="${id}-error" hidden><span class="field-error__icon" aria-hidden="true">!</span><span class="field-error__text"></span></p>
      </div>`;
  }

  function errorMarkup(id) {
    return html`<p class="field-error" id="${id}-error" hidden><span class="field-error__icon" aria-hidden="true">!</span><span class="field-error__text"></span></p>`;
  }

  function renderRouting(rules) {
    var hasDefault = rules.some(function (r) { return r.level === "default"; });
    views.routing.innerHTML = html`
      <div class="page-head">
        <h1 class="page-title" id="routing-title" tabindex="-1">Routing rules</h1>
      </div>

      <section class="card how-routing" aria-labelledby="how-title">
        <h2 class="card__title" id="how-title">How routing works</h2>
        <p>When someone submits the form, it is assigned automatically to the owner of the <strong>most specific</strong> rule that matches their agency answers:</p>
        <ol>
          <li><strong>Sub-agency</strong> (for example, DARPA within the Department of Defense)</li>
          <li><strong>Department or agency</strong> (for example, the Department of Energy, GAO, or the World Bank)</li>
          <li><strong>Organization type</strong> (for example, any state government)</li>
          <li><strong>Default</strong>: everything else. If there is no default rule, unmatched submissions are marked &ldquo;${PDC.routing.UNROUTED}.&rdquo;</li>
        </ol>
        <p class="muted small">Changes apply to <strong>new submissions only</strong>. Existing submissions keep their assignment; reassign them from the submission page.</p>
      </section>

      ${hasDefault ? "" : html`<p class="flash flash--error">There is no default rule, so submissions that match no other rule will be &ldquo;${PDC.routing.UNROUTED}.&rdquo;</p>`}

      <div class="table-wrap">
        <table class="data-table data-table--rules">
          <caption class="visually-hidden">Routing rules, most specific first</caption>
          <thead><tr><th scope="col">Rule type</th><th scope="col">Applies to</th><th scope="col">Owner</th><th scope="col">Owner email</th><th scope="col"><span class="visually-hidden">Actions</span></th></tr></thead>
          <tbody>${rules.length ? rules.map(function (r) {
            var target = r.level === "default" ? "Everything else"
              : r.level === "orgType" ? PDC.orgTypeLabel(r.target) : A.keyLabel(r.target);
            return html`<tr>
              <td class="nowrap">${PDC.routing.levelLabel(r.level).replace(" (everything else)", "")}</td>
              <td>${target}</td>
              <td class="nowrap">${r.ownerName}</td>
              <td><span class="cell-email">${r.ownerEmail}</span></td>
              <td class="nowrap"><button class="btn btn--secondary btn--sm" type="button" data-edit="${r.id}">Edit<span class="visually-hidden"> rule for ${target}</span></button>
                <button class="btn btn--link btn--sm" type="button" data-delete="${r.id}">Delete<span class="visually-hidden"> rule for ${target}</span></button></td>
            </tr>`;
          }) : html`<tr><td colspan="5" class="muted">No rules yet. Every new submission will be &ldquo;${PDC.routing.UNROUTED}.&rdquo;</td></tr>`}</tbody>
        </table>
      </div>

      <section class="card" aria-labelledby="rule-form-title">
        <h2 class="card__title" id="rule-form-title" tabindex="-1">Add a rule</h2>
        <form class="rule-form" id="rule-form" novalidate>
          <div class="field">
            <label class="field__label" for="rule-level">Rule type</label>
            <select class="input" id="rule-level" name="level" aria-describedby="rule-level-error">
              ${PDC.routing.LEVELS.map(function (l) { return html`<option value="${l[0]}">${l[1]}</option>`; })}
            </select>
            ${errorMarkup("rule-level")}
          </div>
          <div class="field" data-target-field="orgType" hidden>
            <label class="field__label" for="rule-orgtype">Organization type</label>
            <select class="input" id="rule-orgtype" name="orgType" aria-describedby="rule-orgtype-error">
              <option value="">Choose a type</option>
              ${PDC.ORG_TYPES.map(function (t) { return html`<option value="${t[0]}">${t[1]}</option>`; })}
            </select>
            ${errorMarkup("rule-orgtype")}
          </div>
          ${comboMarkup("rule-agency", "agency", "Department or agency", "Federal departments and agencies, Congress offices, and international organizations.")}
          ${comboMarkup("rule-subagency", "subAgency", "Sub-agency", "Federal sub-agencies and components.")}
          <div class="field">
            <label class="field__label" for="rule-owner">Owner name</label>
            <input class="input" id="rule-owner" name="ownerName" maxlength="${PDC.MAX_LEN.ownerName}" autocomplete="off" aria-describedby="rule-owner-error">
            ${errorMarkup("rule-owner")}
          </div>
          <div class="field">
            <label class="field__label" for="rule-email">Owner email</label>
            <input class="input" id="rule-email" name="ownerEmail" type="email" maxlength="${PDC.MAX_LEN.ownerEmail}" autocomplete="off" aria-describedby="rule-email-error">
            ${errorMarkup("rule-email")}
          </div>
          <div class="actions">
            <button class="btn btn--primary btn--sm" type="submit" id="rule-submit">Add rule</button>
            <button class="btn btn--secondary btn--sm" type="button" id="rule-cancel" hidden>Cancel editing</button>
          </div>
        </form>
      </section>`;

    var form = document.getElementById("rule-form");
    var combos = {
      agency: new PDC.Combobox(form.querySelector('[data-combo="agency"]'), { options: A.agencyKeyOptions() }),
      subAgency: new PDC.Combobox(form.querySelector('[data-combo="subAgency"]'), { options: A.subAgencyKeyOptions() })
    };
    var levelSel = document.getElementById("rule-level");

    function syncLevel() {
      form.querySelectorAll("[data-target-field]").forEach(function (el) {
        el.hidden = el.dataset.targetField !== levelSel.value;
      });
    }

    function setFieldError(id, message) {
      var err = document.getElementById(id + "-error");
      err.querySelector(".field-error__text").textContent = message;
      err.hidden = !message;
      var input = document.getElementById(id);
      input.closest(".field").classList.toggle("field--invalid", !!message);
      if (message) input.setAttribute("aria-invalid", "true"); else input.removeAttribute("aria-invalid");
    }

    function fillForm(rule) {
      editingRuleId = rule ? rule.id : null;
      levelSel.value = rule ? rule.level : "subAgency";
      document.getElementById("rule-orgtype").value = rule && rule.level === "orgType" ? rule.target : "";
      combos.agency.setValue(rule && rule.level === "agency" ? rule.target : "");
      combos.subAgency.setValue(rule && rule.level === "subAgency" ? rule.target : "");
      document.getElementById("rule-owner").value = rule ? rule.ownerName : "";
      document.getElementById("rule-email").value = rule ? rule.ownerEmail : "";
      document.getElementById("rule-form-title").textContent = rule ? "Edit rule" : "Add a rule";
      document.getElementById("rule-submit").textContent = rule ? "Save rule" : "Add rule";
      document.getElementById("rule-cancel").hidden = !rule;
      ["rule-level", "rule-orgtype", "rule-agency", "rule-subagency", "rule-owner", "rule-email"].forEach(function (id) { setFieldError(id, ""); });
      syncLevel();
    }

    levelSel.addEventListener("change", syncLevel);
    document.getElementById("rule-cancel").addEventListener("click", function () {
      fillForm(null);
      levelSel.focus();
    });

    views.routing.querySelector("tbody").addEventListener("click", function (e) {
      var edit = e.target.closest("[data-edit]");
      var del = e.target.closest("[data-delete]");
      if (edit) {
        fillForm(rules.filter(function (r) { return r.id === edit.dataset.edit; })[0]);
        document.getElementById("rule-form-title").scrollIntoView({ block: "start" });
        levelSel.focus({ preventScroll: true });
      } else if (del) {
        var rule = rules.filter(function (r) { return r.id === del.dataset.delete; })[0];
        confirmModal({
          title: "Delete this routing rule?",
          message: "“" + PDC.routing.describe(rule) + " → " + rule.ownerName + "” will be deleted. " +
            "Existing submissions keep their assignment.",
          confirmLabel: "Delete rule"
        }).then(function (yes) {
          if (!yes) return;
          PDC.storage.removeRule(rule.id).then(function () {
            flash("Routing rule deleted.");
            go("#/routing");
          });
        });
      }
    });

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var level = levelSel.value;
      var target = level === "orgType" ? document.getElementById("rule-orgtype").value
        : level === "agency" ? combos.agency.value
        : level === "subAgency" ? combos.subAgency.value : "";
      var ownerName = document.getElementById("rule-owner").value.trim();
      var ownerEmail = document.getElementById("rule-email").value.trim();
      var errors = [];
      var targetId = { orgType: "rule-orgtype", agency: "rule-agency", subAgency: "rule-subagency" }[level];
      var duplicate = rules.filter(function (r) {
        return r.id !== editingRuleId && r.level === level && (level === "default" || r.target === target);
      })[0];

      function err(id, msg) { setFieldError(id, msg); if (msg) errors.push(id); }
      ["rule-level", "rule-orgtype", "rule-agency", "rule-subagency"].forEach(function (id) { setFieldError(id, ""); });
      if (targetId && !target) err(targetId, level === "orgType" ? "Please choose an organization type." : "Please choose an option from the list.");
      else if (duplicate) err(targetId || "rule-level", "There is already a rule for this (owner: " + duplicate.ownerName + "). Edit that rule instead.");
      err("rule-owner", ownerName ? "" : "Please enter the owner's name.");
      err("rule-email", !ownerEmail ? "Please enter the owner's email address."
        : PDC.EMAIL_RE.test(ownerEmail) ? "" : "Please enter a valid email address, like name@example.com.");
      if (errors.length) { document.getElementById(errors[0]).focus(); return; }

      var wasEditing = !!editingRuleId;
      PDC.storage.saveRule({ id: editingRuleId, level: level, target: target, ownerName: ownerName, ownerEmail: ownerEmail })
        .then(function () {
          editingRuleId = null;
          flash((wasEditing ? "Rule saved." : "Rule added.") + " It applies to new submissions only.");
          go("#/routing");
        });
    });

    fillForm(rules.filter(function (r) { return r.id === editingRuleId; })[0] || null);
  }

  // =================================================================
  // Start
  // =================================================================

  if (!PDC.storage.isPersistent()) {
    flash("Your browser is blocking storage (for example, in private browsing), so changes will be lost when you leave this page.", "info");
  }
  PDC.storage.ready().then(function () {
    setupAgencyFilter();
    setFilters(PDC.storage.session.get(FILTER_KEY));
  }, function () {}).then(route);
})(window.PDC);
