# Purdue@DC Intake: proof of concept

A clickable demo of an intake system for Purdue@DC, built for stakeholders to try:

- **Public form** (`index.html`): a three-step form. It asks about affiliation, then contact details and the inquiry, then shows a confirmation.
- **Admin page** (`admin.html`): staff can review, filter, assign, annotate, export, and delete submissions.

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

The first time someone opens the site, the browser loads 15 fictional demo submissions. Their dates are relative to today, so they always look recent. To go back to that starting point, sign in to the admin page and click **Reset demo data**, then confirm.

Clearing the browser's site data for the page has the same effect.

## Running it on your own computer

You need any simple web server. Python's is already installed on most Macs and Linux machines:

```bash
cd purdue-dc-intake
python3 -m http.server 8000
```

Then open <http://localhost:8000/> for the form and <http://localhost:8000/admin.html> for the admin page. Press Ctrl+C in the terminal to stop.

## Turning on GitHub Pages

In the repository on GitHub:

1. Click **Settings**, then **Pages** in the left sidebar.
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Under **Branch**, choose **main** and **/ (root)**, then click **Save**.
4. Wait a minute or two, then refresh the Pages settings screen. The live URL appears at the top.

Each later push to `main` updates the site automatically.

## What's included

**Public form**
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
- Filters by status, affiliation, and date range ("To" is inclusive), and search by name, email, or organization.
- **Export CSV** downloads exactly the rows currently shown, including notes. The file opens cleanly in Excel and is protected against spreadsheet formula injection.
- In each submission:
  - set the status (New → In review → Routed → Closed) and "Assigned to"
  - add timestamped internal notes; status and assignment changes are logged automatically
  - delete, with an in-page confirmation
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
index.html          Public form (3 steps)
admin.html          Admin page (login, list, detail)
css/styles.css      All styles (black & gold, mobile-first)
js/common.js        Shared lists (affiliations, statuses), HTML escaping, date formatting
js/storage.js       ALL data storage: getAll, getById, add, update, remove, reset
js/seed-data.js     The 15 fictional demo submissions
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
   - Optionally, route automatically based on affiliation.
4. **Data retention policy.**
   - Decide how long inquiries are kept, and archive or purge closed ones on a schedule.
   - Consider FERPA for student inquiries, and any export-control or compliance handling the intro text mentions.
   - Log exports and deletions. Consider soft-delete for auditability.
5. **Security and accessibility review.**
   - Run a formal security review: server-side input handling, CSRF protection, rate limiting, and a spam-protection service approved by IT.
   - Run a WCAG 2.1 AA audit with screen-reader testing.
   - Get branding sign-off from Purdue Marketing. The "Purdue@DC" text wordmark is a placeholder, not an official logo.

All names, organizations, and details in the demo data are fictional. Every email address uses the reserved `example.com` domain.
