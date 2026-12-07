/*
 * routing.js: decides who a new submission is assigned to.
 *
 * A routing rule looks like:
 *   { id, level, target, ownerName, ownerEmail }
 * where level is one of:
 *   "subAgency"  target = a federal sub-agency key, e.g. "fed:dod-darpa"
 *   "agency"     target = a department/agency key, e.g. "fed:dod", "leg:gao", "intl:un"
 *   "orgType"    target = an organization type, e.g. "legislative"
 *   "default"    no target: catches everything else
 *
 * The MOST SPECIFIC matching rule wins: sub-agency, then department/agency,
 * then organization type, then the default rule. If nothing matches (for
 * example the default rule was deleted) the submission is "Unrouted".
 *
 * FOR PURDUE IT: this logic should move to the server with the rules.
 */
(function (PDC) {
  "use strict";

  var LEVELS = [
    ["subAgency", "Sub-agency"],
    ["agency", "Department or agency"],
    ["orgType", "Organization type"],
    ["default", "Default (everything else)"]
  ];
  var UNROUTED = "Unrouted";

  function levelRank(level) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i][0] === level) return i;
    return LEVELS.length;
  }

  /** Find the winning rule for a submission's agency answers (or null). */
  function match(agency, rules) {
    var keys = PDC.agencies.routingKeys(agency || {});
    var wanted = { subAgency: keys.subAgency, agency: keys.agency, orgType: keys.orgType };
    var best = null;
    rules.forEach(function (r) {
      var hit = r.level === "default" || (wanted[r.level] && r.target === wanted[r.level]);
      if (hit && (!best || levelRank(r.level) < levelRank(best.level))) best = r;
    });
    return best;
  }

  /** Short description of what a rule applies to, e.g. "Sub-agency: DARPA (DOD)". */
  function describe(rule) {
    var target;
    if (rule.level === "default") return "Default (everything else)";
    if (rule.level === "orgType") target = PDC.orgTypeLabel(rule.target);
    else target = PDC.agencies.keyLabel(rule.target);
    return levelLabel(rule.level) + ": " + target;
  }

  function levelLabel(level) {
    for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i][0] === level) return LEVELS[i][1];
    return level;
  }

  /** Sort rules most-specific first, then alphabetically. */
  function sort(rules) {
    return rules.slice().sort(function (a, b) {
      return levelRank(a.level) - levelRank(b.level) || describe(a).localeCompare(describe(b));
    });
  }

  PDC.routing = {
    LEVELS: LEVELS,
    UNROUTED: UNROUTED,
    match: match,
    describe: describe,
    levelLabel: levelLabel,
    sort: sort
  };
})(window.PDC = window.PDC || {});
