/*
 * admin.js: the admin page.
 *
 * Views (switched by the URL hash so the browser Back button works):
 *   admin.html              submissions list
 *   admin.html#/s/<id>      one submission
 * Anyone not signed in sees the login form instead.
 *
 * All data goes through PDC.storage (js/storage.js); all user-entered text
 * is rendered through PDC.html, which escapes it.
 */
(function (PDC) {
  "use strict";

  var html = PDC.html;
  var FILTER_KEY = "purdue-dc-intake:admin-filters";
  var TEAM_MEMBERS = ["Alex Moreno", "Dana Whitfield", "Priya Raman", "Marcus Bell", "Erin Kowalski"];

  var views = {
    login: document.getElementById("login-view"),
    list: document.getElementById("list-view"),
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

    var render = !loggedIn ? showLogin : match ? function () { return showDetail(match[1]); } : showList;
    Promise.resolve(render()).then(function (viewName) {
      Object.keys(views).forEach(function (k) { views[k].hidden = k !== viewName; });
      showPendingFlash();
      if (!firstRoute) {
        var heading = views[viewName].querySelector("h1");
        if (heading) heading.focus({ preventScroll: true });
        window.scrollTo(0, 0);
      }
      firstRoute = false;
    });
  }

  window.addEventListener("hashchange", route);

  function go(hash) {
    if (location.hash === hash || (hash === "" && !location.hash)) route();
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

  function getFilters() {
    return {
      q: filtersForm.elements.q.value.trim(),
      status: filtersForm.elements.status.value,
      affiliation: filtersForm.elements.affiliation.value,
      from: filtersForm.elements.from.value,
      to: filtersForm.elements.to.value
    };
  }

  function setFilters(f) {
    Object.keys(f || {}).forEach(function (k) { if (filtersForm.elements[k]) filtersForm.elements[k].value = f[k] || ""; });
  }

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
      if (from !== null && t < from) return false;
      if (before !== null && t >= before) return false;
      if (q) {
        var hay = [s.firstName + " " + s.lastName, s.email, s.organization].join("\n").toLowerCase();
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
      var active = f.status === status && !f.q && !f.affiliation && !f.from && !f.to;
      return html`<li><button type="button" class="summary__card summary__card--${PDC.statusSlug(label)}${active ? " is-active" : ""}"
          data-status="${status}" aria-pressed="${active ? "true" : "false"}">
          <span class="summary__count">${counts[label]}</span>
          <span class="summary__label">${label}<span class="visually-hidden"> submissions${label === "Total" ? "" : ": show only these"}</span></span>
        </button></li>`;
    }).join("");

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
        <th scope="col">Date</th><th scope="col">Name</th><th scope="col">Organization</th><th scope="col">Email</th>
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
    return html`<tr class="is-clickable" data-href="${href}">
      <td class="nowrap"><time datetime="${s.createdAt}">${PDC.formatDate(s.createdAt, { month: "short", day: "numeric", year: "numeric" })}</time>
        <span class="cell-sub">${PDC.formatDate(s.createdAt, { hour: "numeric", minute: "2-digit" })}</span></td>
      <td class="nowrap"><a class="row-link" href="${href}">${s.firstName} ${s.lastName}</a>${noteCount
        ? html`<span class="note-pill" title="${noteCount} note(s)"><span class="visually-hidden">, </span>${noteCount}<span class="visually-hidden"> notes</span><svg aria-hidden="true" viewBox="0 0 16 16" width="11" height="11"><path d="M3 2h10v9H7l-4 3z" fill="currentColor"/></svg></span>` : ""}</td>
      <td class="cell-org">${s.organization || "—"}</td>
      <td><span class="cell-email">${s.email}</span></td>
      <td><ul class="chips">${s.affiliations.map(function (a) { return html`<li class="chip">${PDC.affiliationLabel(a, true)}</li>`; })}</ul></td>
      <td class="cell-preview"><span>${preview}</span></td>
      <td class="cell-contact">${s.purdueContact || "—"}</td>
      <td><span class="badge badge--${PDC.statusSlug(s.status)}">${s.status}</span></td>
      <td class="nowrap">${s.assignedTo || "—"}</td>
    </tr>`;
  }

  function refreshList() {
    PDC.storage.session.set(FILTER_KEY, getFilters());
    PDC.storage.getAll().then(renderList);
  }

  filtersForm.addEventListener("input", refreshList);
  filtersForm.addEventListener("change", refreshList);
  filtersForm.addEventListener("submit", function (e) { e.preventDefault(); });
  filtersForm.addEventListener("reset", function () { setTimeout(refreshList, 0); });

  document.getElementById("summary").addEventListener("click", function (e) {
    var card = e.target.closest("[data-status]");
    if (!card) return;
    filtersForm.reset();
    filtersForm.elements.status.value = card.dataset.status;
    refreshList();
  });

  document.getElementById("table-container").addEventListener("click", function (e) {
    if (e.target.closest("[data-clear]")) { filtersForm.reset(); return; }
    var row = e.target.closest("tr[data-href]");
    if (!row || e.target.closest("a, button")) return;
    if (String(window.getSelection())) return; // let people select and copy text
    location.hash = row.dataset.href;
  });

  document.getElementById("export-btn").addEventListener("click", exportCsv);

  document.getElementById("reset-btn").addEventListener("click", function () {
    confirmModal({
      title: "Reset demo data?",
      message: "This deletes every submission and note in this browser, including any you added, and restores the 15 demo submissions.",
      confirmLabel: "Reset demo data"
    }).then(function (yes) {
      if (!yes) return;
      PDC.storage.reset().then(function () {
        filtersForm.reset();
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
    var header = ["Submitted", "Status", "Assigned to", "First name", "Last name", "Organization", "Email",
      "Phone", "Affiliations", "Other affiliation", "Inquiry", "Requested Purdue contact", "Notes", "ID"];
    var lines = [header.map(csvCell).join(",")];
    lastFiltered.forEach(function (s) {
      var notes = s.notes.map(function (n) {
        return PDC.formatDate(n.createdAt) + " (" + n.author + "): " + n.body;
      }).join(" | ");
      lines.push([
        PDC.formatDate(s.createdAt), s.status, s.assignedTo, s.firstName, s.lastName, s.organization, s.email,
        s.phone, s.affiliations.map(function (a) { return PDC.affiliationLabel(a); }).join("; "),
        s.affiliationOther, s.inquiry, s.purdueContact, notes, s.id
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
    return PDC.storage.getById(id).then(function (s) {
      if (!s) {
        flash("That submission no longer exists.", "error");
        history.replaceState(null, "", location.pathname);
        return showList();
      }
      renderDetail(s);
      return "detail";
    });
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
                <datalist id="team-members">${TEAM_MEMBERS.map(function (m) { return html`<option value="${m}">`; })}</datalist>
              </div>
              <button class="btn btn--primary btn--block" type="submit">Save changes</button>
            </form>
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
  // Start
  // =================================================================

  setFilters(PDC.storage.session.get(FILTER_KEY));
  if (!PDC.storage.isPersistent()) {
    flash("Your browser is blocking storage (for example, in private browsing), so changes will be lost when you leave this page.", "info");
  }
  route();
})(window.PDC);
