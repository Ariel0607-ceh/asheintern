# AsheIntern Phase 1 threat model

## Executive summary

The highest priorities are keeping each student’s records and files within their permitted audience, protecting academic invitations, and keeping database and Blob credentials server-side. Open student registration makes every SOP available to anyone who signs up. The owner approved that audience. Attendance status is a student declaration. A supervisor can see corrections, while the server supplies original clock times.

## Scope and assumptions

This is a design review for a single company. The repository contains planning material. The controls below are implementation requirements awaiting verification. Evidence comes from `docs/AsheIntern_Project_Details.docx` §§3–6 and `docs/JOURNEY.md` entries 1–2. Entry 2 records the final decisions wherever the original proposal differs. Authentication-library storage details remain open until implementation.

## System model

### Primary components

React/Vite serves the interface. Express on Vercel Functions enforces permissions and generates PDFs. Neon stores structured records. A private Vercel Blob store holds files. GitHub supplies deployment source. Migrations and initial account seeding are operator tasks.

### Data flows and trust boundaries

- Browser → API over HTTPS. Credentials, session cookies, invitation tokens, record IDs and form fields cross this boundary. Validate requests, session activity, role and object scope. Protect cookie-authenticated writes against CSRF.
- Student → WhatsApp → recipient. The student copies a bearer link. Opening a preview must leave it usable. Consume it only on explicit acceptance.
- API → Neon over verified TLS. Use parameterized queries, scoped reads and transactions for invitation acceptance and audited edits.
- Browser → private Blob over HTTPS. Issue a short-lived upload token for one authorized destination and declared type/size. Verify the stored object before making the attachment available. Downloads pass through a fresh parent-record authorization check.
- Browser → external video host. Allow HTTPS video links and display their destination. Access at the external host depends on that host’s sharing settings.
- GitHub → Vercel. Build from reviewed source and keep production credentials in server-only deployment variables. Allowlist public assets for offline caching.

```mermaid
flowchart LR
  Student["Student"] --> Chat["WhatsApp invite"]
  Chat --> Browser["Recipient browser"]
  Browser --> API["Express on Vercel"]
  Browser --> Blob["Private Blob"]
  API --> Blob
  API --> DB["Neon"]
  Browser --> Video["External video host"]
  Git["GitHub source"] --> Deploy["Vercel build"]
  Deploy --> API
```

## Assets and security objectives

| Asset | Why it matters | Objective |
| --- | --- | --- |
| Student identity, attendance, photos and logbooks | Disclosure identifies a student and their work history. | Confidentiality |
| Status, original clock events, corrections and supervisor links | Supervisors rely on accurate attribution and a record of changes. | Integrity |
| Credentials, sessions, invitations and deployment secrets | Possession can grant access to multiple records. | Confidentiality and integrity |
| SOPs, storage and application capacity | Students rely on available, authentic procedures. | Integrity and availability |

## Attacker model

An anonymous visitor can sign up as a student. An active user controls their own requests and uploaded bytes. A forwarded invitation can reach an unintended recipient. A former user may retain a cookie or downloaded file. Operator access to GitHub, Vercel and Neon is privileged. Ordinary users receive no infrastructure credentials.

## Entry points and attack surfaces

| Surface | Boundary and relevant input | Evidence |
| --- | --- | --- |
| Sign-up, login, logout, invitation and acceptance | Public browser to auth service, including credentials, role claims and bearer links | Journey entries 1–2 |
| Student records, PDF generation, supervisor lists and account deactivation | Signed-in client to API with record IDs, date ranges and updates | Proposal §§3–5 and Journey entry 1 |
| Upload grant, completion, read and delete | Browser, API and Blob exchange file metadata, tokens and bytes | Journey entry 1 |
| SOP reader and editor, external links | Registered reader or owner submits queries, content or links | Proposal §3 and Journey entry 2 |
| Service worker, seed, migrations and deployment | Device cache and operator tooling can retain sensitive information | Journey entry 1 |

