# Purdue@DC Intake: proof of concept

A clickable demo of an intake system for Purdue@DC, built for stakeholders to try:

- **Public form** (`index.html`): a four-step form. It asks about affiliation, then the government agency (if any) the inquiry relates to, then contact details and the inquiry, then shows a confirmation.
- **Admin page** (`admin.html`): staff can review, filter, assign, annotate, export, and delete submissions, and manage **routing rules** that assign new submissions automatically.

It is a static website: plain HTML, CSS, and JavaScript. There is no server, build step, framework, or outside service.

> **Data lives only in each visitor's browser.** Submissions are saved in the browser's `localStorage`. Nothing is sent to Purdue or anywhere else. Each person, on each browser and device, sees their own private copy. A submission made on your phone will not appear in the admin page on your laptop.

## Live demo

After GitHub Pages is turned on (see below):

- Form: `https://johnedwardberger.github.io/purdue-dc-intake/`
- Admin: `https://johnedwardberger.github.io/purdue-dc-intake/admin.html`

## Demo admin login

| Username | Password  |
|----------|-----------|
| `admin`  | `demo123` |

**This login is for demo purposes only and is not secure.** The password is visible in `js/auth.js`, and the check happens in the browser. It only keeps casual visitors out of the admin view. The login lasts until the browser tab is closed, or until you click **Log out**.

## Resetting the demo data

The first time someone opens the site, the browser loads 15 fictional demo submissions and 9 example routing rules. The submissions cover every organization type (including sub-agencies, one "Other / not listed" agency, and one with no government affiliation), and their dates are relative to today, so they always look recent. To go back to that starting point, sign in to the admin page and click **Reset demo data**, then confirm. This restores both the submissions and the routing rules.

Clearing the browser's site data for the page has the same effect.

## Running it on your own computer

You need any simple web server. (Opening `index.html` by double-clicking it won't work, because the browser won't let the page load the agency list from a file.) Python's is already installed on most Macs and Linux machines:

```bash
cd purdue-dc-intake
python3 -m http.server 8000
```

Then open <http://localhost:8000/> for the form and <http://localhost:8000/admin.html> for the admin page. Press Ctrl+C in the terminal to stop.

## Editing the agency lists

Every list of agencies, offices, states, countries, and international organizations lives in one file: **`js/data/agencies.json`**. Nothing else needs to change when you edit it. You can edit it directly on GitHub:

1. Open the repository on GitHub and go to `js` → `data` → `agencies.json`.
2. Click the pencil icon (**Edit this file**).
3. Make your change (see the examples below). Keep the punctuation exactly as the other entries have it: each entry is wrapped in `{ }`, entries are separated by commas, and text is in "double quotes".
4. Change `"lastReviewed"` at the top to today's date (YYYY-MM-DD).
5. Click **Commit changes**. The live site updates within a few minutes.

If the form shows "the list of agencies could not be loaded" after an edit, there is a punctuation mistake (usually a missing or extra comma). Paste the file into a free JSON checker such as jsonlint.com to find it, or use GitHub's **History** button to undo the change.

The file has these sections:

| Section | What it holds | Fields |
|---|---|---|
| `federal` | Departments, independent agencies, and their sub-agencies | `id`, `name`, optional `abbreviation`, `parent`, `aliases`, `source` |
| `legislative` | Congress options (member offices, committees, GAO, CBO, ...) | `id`, `name`, optional `abbreviation`, `needsName`, `aliases` |
| `states` | 50 states, DC, and territories | `id` (postal code), `name` |
| `countries` | Countries for "Foreign government or embassy" | `id`, `name`, optional `aliases` |
| `internationalOrganizations` | UN, World Bank, IMF, and others | `id`, `name`, optional `abbreviation`, `aliases` |

What the fields mean:

- **`id`**: a short, unique code. Routing rules and saved submissions refer to it, so **don't change an existing `id`**. Lower-case letters, numbers, and hyphens only. For a sub-agency, start it with the parent's id (for example `doe-sc`).
- **`name`**: the official name shown to visitors.
- **`abbreviation`**: optional, for example `"NSF"`. Visitors can search by it.
- **`parent`**: for a sub-agency, the `id` of its department, for example `"dod"`. This puts it in the "Sub-agency or component" list for that department. Leave it out for departments and independent agencies.
- **`aliases`**: optional list of other names people might type, for example `["Pentagon", "Department of War"]`.
- **`needsName`** (Congress only): `true` makes the form ask for the member or committee name.
- **`source`**: where the official name was checked (for the record; not shown on the site).

