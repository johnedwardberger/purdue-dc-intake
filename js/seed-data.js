/*
 * seed-data.js: 15 fictional demo submissions.
 *
 * Loaded automatically the first time the site is opened in a browser, and
 * again by "Reset demo data". All people and organizations are made up, and
 * every email address uses the reserved example.com domain. Dates are
 * relative to "now" so the demo always looks current.
 */
(function (PDC) {
  "use strict";

  // notes: [hoursAfterSubmission, author, body, kind]
  var SEEDS = [
    { daysAgo: 0.1, status: "New", assignedTo: "", affiliations: ["government"],
      firstName: "Renee", lastName: "Okafor", organization: "Federal Office of Energy Research (sample agency)",
      email: "renee.okafor@example.com", phone: "(202) 555-0148",
      inquiry: "Our office is organizing a spring workshop on grid-scale energy storage and would like to invite two or three Purdue researchers to present. Could you help us identify faculty working on battery degradation modeling and confirm the best way to extend formal invitations?",
      purdueContact: "Someone in Chemical Engineering" },
    { daysAgo: 0.6, status: "New", assignedTo: "", affiliations: ["alumni", "job_seeker"],
      firstName: "Marcus", lastName: "Delgado", organization: "",
      email: "mdelgado@example.com", phone: "+1 317 555 0192",
      inquiry: "I graduated in 2019 (BS, Aeronautical & Astronautical Engineering) and just relocated to Arlington. I'm looking for opportunities in space policy and would love to connect with Purdue alumni working on the Hill or at federal space agencies. Are there any upcoming networking events?",
      purdueContact: "" },
    { daysAgo: 1.3, status: "New", assignedTo: "", affiliations: ["sponsor"],
      firstName: "Hannah", lastName: "Lindqvist", organization: "Northwind Aerospace Systems",
      email: "h.lindqvist@example.com", phone: "703-555-0110 ext. 214",
      inquiry: "We are exploring a sponsored research agreement around hypersonic materials testing. Our legal team has questions about export control (ITAR) handling and would like to understand Purdue's process before we move forward. Who is the right contact for a preliminary call?",
      purdueContact: "Office of Research / Sponsored Programs" },
    { daysAgo: 2.4, status: "New", assignedTo: "", affiliations: ["prospective_student"],
      firstName: "Aaliyah", lastName: "Brooks", organization: "Riverside Magnet High School",
      email: "aaliyah.brooks@example.com", phone: "",
      inquiry: "I'm a junior interested in Purdue's cybersecurity programs. Does Purdue@DC host any information sessions or summer programs in the DC area that I could attend with my parents?",
      purdueContact: "" },
    { daysAgo: 3.2, status: "In review", assignedTo: "Priya Raman", affiliations: ["other_university"],
      firstName: "Tomasz", lastName: "Wiśniewski", organization: "Potomac University, School of Public Policy",
      email: "t.wisniewski@example.com", phone: "202-555-0177",
      inquiry: "I'm co-organizing a joint seminar series on AI governance and science policy and would like to propose a joint session at the Purdue@DC space this fall. Is the space available for external partner events, and what are the room capacities?",
      purdueContact: "Purdue@DC events team",
      notes: [[20, "Priya Raman", "Checked the calendar: Oct 14 and Oct 21 are open for the large room (cap. 60). Asked Tomasz for expected headcount.", "note"]] },
    { daysAgo: 4.8, status: "In review", assignedTo: "Alex Moreno", affiliations: ["government", "alumni"],
      firstName: "Daniel", lastName: "Achterberg", organization: "Congressional committee staff (sample)",
      email: "daniel.achterberg@example.com", phone: "(202) 555-0135",
      inquiry: "Committee staff are preparing for a hearing on semiconductor workforce development and would appreciate a briefing from Purdue experts on the microelectronics talent pipeline. Ideally within the next three weeks.",
      purdueContact: "Semiconductor degrees program leadership",
      notes: [[3, "Alex Moreno", "Time-sensitive. Reached out to the semiconductor program office for availability.", "note"],
              [30, "Alex Moreno", "Two faculty available the week of the 9th. Waiting on committee to confirm date.", "note"]] },
    { daysAgo: 6.1, status: "In review", assignedTo: "Dana Whitfield", affiliations: ["faculty_staff"],
      firstName: "Lucia", lastName: "Ferreira", organization: "Purdue University, College of Agriculture",
      email: "lferreira@example.com", phone: "765-555-0163",
      inquiry: "I'll be in DC for two days next month meeting with federal program officers. Could I reserve a small meeting room at Purdue@DC for a couple of hours each day, and is there a printer I can use?",
      purdueContact: "" },
    { daysAgo: 8.5, status: "Routed", assignedTo: "Marcus Bell", affiliations: ["sponsor"],
      firstName: "Kevin", lastName: "Nakamura", organization: "Atlas BioAnalytics",
      email: "knakamura@example.com", phone: "+1 (571) 555-0181",
      inquiry: "We'd like to discuss a multi-year collaboration on precision agriculture sensing, including potential funding for graduate fellowships. Please direct us to the appropriate partnerships contact.",
      purdueContact: "Corporate & Foundation Relations",
      notes: [[6, "Marcus Bell", "Strong fit for corporate partnerships. Shared summary with the CFR team.", "note"],
              [26, "Marcus Bell", "Status changed from In review to Routed.", "activity"]] },
    { daysAgo: 10.2, status: "Routed", assignedTo: "Priya Raman", affiliations: ["current_student"],
      firstName: "Sofia", lastName: "Castellanos", organization: "",
      email: "scastellanos@example.com", phone: "",
      inquiry: "I'm a sophomore in Political Science applying for a summer internship in DC. Does Purdue@DC offer housing assistance or a list of alumni who host interns? Any advice is appreciated!",
      purdueContact: "DC internship program",
      notes: [[48, "Priya Raman", "Forwarded to the DC internship coordinator with a copy to the student.", "note"]] },
    { daysAgo: 13.7, status: "Routed", assignedTo: "Erin Kowalski", affiliations: ["government"],
      firstName: "Gregory", lastName: "Mensah", organization: "Defense research agency (contractor support, sample)",
      email: "g.mensah@example.com", phone: "703 555 0129",
      inquiry: "A program manager is interested in Purdue's work on autonomous systems testing. We'd like to set up an exploratory meeting with relevant faculty, ideally in person at Purdue@DC.",
      purdueContact: "Autonomy and robotics faculty" },
    { daysAgo: 17.0, status: "Closed", assignedTo: "Dana Whitfield", affiliations: ["fanatic"],
      firstName: "Bill", lastName: "Hargrove", organization: "",
      email: "boilerupbill@example.com", phone: "",
      inquiry: "Is there a place in DC to watch Purdue basketball games with other fans? I'd love to find a watch party for March. Boiler Up!",
      purdueContact: "",
      notes: [[5, "Dana Whitfield", "Sent link to the DC alumni club watch party calendar. Closing.", "note"]] },
    { daysAgo: 21.4, status: "Closed", assignedTo: "Alex Moreno", affiliations: ["other"],
      affiliationOther: "Foreign embassy science attaché",
      firstName: "Ingrid", lastName: "Solberg", organization: "Embassy Science & Technology Office (sample)",
      email: "ingrid.solberg@example.com", phone: "+47 22 55 01 99",
      inquiry: "Our office is planning a research delegation visit to Washington and Indiana in the spring and would like to include Purdue. Could you advise on whom to contact for a campus visit?",
      purdueContact: "International Programs",
      notes: [[24, "Alex Moreno", "Connected with Purdue International Programs; they will coordinate the campus portion.", "note"],
              [72, "Alex Moreno", "Delegation visit confirmed. Closing on our side.", "note"]] },
    { daysAgo: 27.9, status: "Closed", assignedTo: "Marcus Bell", affiliations: ["job_seeker"],
      firstName: "Jordan", lastName: "Pryce", organization: "",
      email: "jordan.pryce@example.com", phone: "240-555-0156",
      inquiry: "Are there any open staff positions at the Purdue@DC office? I have five years of experience in government relations and event management.",
      purdueContact: "",
      notes: [[30, "Marcus Bell", "Pointed to Purdue careers site; no open DC roles at this time.", "note"]] },
    { daysAgo: 33.5, status: "In review", assignedTo: "Erin Kowalski", affiliations: ["alumni", "sponsor"],
      firstName: "Meera", lastName: "Shah", organization: "Cascade Policy Partners",
      email: "meera.shah@example.com", phone: "(202) 555-0104",
      inquiry: "As an alum and now a partner at a policy consultancy, I'd like to explore sponsoring a student case competition on technology policy. What would the process and timeline look like?",
      purdueContact: "School of Communication, or a policy research institute" },
    { daysAgo: 41.0, status: "New", assignedTo: "", affiliations: ["other_university", "government"],
      firstName: "Samuel", lastName: "Oyelaran", organization: "Federal science foundation (rotator, on leave from Lakeside University)",
      email: "s.oyelaran@example.com", phone: "",
      inquiry: "I'm interested in learning more about Purdue's broadening participation initiatives in engineering for a cross-institution report. Is there a contact who could share program data?",
      purdueContact: "" }
  ];

  /** Build fresh seed records. `newId(prefix)` comes from storage.js. */
  function build(newId) {
    var now = Date.now();
    var HOUR = 3600 * 1000;
    return SEEDS.map(function (s) {
      var created = now - s.daysAgo * 24 * HOUR;
      var notes = (s.notes || []).map(function (n) {
        return { id: newId("n_"), createdAt: new Date(created + n[0] * HOUR).toISOString(),
                 author: n[1], body: n[2], kind: n[3] };
      });
      var lastNote = notes.length ? notes[notes.length - 1].createdAt : new Date(created).toISOString();
      return {
        id: newId("s_"),
        createdAt: new Date(created).toISOString(),
        updatedAt: lastNote,
        firstName: s.firstName, lastName: s.lastName, organization: s.organization,
        email: s.email, phone: s.phone, affiliations: s.affiliations.slice(),
        affiliationOther: s.affiliationOther || "", inquiry: s.inquiry,
        purdueContact: s.purdueContact, status: s.status, assignedTo: s.assignedTo,
        notes: notes
      };
    });
  }

  PDC.seedData = { build: build };
})(window.PDC = window.PDC || {});