## Top abuse paths

The ranked scenarios below identify the precondition, affected asset and control to verify. Each describes a design risk before implementation.

## Threat model table

| ID | Source, prerequisite and impact | Planned mitigation and detection | Likelihood / impact / priority |
| --- | --- | --- | --- |
| TM-001 | A signed-in user receives another student’s records, photo or PDF when an endpoint omits its ownership check. | Scope every query to the actor and parent. Apply the same rule to files and exports. Test with unrelated accounts and count denied requests. | Medium given multiple read paths / high privacy impact / high |
| TM-002 | An unintended recipient accepts a forwarded first-time link and gains access to the inviting student. | Bind a random token digest to one invitation, student and intended email. Expire at 72 hours, supersede older pending links and consume atomically. Require existing supervisors to authenticate as the matching account. Log acceptance without the token. Forwarding before redemption remains a risk accepted by the owner. | Medium for a shareable link / high privacy impact / high |
| TM-003 | A registration role claim, stale session or incorrect account-management check grants continued or privileged access. | Force student role during sign-up, hash passwords with the auth library, use secure HttpOnly cookies and shared rate limits. Check active status on every private operation. Record deactivations and monitor login failures. | Medium across public and privileged entry points / high / high |
| TM-004 | A user uploads a disallowed file, reads private bytes outside the parent scope, or retains access after deletion. | Enforce grant limits, verify signatures and actual size before serving, recheck scope at download and retry failed Blob deletion. Log rejected completions and pending cleanup. | Medium for direct uploads / high / high |
| TM-005 | An edit or deletion removes the evidence behind an attendance or activity entry. | Commit the old value, actor, action and timestamp in the same transaction. Preserve history through deletion. Render an edited mark to authorized supervisors. Test rollback. A self-reported status remains a declaration even when entered correctly. | Medium because corrections are routine / medium / medium |
| TM-006 | A shared device displays private records after logout or offline. | Cache only explicitly public static assets, return private responses with no-store and clear signed-in client state. Inspect device storage after logout. User-downloaded PDFs remain on the device. | Medium on shared devices / high for exposed student data / high |
| TM-007 | A secret is copied into source, client bundles, operational logs or shared text, exposing persistent storage. | Rotate the database credential shared during setup before use. Use server-only variables, least-privilege runtime access and sanitized logs. Check staged files and build artifacts for secrets. | Elevated because an owner credential was shared during setup / high across the database / high |
| TM-008 | A registered reader obtains sensitive material that the owner placed in the SOP library. | Treat every SOP and attachment as available upon self-registration. Keep student-specific files on activity records. Check publication scope with the owner when preparing SOP content. | High readership by design / impact depends on publication content / medium |

## Criticality calibration

Critical would include confirmed unrestricted production database access or a compromised production deployment. High includes cross-student file disclosure and unauthorized supervisor access. Medium includes missing correction evidence or abandoned uploads consuming storage. Low includes a cosmetic role label error or a stale install hint when server controls remain effective.

## Focus paths for security review

| Proposed path | Review focus | Threats |
| --- | --- | --- |
| server/auth/ | Registration role, cookie lifecycle, deactivation and single-use invitations | TM-002, TM-003 |
| server/routes/ | Authorization for records, SOPs, attachments, account actions and PDFs | TM-001, TM-003, TM-004, TM-008 |
| server/services/, db/migrations/ | Atomic audit history, attachment lifecycle and uniqueness constraints | TM-002, TM-004, TM-005 |
| public/, src/ | Offline cache allowlist, logout and private state | TM-006 |
| scripts/, deployment environment | Seed inputs, secrets and logging | TM-007 |

## Verification

Trace each role through the proposal flowcharts, applying the updated SOP read rule. Test matching and unrelated student–supervisor pairs, expired/replayed invitations, deactivated sessions, attendance corrections and deleted attachments through both the UI and API. Verify cache contents offline. These runtime checks begin when the corresponding implementation exists.
