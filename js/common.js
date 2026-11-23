/*
 * common.js: shared vocabulary and small helpers used by both pages.
 */
(function (PDC) {
  "use strict";

  // key -> [full label (form), short label (admin table)]
  PDC.AFFILIATIONS = [
    ["alumni", "Purdue alumni / former student", "Alumni"],
    ["current_student", "Current Purdue student", "Current student"],
    ["prospective_student", "Prospective Purdue student", "Prospective student"],
    ["faculty_staff", "Purdue faculty or staff member", "Purdue faculty/staff"],
    ["other_university", "Faculty or staff member of another university", "Other university"],
    ["government", "Government employee", "Government"],
    ["sponsor", "Current or prospective Purdue sponsor, vendor, or collaborator", "Sponsor/vendor/collab."],
    ["job_seeker", "Job seeker", "Job seeker"],
    ["fanatic", "Purdue fanatic", "Purdue fanatic"],
    ["other", "Other (please describe)", "Other"]
  ];

  PDC.STATUSES = ["New", "In review", "Routed", "Closed"];

  PDC.MAX_LEN = {
    firstName: 100, lastName: 100, organization: 200, email: 254, phone: 40,
    affiliationOther: 200, inquiry: 2000, purdueContact: 200, assignedTo: 100, note: 4000
  };

  PDC.affiliationLabel = function (key, short) {
    for (var i = 0; i < PDC.AFFILIATIONS.length; i++) {
      if (PDC.AFFILIATIONS[i][0] === key) return PDC.AFFILIATIONS[i][short ? 2 : 1];
    }
    return key;
  };

  PDC.statusSlug = function (s) { return String(s).toLowerCase().replace(/\s+/g, "-"); };

  // ------------------------------------------------------------ escaping
  //
  // `PDC.html` is a tagged template that HTML-escapes every interpolated
  // value, so user input can never become markup:
  //
  //     el.innerHTML = PDC.html`<td>${submission.firstName}</td>`;
  //
  // Nested PDC.html results (and arrays of them) are inserted as-is.

  function SafeHtml(str) { this.str = str; }
  SafeHtml.prototype.toString = function () { return this.str; };

  var ESC = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };
  PDC.escapeHtml = function (value) {
    return String(value === null || value === undefined ? "" : value).replace(/[&<>"'`]/g, function (c) { return ESC[c]; });
  };

  function render(value) {
    if (value instanceof SafeHtml) return value.str;
    if (Array.isArray(value)) return value.map(render).join("");
    return PDC.escapeHtml(value);
  }

  PDC.html = function (strings) {
    var out = strings[0];
    for (var i = 1; i < strings.length; i++) out += render(arguments[i]) + strings[i];
    return new SafeHtml(out);
  };

  // --------------------------------------------------------------- dates

  PDC.formatDate = function (iso, opts) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleString("en-US", opts || {
      month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit"
    });
  };
})(window.PDC = window.PDC || {});