Example: adding a sub-agency to the Department of Energy:

```json
{ "id": "doe-example", "name": "Office of Example Programs", "abbreviation": "OEP", "parent": "doe", "source": "usa.gov" },
```

To remove an agency, delete its whole `{ ... },` entry. Submissions that already named it keep the name they were saved with. If a routing rule pointed at it, the Routing rules page will show "(no longer in agencies.json)" next to it.

Search ignores capital letters, accents, and punctuation, and matches names, abbreviations, and aliases (so `DARPA`, `darpa`, and `advanced research` all find the Defense Advanced Research Projects Agency). Every searchable list automatically ends with an "Other / not listed" choice that asks the visitor to type the name.

The federal list was built from the USA.gov A–Z agency index and the Federal Register agency list (December 2026 snapshot). Agencies that appear in neither were left out, with one exception: ARPA-E, which was checked against its own website.

## How routing works

When someone submits the form, it is assigned automatically to a team member using the rules on the admin page's **Routing rules** tab. The **most specific** matching rule wins:

1. **Sub-agency** (for example, DARPA within the Department of Defense)
2. **Department or agency** (for example, the Department of Energy, GAO, or the World Bank)
3. **Organization type** (for example, any state government)
4. **Default** (everything else)

So with the demo rules, a DARPA inquiry goes to Team Member A, any other Department of Defense inquiry goes to Team Member B, and a tribal-government inquiry (which has no specific rule) goes to the default owner, Team Member H. If no rule matches at all (for example, the default rule was deleted), the submission is marked **Unrouted**.

Each assignment is recorded in the submission's activity log ("Auto-assigned via routing rule: ..."). Staff can still reassign any submission by hand. Adding, editing, or deleting a rule only affects **new** submissions; existing ones keep their assignment.

The demo rules use placeholder names ("Team Member A" to "Team Member H") and `example.com` email addresses. No emails are actually sent.

## Turning on GitHub Pages

In the repository on GitHub:

1. Click **Settings**, then **Pages** in the left sidebar.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Under **Branch**, choose **main** and **/ (root)**, then click **Save**.
4. Wait a minute or two, then refresh the Pages settings screen. The live URL appears at the top.

Each later push to `main` updates the site automatically.

## What's included

**Public form**
- A "Your agency" step: organization type first, then only the fields that apply to it (searchable lists for federal agencies and sub-agencies, Congress, and international organizations; dropdowns for states and countries; text boxes for local and tribal governments), an optional office or division, and the visitor's relationship to the agency. "No government affiliation" skips the rest of the page. Changing the organization type clears the other answers on that page.
- The searchable lists follow the WAI-ARIA combobox pattern: arrow keys, Enter, Escape, and Tab work as expected, screen readers hear how many results there are, and they work with touch on phones.
- A progress indicator and a Back button. The browser's Back and Forward buttons also move between steps.
- Answers are kept when going Back, and also survive a refresh (they are cleared when the tab closes or the form is submitted).
- Inline validation. The form won't move forward until required fields are valid:
  - at least one affiliation must be checked
  - "Other" reveals a description box, which is then required
  - first name, last name, email, and inquiry are required, and the email format is checked
  - phone is optional, loosely checked, and accepts international formats and extensions
  - the inquiry shows a live character counter and is limited to 2,000 characters
- A short privacy note above Submit, and a honeypot field that silently discards spam-bot submissions.

**Admin**
- A demo banner, plus summary counts (Total, New, In review, Routed, Closed). Click a count to filter by it.
- A submissions table, newest first. Click a row to open the full submission.
- Columns for organization type, agency ("Department → Sub-agency"), and relationship. The table scrolls sideways on smaller screens. Agencies typed in as "Other / not listed" get an **Unlisted agency** badge.
- A **Top agencies** panel; click an agency to filter by it.
- Filters by status, affiliation, organization type, agency (searchable, including "any unlisted agency"), and date range ("To" is inclusive), and search by name, email, organization, or agency.
- **Export CSV** downloads exactly the rows currently shown, including notes, every agency field as its own column, and the routing rule used. The file opens cleanly in Excel and is protected against spreadsheet formula injection.
- In each submission:
  - see every agency answer, including office/division and any "Other" text
  - see which routing rule assigned it
  - set the status (New → In review → Routed → Closed) and "Assigned to"
  - add timestamped internal notes; status and assignment changes are logged automatically
  - delete, with an in-page confirmation
