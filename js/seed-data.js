/*
 * seed-data.js: demo routing rules and 15 fictional demo submissions.
 *
 * Loaded automatically the first time the site is opened in a browser, and
 * again by "Reset demo data". All people and their own organizations are
 * made up, and every email address uses the reserved example.com domain.
 * Dates are relative to "now" so the demo always looks current.
 *
 * The submissions cover every organization type, including sub-agencies, an
 * unlisted ("Other / not listed") agency, and one with no government
 * affiliation. Each is assigned by the routing rules below, just like a real
 * new submission.
 */
(function (PDC) {
  "use strict";

  function member(letter) {
    return { ownerName: "Team Member " + letter, ownerEmail: "team.member." + letter.toLowerCase() + "@example.com" };
  }

  // level, target, owner. See js/routing.js for what each level means.
  var RULES = [
    ["subAgency", "fed:dod-darpa", member("A")],
    ["agency", "fed:dod", member("B")],
    ["agency", "fed:doe", member("C")],
    ["agency", "fed:nsf", member("D")],
    ["orgType", "legislative", member("E")],
    ["orgType", "state", member("F")],
    ["orgType", "foreign", member("G")],
    ["orgType", "international", member("G")],
    ["default", "", member("H")]
  ];

  function buildRules(newId) {
    return RULES.map(function (r) {
      return { id: newId("r_"), level: r[0], target: r[1], ownerName: r[2].ownerName, ownerEmail: r[2].ownerEmail };
    });
  }

  // notes: [hoursAfterSubmission, body]; written by whoever the rules assign.
  var SEEDS = [
    { daysAgo: 0.1, status: "New", affiliations: ["government"],
      firstName: "Renee", lastName: "Okafor", organization: "Department of Energy, Office of Science",
      email: "renee.okafor@example.com", phone: "(202) 555-0148",
      agency: { orgType: "federal", agencyId: "doe", subAgencyId: "doe-sc", officeDivision: "Basic Energy Sciences", relationship: "employee" },
      inquiry: "Our office is organizing a spring workshop on grid-scale energy storage and would like to invite two or three Purdue researchers to present. Could you help us identify faculty working on battery degradation modeling and confirm the best way to extend formal invitations?",
      purdueContact: "Someone in Chemical Engineering" },
    { daysAgo: 0.6, status: "New", affiliations: ["alumni", "job_seeker"],
      firstName: "Marcus", lastName: "Delgado", organization: "",
      email: "mdelgado@example.com", phone: "+1 317 555 0192",
      agency: { orgType: "none" },
      inquiry: "I graduated in 2019 (BS, Aeronautical & Astronautical Engineering) and just relocated to Arlington. I'm looking for opportunities in space policy and would love to connect with Purdue alumni working on the Hill or at federal space agencies. Are there any upcoming networking events?",
      purdueContact: "" },
    { daysAgo: 1.3, status: "New", affiliations: ["sponsor"],
      firstName: "Hannah", lastName: "Lindqvist", organization: "Northwind Aerospace Systems",
      email: "h.lindqvist@example.com", phone: "703-555-0110 ext. 214",
      agency: { orgType: "federal", agencyId: "dod", subAgencyId: "dod-darpa", officeDivision: "Tactical Technology Office", relationship: "contractor" },
      inquiry: "We support a DARPA program on hypersonic materials testing and are exploring a sponsored research agreement with Purdue. Our legal team has questions about export control (ITAR) handling. Who is the right contact for a preliminary call?",
      purdueContact: "Office of Research / Sponsored Programs" },
    { daysAgo: 2.4, status: "New", affiliations: ["government"],
      firstName: "Aaliyah", lastName: "Brooks", organization: "",
      email: "aaliyah.brooks@example.com", phone: "",
      agency: { orgType: "state", stateCode: "VA", officeName: "Workforce development office (sample)", relationship: "employee" },
      inquiry: "Our office is building a cybersecurity upskilling program for state employees. Does Purdue offer online certificates or short courses we could partner on, and is there someone we could speak with about a pilot cohort?",
      purdueContact: "" },
    { daysAgo: 3.2, status: "In review", affiliations: ["other_university"],
      firstName: "Tomasz", lastName: "Wiśniewski", organization: "Potomac University, School of Public Policy",
      email: "t.wisniewski@example.com", phone: "202-555-0177",
      agency: { orgType: "international", agencyId: "idb", officeDivision: "Digital transformation team (sample)", relationship: "grantee" },
      inquiry: "I'm co-organizing a seminar series on AI governance with our partners at the Inter-American Development Bank and would like to propose a joint session at the Purdue@DC space this fall. Is the space available for partner events, and what are the room capacities?",
      purdueContact: "Purdue@DC events team",
      notes: [[20, "Checked the calendar: Oct 14 and Oct 21 are open for the large room (cap. 60). Asked Tomasz for expected headcount."]] },
    { daysAgo: 4.8, status: "In review", affiliations: ["government", "alumni"],
      firstName: "Daniel", lastName: "Achterberg", organization: "Senate committee staff",
      email: "daniel.achterberg@example.com", phone: "(202) 555-0135",
      agency: { orgType: "legislative", agencyId: "senate-committee", memberName: "Committee on Commerce, Science, and Transportation", relationship: "employee" },
      inquiry: "Committee staff are preparing for a hearing on semiconductor workforce development and would appreciate a briefing from Purdue experts on the microelectronics talent pipeline. Ideally within the next three weeks.",
      purdueContact: "Semiconductor degrees program leadership",
      notes: [[3, "Time-sensitive. Reached out to the semiconductor program office for availability."],
              [30, "Two faculty available the week of the 9th. Waiting on committee to confirm date."]] },
    { daysAgo: 6.1, status: "In review", affiliations: ["faculty_staff"],
      firstName: "Lucia", lastName: "Ferreira", organization: "Purdue University, College of Agriculture",
      email: "lferreira@example.com", phone: "765-555-0163",
      agency: { orgType: "federal", agencyId: "usda", subAgencyId: "usda-nifa", relationship: "grantee" },
      inquiry: "I'll be in DC for two days next month meeting with NIFA program officers about my grant. Could I reserve a small meeting room at Purdue@DC for a couple of hours each day, and is there a printer I can use?",
      purdueContact: "" },
    { daysAgo: 8.5, status: "Routed", affiliations: ["sponsor"],
      firstName: "Kevin", lastName: "Nakamura", organization: "Atlas BioAnalytics",
      email: "knakamura@example.com", phone: "+1 (571) 555-0181",
      agency: { orgType: "federal", agencyId: "usda", subAgencyId: "usda-ars", relationship: "grantee" },
      inquiry: "We have a cooperative agreement with USDA's Agricultural Research Service on precision agriculture sensing and would like to discuss a multi-year collaboration with Purdue, including graduate fellowships. Please direct us to the appropriate partnerships contact.",
      purdueContact: "Corporate & Foundation Relations",
      notes: [[6, "Strong fit for corporate partnerships. Shared summary with the CFR team."]] },
    { daysAgo: 10.2, status: "Routed", affiliations: ["current_student"],
      firstName: "Sofia", lastName: "Castellanos", organization: "",
      email: "scastellanos@example.com", phone: "",
      agency: { orgType: "legislative", agencyId: "house-member", memberName: "Office of Rep. Jane Example (sample)", relationship: "other", relationshipOther: "Incoming summer intern" },
      inquiry: "I'm a sophomore in Political Science starting a summer internship in a House office. Does Purdue@DC offer housing assistance or a list of alumni who host interns? Any advice is appreciated!",
      purdueContact: "DC internship program",
      notes: [[48, "Forwarded to the DC internship coordinator with a copy to the student."]] },
    { daysAgo: 13.7, status: "Routed", affiliations: ["government"],
      firstName: "Gregory", lastName: "Mensah", organization: "Contractor support (sample)",
      email: "g.mensah@example.com", phone: "703 555 0129",
      agency: { orgType: "federal", agencyId: "dod", subAgencyId: "dod-dtra", relationship: "contractor" },
      inquiry: "A program manager is interested in Purdue's work on sensors for detecting chemical threats. We'd like to set up an exploratory meeting with relevant faculty, ideally in person at Purdue@DC.",
      purdueContact: "Sensor and chemistry faculty" },
    { daysAgo: 17.0, status: "Closed", affiliations: ["fanatic"],
      firstName: "Bill", lastName: "Hargrove", organization: "",
      email: "boilerupbill@example.com", phone: "",
      agency: { orgType: "tribal", tribalNation: "Pokagon Band of Potawatomi Indians", officeDivision: "Education department (sample)", relationship: "employee" },
      inquiry: "Is there a place in DC to watch Purdue basketball games with other fans? I'd love to find a watch party for March. Boiler Up!",
      purdueContact: "",
      notes: [[5, "Sent link to the DC alumni club watch party calendar. Closing."]] },
    { daysAgo: 21.4, status: "Closed", affiliations: ["other"],
      affiliationOther: "Foreign embassy science attaché",
      firstName: "Ingrid", lastName: "Solberg", organization: "",
      email: "ingrid.solberg@example.com", phone: "+47 22 55 01 99",
      agency: { orgType: "foreign", countryId: "norway", foreignOffice: "Embassy, science and technology section", relationship: "employee" },
      inquiry: "Our office is planning a research delegation visit to Washington and Indiana in the spring and would like to include Purdue. Could you advise on whom to contact for a campus visit?",
      purdueContact: "International Programs",
      notes: [[24, "Connected with Purdue International Programs; they will coordinate the campus portion."],
              [72, "Delegation visit confirmed. Closing on our side."]] },
    { daysAgo: 27.9, status: "Closed", affiliations: ["government"],
      firstName: "Jordan", lastName: "Pryce", organization: "",
      email: "jordan.pryce@example.com", phone: "240-555-0156",
      agency: { orgType: "local", jurisdiction: "Arlington County", stateCode: "VA", officeName: "Environmental services department (sample)", relationship: "employee" },
      inquiry: "Our county is studying urban heat islands and would like to know whether Purdue researchers have sensor data or modeling tools we could pilot. Is there someone we could talk to?",
      purdueContact: "",
      notes: [[30, "Shared contacts in Civil Engineering and Earth, Atmospheric, and Planetary Sciences."]] },
    { daysAgo: 33.5, status: "In review", affiliations: ["alumni", "sponsor"],
      firstName: "Meera", lastName: "Shah", organization: "Cascade Policy Partners",
      email: "meera.shah@example.com", phone: "(202) 555-0104",
      agency: { orgType: "federal", agencyId: "dod", subAgencyId: "other", subAgencyOther: "Office of Naval Research", relationship: "contractor" },
      inquiry: "As an alum and now a consultant supporting a Navy research office, I'd like to explore sponsoring a student case competition on technology policy. What would the process and timeline look like?",
      purdueContact: "School of Communication, or a policy research institute" },
    { daysAgo: 41.0, status: "New", affiliations: ["other_university", "government"],
      firstName: "Samuel", lastName: "Oyelaran", organization: "On leave from Lakeside University",
      email: "s.oyelaran@example.com", phone: "",
      agency: { orgType: "federal", agencyId: "nsf", officeDivision: "Directorate for Engineering", relationship: "liaison" },
      inquiry: "I'm a rotating program director interested in Purdue's broadening participation initiatives in engineering for a cross-institution report. Is there a contact who could share program data?",
      purdueContact: "" }
  ];

  /** Build fresh seed submissions, assigned by `rules`. `newId(prefix)` comes from storage.js. */
  function build(newId, rules) {
    var now = Date.now();
    var HOUR = 3600 * 1000;
    return SEEDS.map(function (s) {
      var created = now - s.daysAgo * 24 * HOUR;
      var createdIso = new Date(created).toISOString();
      var record = {
        id: newId("s_"),
        createdAt: createdIso,
        updatedAt: createdIso,
        firstName: s.firstName, lastName: s.lastName, organization: s.organization,
        email: s.email, phone: s.phone, affiliations: s.affiliations.slice(),
        affiliationOther: s.affiliationOther || "", inquiry: s.inquiry,
        purdueContact: s.purdueContact,
        agency: PDC.agencies.withLabels(s.agency),
        status: s.status, assignedTo: "", routedBy: null, notes: []
      };
      PDC.storage.applyRouting(record, rules, createdIso, newId);
      (s.notes || []).forEach(function (n) {
        record.notes.push({ id: newId("n_"), createdAt: new Date(created + n[0] * HOUR).toISOString(),
                            author: record.assignedTo, body: n[1], kind: "note" });
      });
      if (record.notes.length) record.updatedAt = record.notes[record.notes.length - 1].createdAt;
      return record;
    });
  }

  PDC.seedData = { build: build, buildRules: buildRules };
})(window.PDC = window.PDC || {});