- A **Routing rules** tab to add, edit, and delete rules (with validation and a confirmation before deleting).
- **Reset demo data**, also with an in-page confirmation.

**Accessibility (aimed at WCAG 2.1 AA)**
- Every field has a label, and the checkboxes are grouped in a `fieldset` with a `legend`.
- Errors are linked to their fields (`aria-describedby`, `aria-invalid`). An error summary with `role="alert"` is announced and receives focus.
- Everything works with the keyboard alone. The site has a skip link and a high-contrast focus outline.
- The black and gold colours meet AA contrast, and the layout is mobile-first.

**Safety basics**
- All user-entered text is escaped before display, through one helper (`PDC.html` in `js/common.js`).
- A Content-Security-Policy blocks inline and external scripts.
- Every storage call is wrapped in `try/catch`. If the browser blocks storage (some private-browsing modes), the app keeps working for that visit and says so.

## Files

```
index.html          Public form (4 steps)
admin.html          Admin page (login, list, detail, routing rules)
css/styles.css      All styles (black & gold, mobile-first)
js/common.js        Shared lists (affiliations, statuses), HTML escaping, date formatting
js/storage.js       ALL data storage: submissions (getAll, getById, add, update,
                    remove, reset) and routing rules (getRules, saveRule, removeRule)
js/seed-data.js     The 15 fictional demo submissions and 9 demo routing rules
js/data/agencies.json  ALL agency lists (edit this file; see above)
js/agency-data.js   Loads agencies.json; search and display helpers
js/combobox.js      Accessible searchable list (no libraries)
js/routing.js       Picks the routing rule for a submission
js/auth.js          Demo-only admin login (replace with SSO)
js/intake-form.js   Form behaviour: steps, validation, counter, draft, submit
js/admin.js         Admin behaviour: views, filters, CSV, notes, delete, reset
js/js-detect.js     Tiny helper that runs before the page draws
favicon.svg         Browser tab icon (text "@", no official logos)
.nojekyll           Tells GitHub Pages to serve the files as-is
```

## Notes for Purdue IT

This is a proof of concept. A production version would need:

1. **Real backend and database.**
   - Replace `js/storage.js` with calls to a server API backed by an IT-managed database.
   - The six functions (`getAll`, `getById`, `add`, `update`, `remove`, `reset`) already return Promises, so the rest of the front end can stay as is.
   - Validation must also run on the server. The browser checks are only for convenience.
2. **Purdue SSO instead of the demo login.**
   - Remove `js/auth.js` and protect the admin pages and API with Purdue single sign-on (e.g. SAML/CAS or Microsoft Entra ID).
   - Add role-based permissions, for example limiting who can delete or export.
3. **Email notifications and routing.**
   - Notify the team when a submission arrives, send the submitter an acknowledgement, and email the assignee when an inquiry is routed.
   - **Routing rules should move to the real backend.** Today they are stored in each browser and applied in the browser (`js/routing.js`), so each visitor has their own copy. In production, store the rules in the database, apply them on the server when a submission is saved, and limit who can edit them.
   - Owner names and emails should come from Purdue's directory rather than free text.
4. **An owner for the agency list.**
   - `js/data/agencies.json` needs a named owner (a person or office) and a regular review schedule, for example every six months and after any federal reorganization. Agencies are created, renamed, and closed often (USAID, for example, was left out because it no longer appears on USA.gov).
   - Update `"lastReviewed"` after each review. Check the "Unlisted agency" submissions in the admin page to see what visitors are typing in, and add the common ones.
5. **Data retention policy.**
   - Decide how long inquiries are kept, and archive or purge closed ones on a schedule.
   - Consider FERPA for student inquiries, and any export-control or compliance handling the intro text mentions.
   - Log exports and deletions. Consider soft-delete for auditability.
6. **Security and accessibility review.**
   - Run a formal security review: server-side input handling, CSRF protection, rate limiting, and a spam-protection service approved by IT.
   - Run a WCAG 2.1 AA audit with screen-reader testing.
   - Get branding sign-off from Purdue Marketing. The "Purdue@DC" text wordmark is a placeholder, not an official logo.

All names, organizations, and details in the demo data are fictional. Every email address uses the reserved `example.com` domain.
