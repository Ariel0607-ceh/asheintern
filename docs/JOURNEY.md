# AsheIntern project journey

## 1. Phase 1 planning draft — 11 December 2026

**Request.** Plan the internship monitoring and SOP learning system from the proposal and build brief. The GitHub repository was empty at checkout.

**Change and rationale.** Recorded the proposed pages, schema and source layout below so the student and both supervisors can review the access rules before implementation. The proposal defines the core roles and records. The build brief adds account management, invitations, uploads, audit history and installation.

**Files touched.** `docs/JOURNEY.md`.

### Pages and actions

| Audience | Pages and access |
| --- | --- |
| Public | Landing page with the three roles, main features, replaceable text logo and login button. Login, student-only sign-up, academic invitation acceptance and draft privacy notice covering Malaysia’s PDPA. Install action with iPhone instructions and a public offline message. |
| Student | Student menu. Own attendance with check-in, check-out, history, edit and delete. Own daily activities with add, view, edit, delete and photos. Searchable SOP library and reader. Own date-range logbook with PDF download. Academic supervisor invitation with a copyable link. |
| Academic supervisor | Linked student list. Select a student to read attendance and daily activities, including permitted activity photos and edit indicators. |
| Internship supervisor | Student list and read-only attendance and activity detail. SOP library, reader and create/edit/delete forms with attachments. All-user directory ordered newest first, with deactivation. |

All three signed-in flows end with logout. The server checks the active account, role and record scope on every protected request, including attachment reads and PDF downloads.

### Proposed PostgreSQL schema

The five proposal tables use integer primary keys. References below are foreign keys unless a historical audit reference is specified.

| Table | Fields and constraints |
| --- | --- |
| users | user_id, name, email (unique after normalization), password (library-generated hash), role (student, sv_academic, sv_internship), created_at, deactivated_at. Preserve deactivated users and their historical references. |
| students | student_id, user_id (unique), academic_sv_id (nullable until acceptance), internship_sv_id, matric_no, programme, start_date, end_date. Validate supervisor roles and date order. |
| attendance | attendance_id, student_id, date, check_in, check_out, status (Present, Late, Absent, Leave), optional remarks. Unique student/day. Server supplies Asia/Kuala_Lumpur date and time for clock actions. Record subsequent manual corrections in the audit trail. |
| daily_activities | activity_id, student_id, date, title, description, hours_spent (decimal). Support multiple activities for one day. |
| sop | sop_id, created_by (internship supervisor), title, category, content, updated_at. The proposal’s optional file is represented by related attachment rows. |
| attachments | attachment_id, exactly one parent (sop_id or activity_id), uploader_id, storage kind, Blob pathname/private URL or external video URL, display name, media type, size and lifecycle state. Restrict activity media to photos. Deletion must support retried Blob cleanup after record removal. |
| academic_invites | invite_id, student_id, intended email, unique token digest, expires_at, accepted_at, revoked_at. Accept once within 72 hours. Update the student link and consume the invitation in one transaction. Existing supervisors authenticate before linking. |
| audit_log | audit_id, actor_id, student_id, record type, historical record ID, action, old value and event time. Preserve history after deletion. Exclude credentials and tokens. Use audit history for supervisor edit indicators. |
| Auth and throttling storage | Use the selected auth library’s required session/account tables and shared rate-limit counters across Vercel Function instances. Final fields depend on the library. |

Generate the PDF on demand from the student's attendance and daily activities over the inclusive date range. Keep file bytes in private Blob storage. Browser image processing caps the longest edge at 1920 px, strips location metadata and targets WebP below 500 KB from inputs up to 10 MB. SOP uploads also allow PDF up to 10 MB and MP4/WebM up to 50 MB or a video link. The API authorizes direct upload tokens by parent, role, type and size. The browser displays progress and errors.

### Proposed folders

| Path | Responsibility |
| --- | --- |
| src/pages/, src/components/ | React role screens, shared forms, upload progress and install controls. |
| public/ | Manifest, icons, crawler directives, offline fallback and service worker. Cache public assets only. |
| api/ | Vercel entry point for Express. |
| server/auth/, server/routes/, server/services/ | Authentication, authorization, validated requests, parameterized data access, file lifecycle, audit events and PDF generation. |
| db/migrations/, scripts/ | Versioned Neon schema and repeat-safe seed for the three initial accounts. |
| tests/ | Role, ownership, invitation, private-file and offline checks. |
| docs/ | Project proposal and append-only journey. Phase 2 records the selected design in DESIGN.md at the repository root. |

**How to test.** Trace each of the three proposal flowcharts through the page table. Compare each core table with proposal section 5.2. At implementation time, exercise both page navigation and direct API calls with two unrelated students, a linked and an unlinked academic supervisor, the internship supervisor, an anonymous visitor and a deactivated account. Include private files, logbooks and session revocation. Test 360 px through desktop and inspect offline storage after logout.

**Problems and fixes.** Open sign-up grants the student role SOP access under section 3.4. Confirm that exposure before finalizing the threat model. Also confirm how a first-time academic invite recipient proves identity and how attendance status is assigned. The empty repository has no build or role tests to run.

**Next step.** Resolve these decisions, finalize the Phase 1 threat model and commit the phase. Phase 2 requires the user's OK.

## 2. Phase 1 decisions and threat model — 11 December 2026

**Request.** Finish and commit planning with the owner's three decisions, then wait for approval before design.

**What changed and why.** The following decisions complete the page and schema plan above.

1. Every active registered user can search and read SOPs and open their attachments, including academic supervisors. Add the SOP library and reader to the academic supervisor menu. The internship supervisor alone manages SOPs. Open student registration makes published SOPs accessible to anyone who registers.
2. Possession of the WhatsApp link is sufficient for a new academic supervisor to set a password and accept. Existing academic supervisors sign in to the intended account before accepting. Acceptance consumes the single-use link and establishes the student relationship atomically. An existing account with an incompatible role cannot be converted by invitation.
3. Students manually choose Present, Late, Absent or Leave on their own attendance. No lateness threshold applies. Allow empty clock times for absence or leave. Actual check-in and check-out actions use the server's Kuala Lumpur clock. Later edits and deletions retain audit history.

**Files touched.** Added the original proposal at `docs/AsheIntern_Project_Details.docx`, completed this journey entry and added `asheintern-threat-model.md`. The threat model covers the planned application, private storage, offline behavior, invitations and deployment secrets.

**How to test.** Review all three role flows against §3.4 and the updated SOP rule above. Compare the source and copied proposal by SHA-256. Check the staged diff for whitespace errors. With application code in place, test each role’s allowed and denied actions, including direct API requests and private files.

**Problems and fixes.** The original academic menu omitted the SOP reader. The confirmed rule above supersedes it. The repository contains planning documents only, so build, automated test and runtime role checks are unavailable in this phase.

**Next step.** Await explicit approval for Phase 2, then present three design directions for selection.

## 3. Phase 2 design comparison — 11 December 2026

**Request.** Use oil-ui to show three directions side by side and pause for selection.

**Change and rationale.** Fieldnotes organizes the day like a journal, Shift puts the check-out action first, and Weekview places the day within the working week. All three use the same fictional student attendance and activity records so layout and typography can be compared directly.

**Files touched.** This entry and the files in `docs/design/` — three HTML mockups, their manifest, the offline HTML comparison and a side-by-side PNG.

**How to test.** Open `docs/design/style-explorer.html` locally and compare the three 360 px student screens. Each shows the same check-in, status, action and two activities.

**Problems and fixes.** Browser rendering reported no horizontal overflow, missing images or console errors. These static previews cover a single signed-in state.

**Next step.** Wait for the owner's choice before defining the selected design system.

## 4. Shift design approved — 11 December 2026

**Request.** Adopt direction B, define colours, type and components, verify the layout across device sizes and commit Phase 2.

**Change and rationale.** Defined the Midnight and Citron palette, Inter type scale, clock and action hierarchy, role-specific components, feedback and accessibility rules. The student screen stacks on phones and places attendance beside daily activities from 768 px. The desktop workspace caps at 1152 px so record titles and durations remain easy to associate.

**Files touched.** Added `DESIGN.md` and `docs/design/shift-responsive.html`. Appended this entry to `docs/JOURNEY.md`.

**How to test.** Open the responsive preview and resize through 360 × 800, 640 × 360, 768 × 1024, 1024 × 768 and 1440 × 900. All five browser renders passed checks for horizontal overflow, console errors and failed images.

**Problems and fixes.** The original selection mockup had a phone-width cap. A separate responsive preview preserves the comparison and demonstrates tablet and desktop layouts. Physical-device and cross-browser checks remain for implementation. Application builds, automated tests and role-access checks require the application phase.

**Next step.** Wait for the owner's OK before starting Phase 3.

## 5. Shift layout and interaction revision — 11 December 2026

**Request.** Keep the approved colours and give the layout and its controls more character and feedback.

**Change and rationale.** Gave Today a shared date header, paired the attendance time with an analogue dial, and turned the activity list into an expandable journal with a daily total. Added hover, press, focus and reduced-motion states. The preview supports sample checkout and adding activities in memory.

**Files touched.** `DESIGN.md`, `docs/design/shift-responsive.html` and this journey entry.

**How to test.** Reload the preview. Hover or press Check out, expand an activity and use Add activity to update the total. Use Tab and Enter on the same controls. Reload to reset the fictional records.

**Problems and fixes.** The earlier preview used static text for several apparent controls and had large unused areas beside short lines. The revised composition groups related actions and makes the sample controls operable.

**Next step.** Review the revised Phase 2 preview before beginning the landing page.

## 6. Glass hover finish — 11 December 2026

**Request.** Give the interactive controls a glass hover effect while keeping Shift’s colours.

**Change and rationale.** Added a translucent tint, directional reflection, inset edge and local blur to hovered controls. The primary action retains its citron fill. Activity rows and secondary controls use a cool tint. Touch press and keyboard focus receive a static highlight.

**Files touched.** `docs/design/shift-responsive.html`, `DESIGN.md` and this journey entry.

**How to test.** Hover Check out, an activity row and Add activity. Open the activity form and move across its inputs and actions. Tab through the controls to see focus outlines. On touch, press an action to see the highlight.

**Problems and fixes.** Blur alone is hard to see on the journal’s white surface. The reflection and rim make the finish visible there and when a browser lacks backdrop-filter support.

**Next step.** Await the owner’s Phase 3 approval.

## 7. Public landing page — 11 December 2026

**Request.** Build the responsive Phase 3 landing page in Shift, keep the glass hover effects, and set the AsheIntern wordmark in citron.

**Change and rationale.** Built the React, Vite and Tailwind entry point. The hero lets visitors explore a fictional student day across attendance, activities and logbook views. The role descriptions explain who records work, who can review it and who maintains the SOPs. Edited the copy to use the same everyday terms as the proposal. A shared text wordmark uses #DDF962 in the header and footer. Login and sign-up lead to public availability messages until the account implementation phase.

**Files touched.** Root build manifest, lockfile, Vite configuration, ignore rules, HTML entry and design guide. Added the page and styles in `src/`, install manifest, two icons, offline page, service worker and crawler rules in `public/`, and cache-behaviour tests in `tests/`. Updated this journey.

**How to test.** Run `npm ci`, `npm run build`, `npm test` and `npm run preview`. Open the printed local address. Try the three sample views, Roles, Log in, Create student account and Install app. The install control uses the native browser prompt where available and offers instructions otherwise. After the worker activates, disconnect and reload to see the offline page.

**Problems and fixes.** Adjusted desktop heading size after the first render split “check-in” across two lines. The production build and both worker tests passed. Browser checks covered 360, 390, 768, 1024 and 1440 px widths. The design skill’s template checker flagged differences including heading scale, container margins and section heights, and its separate layout checker could not locate Chrome. Independent browser renders verified overflow and the sample controls. Public previews contain fictional records. Authenticated role-denial checks require Phase 4. Physical-device installation remains unverified.

**Next step.** Await the owner’s OK before starting Phase 4.

## 8. Role-based internship workspace — 11 December 2026

**Request.** Implement the app screens and functions using the Shift design, test each role and commit Phase 4.

**What changed and why.** Connected student registration, password login, logout and the role-specific workspace to an Express API. The server uses PostgreSQL-backed Passport sessions, active-account checks and student ownership or supervisor assignment to authorize records. Students choose their own status, use server-timed clock actions, edit or delete records, log activities and download a date-range PDF. The API records old values on edits and deletes. A student can copy a single-use 72-hour invite. A new academic supervisor sets a password, while an existing supervisor signs in before accepting. All three roles can read SOPs. The company supervisor manages SOPs and can deactivate accounts from the newest-first directory.

**Files touched.** Added the workspace, attachment controls and styles under `src/`, API entry point under `api/`, permission and file handlers under `server/`, the migration under `db/migrations/`, and migration/seed tooling under `scripts/`. Updated the frontend entry, dependency files and Vite setup. Added Vercel routing, an environment example, the draft privacy notice and permission/integration tests under `tests/`.

**Uploads.** The browser resizes images to a maximum 1920 px, redraws them as WebP and uploads directly to private Blob storage. The API binds each grant to an authorized parent and enforces type and size limits. Finalization checks stored metadata and a file signature before the attachment becomes readable. Parent deletion queues file removal. SOPs also support HTTPS video links.

**How to test.** Run `npm ci`, `npm test` and `npm run build`. The role suite uses disposable accounts and isolated PostgreSQL. For local use, populate the entries from `.env.example` in `.env.local` with the intended test database, a random session secret, the exact app origin, private Blob credentials and seed details. Run `node --env-file=.env.local scripts/setup.js --seed` once and start `npm run dev`. Sign in separately as each role. Try a second student and an unrelated academic account when checking record visibility. Review the privacy notice before publication.

**Problems and fixes.** The API tests caught an ambiguous attendance date sort and shared Passport state between app instances. Fixed both and reran the suite. Browser tests signed in as each role at 360, 768 and 1440 px respectively, checked role-specific controls and verified the SOP screen fit each viewport. The production build and nine automated tests passed. Live Neon, provider-backed Blob transfers and hosted Vercel routing still require verification with configured services. The tests did not modify a live database.

**Next step.** Await the owner's OK before Phase 5 polish.

## 9. Shift screen polish — 11 December 2026

**Request.** Refine surfaces and controls, preserve the citron wordmark and glass hover finish, and test phone, tablet and desktop layouts with reduced motion.

**Changes and reasons.** Improved the contrast of the signed-in heading, grouped section navigation above a divider, bounded account forms, and gave editable fields clearer spacing. Added a consistent keyboard focus ring and subtle press feedback. Glass highlights respond to a fine pointer, while reduced motion keeps the highlight and disables transitions. Install instructions scroll inside their dialog on short screens.

**Files touched.** `src/workspace.css`, `src/style.css` and this journey entry.

**How to test.** Run `npm run build` and `npm test`. Sign in, open SOP library, and use Tab to focus the selected section. On desktop, hover the same control. Enable reduced motion and repeat. Verify that labels and controls fit at 360, 768 and 1440 px.

**Problems and fixes.** The PC check found a selected-state background that covered the glass reflection. Changed it to set only the background colour. The final build passed. All nine automated tests passed during the phase. Browser checks passed for a student at 360 px, an academic supervisor at 768 px and an internship supervisor at 1440 px. Checked the citron wordmark, focus outline, reduced-motion transition duration and horizontal overflow on each, plus the glass highlight on desktop. Phone and tablet checks used browser emulation.

**Next step.** Await approval before Phase 6 review.

## 10. Phase 6 review — 11 December 2026

**Request and scope.** Review the UI against the bundled Web Interface Guidelines, then review authentication, authorization, attendance integrity, invitation and private-file lifecycles against the threat model. Report issues before changing the application.

| Priority | Evidence | Finding and proposed action |
| --- | --- | --- |
| High operational priority, rotation unverified | Phase 1 threat model, TM-007 | A database-owner credential was shared during setup. Confirm rotation before connecting live records. Use a runtime credential with scoped privileges. |
| Medium | api/index.js:273, api/index.js:311 | Manual attendance creation accepts clock times and skips the audit event that drives the supervisor’s edited indicator. Distinguish manual entries from server clock events in history and PDF output. Preserve manual status selection. |
| Medium | api/index.js:181, api/index.js:454 | Pending academic invitations survive student deactivation. Acceptance can still establish a supervisor relationship with access to historical records. Revoke pending invites during deactivation and check the inviter is active during acceptance. |
| Medium | server/files.js:75 | Blob grants limit each file’s size but have no aggregate allowance per student. Open registration permits private storage consumption without a per-account cap. Apply a shared quota and expire abandoned upload reservations. |
| Medium | server/files.js:19, api/index.js:328 | File deletion runs after the database commit and retries only on subsequent deletes. A provider error can report failure after the record is gone and leave private bytes queued indefinitely. Retry cleanup independently and report the committed record state accurately. |
| Medium UX | src/Workspace.jsx:217 | An initial network or data-loading failure redirects a signed-in user to login. Reserve the redirect for session expiry and give other failures a retry action. |
| Low UX | src/Workspace.jsx:226, src/Workspace.jsx:361 | A pending list briefly says it has no records. A search with zero matches against a populated SOP list shows no explanation. Give loading, empty and zero-match states distinct text. |
| Low accessibility | src/Workspace.jsx:55, src/Workspace.jsx:87 | Account fields lack explicit autofill purposes. Server validation reports a general message away from the field. Add context-specific autocomplete and associate field errors with their controls. |

**Verification.** All nine existing tests passed on the isolated database. The findings above come from source review. Live service configuration, credential validity, dependency advisories, physical devices and independent penetration testing were outside this pass. The draft privacy notice still needs the owner's contact, retention and storage details before launch.

**Files touched and next step.** Only this journey entry. Await the owner's decision on fixes, then repeat the relevant role, lifecycle and interface checks.

## 11. Phase 6 fixes — 11 December 2026

**Request.** Fix the review findings, retain Shift, test each role, and explain the Neon owner action before deployment.

**Changes and rationale.** Attendance history and PDF output distinguish server clock entries, manual entries and earlier records of unknown origin. Deactivation revokes pending student invites, and acceptance checks that the inviting student is active. Upload reservations and files awaiting deletion count toward a 250 MiB per-account limit. An authenticated daily cleanup job expires reservations older than one hour and retries private Blob deletions independently of record deletion. This schedule bounds each run to 100 provider deletions. Queued bytes remain charged until cleanup succeeds.

**Interface.** The workspace redirects to login on session expiry and offers Retry for other startup failures. Lists distinguish loading, errors, empty lists and unmatched SOP searches. Account fields have autofill purposes and associated validation messages. Browser checks caught a missing startup retry control before commit.

**Files touched.** API, file lifecycle handler, workspace component, setup script, second SQL migration, runtime grants, Vercel cron configuration, environment example, integration tests and this entry.

**How to test.** Run `npm test` and `npm run build`. The isolated database suite covers attendance provenance, invite revocation, quota exhaustion, retained quota after provider failure and successful retry. Browser checks used a student at 360 px, an academic supervisor at 768 px and the internship supervisor at 1440 px. Each role recovered from a temporary workspace error and saw a specific message for an unmatched SOP search. The sign-up check verified the invalid password field was identified. The live provider and deployed schedule were not exercised.

**Owner action.** Rotate the previously shared database-owner password in Neon. Use a dedicated non-admin SQL login with membership in the group defined in `db/runtime-grants.sql` for the application. Apply migrations first with a privileged setup connection. Use `DATABASE_URL` for the runtime login, `MIGRATION_DATABASE_URL` only in the migration environment and `CRON_SECRET` for the scheduled cleanup request. Keep credentials in secret settings. No live credentials were changed.

**Next step.** Wait for explicit approval before Phase 7.

## 12. Phase 7 deployment preparation — 12 December 2026

**Request.** Set up Neon, application accounts, private Blob, GitHub and Vercel, deploy, and verify all three roles on the live site.

**Changes.** Pushed main to the specified GitHub repository. Created a Git-ignored local environment file from the example and generated independent session and maintenance secrets. The first deployment needs the owner’s rotated database connection, the three initial account configurations and access to the intended Vercel project.

**Setup order.** Reset the exposed owner role password in the Neon branch. Store the new owner connection locally as MIGRATION_DATABASE_URL. Enter the seed names, login emails and strong passwords for each role plus the student’s placement details. Run the setup script with Node’s --env-file=.env.local option and --seed. Apply db/runtime-grants.sql as the schema owner, then grant membership in asheintern_runtime to a dedicated non-admin SQL login. Use that login’s pooled connection for DATABASE_URL. Import the GitHub repository into Vercel as a Vite project, connect a private Blob store, and set the production app origin, runtime database URL, session secret, cron secret and Blob token. Deploy main after setting the production variables.

**Files touched.** This journey entry and the ignored local configuration. No credentials are included in Git.

**Verification and next step.** GitHub accepted the push. Production deployment, hosted private file transfer and student, academic supervisor and internship supervisor sign-in checks remain pending provider setup. Live verification should include student attendance and export, academic assignment scope, internship SOP management and denied actions for each role.

### Phase 7 Neon setup, 12 December 2026

Applied migrations and seeded the three roles. Verified each stored password hash and assigned role through the dedicated application database login. Production deployment, private Blob and live role tests are pending Vercel setup.

Production served the expected Shift build. Anonymous identity access returned 401. Student, academic supervisor and internship supervisor sign-in each returned 403 before credential verification. Normalized trailing slash and surrounding whitespace in APP_ORIGIN before exact origin comparison.

Vercel reported successful deployment of 6585900. The API now recognizes Vercel's production domain as an exact trusted origin. All nine local tests passed. Live API checks at https://asheintern.vercel.app verified sign-in, session identity, associated students, attendance, activities, SOP listing and logout for all three roles. The student downloaded a PDF logbook for the internship date range. Both supervisors received 403 on the student logbook. User management returned 200 for the internship supervisor and 403 for the other two roles. These checks used authenticated HTTP sessions. Browser interactions and private Blob transfers were outside this verification run.

### Phase 7 browser and private Blob verification, 15 December 2026

All three seeded roles signed in through the live form in Microsoft Edge and opened their workspace sections. The student opened the logbook and academic supervisor screens. Only the internship supervisor saw Accounts.

The initial private PDF upload failed while requesting an upload grant. A rolled-back Neon check confirmed the runtime login could reserve an attachment. Added scoped, five-minute presigned private uploads for Vercel OIDC while retaining read-write token support. All nine local tests and the production build passed. Vercel deployed commit 293a450.

The internship supervisor uploaded a disposable PDF through the SOP form. All three roles retrieved the original PDF bytes, and the student also downloaded the file by clicking its attachment link in Edge. A fresh signed-out browser session received 401 from the app attachment URL and 403 from the direct Blob URL. Deleted the disposable SOP through the UI, which queues the Blob for routine cleanup.

### Blue and gold branding and account recovery, 15 December 2026

Replaced the site wordmark, tab icon and installed app icons with the supplied artwork. Updated the Shift palette to Midnight blue and Gold. Added email-based password recovery to the shared login for students, academic supervisors and internship supervisors.

Reset links expire after 30 minutes and work once. A completed reset invalidates prior sessions and requires the account holder to log in with a password of at least 12 characters. The existing passwords were kept. Applied the additive migration to Neon and verified the application login could read the recovery schema. Tests exercised all three roles with a mocked email provider, including rejection of reused links and old sessions.

Production email delivery requires a verified Resend sending domain and the Production variables RESEND_API_KEY and PASSWORD_RESET_FROM in Vercel, followed by redeployment.

Removed the white background from both brand assets. The wordmark retains its white lettering, and the app icon retains its rounded navy tile. Versioned the asset URLs to refresh cached logos and favicons.

Added opaque navy home-screen icons and an Android maskable icon after a launcher placed the transparent icon inside a white tile. Verified the gold artwork fits Android's maskable safe zone. The browser favicon remains transparent.

### Live password reset verification, 17 December 2026

A newly registered dummy student requested a password reset from the production login in Edge. The email arrived from no-reply@mail.wpmlibrary.online. The reset link worked once, the replacement password signed in, and the previous password was rejected. Deactivated the dummy student after the test. The three main accounts were not used or changed.

### Editable Word logbook export

Replaced the student PDF download with an editable DOCX based on the supplied UiTM Practical Training Log Book. Retained the cover, bilingual guidance and contents, dated activity table and supervisor signature fields. The export fills the student and assigned supervisor details and groups recorded attendance and activities by day in the selected range. Signature fields, the organization address and the academic co-supervisor field are editable blanks. Sample identities, records and screenshots were removed from the server template.

Verified the download and access rules in the app tests. Opened and rendered both populated and empty exports in Microsoft Word using fictional data.

### Activity photos in the Word logbook

The editable logbook now embeds each ready private activity photo directly below its own activity. Photos are converted to Word-compatible JPEGs at export time. The export only requests attachments on the student's activities in the selected date range. The local checks cover multiple photos, two activities on the same day, pending uploads and photos outside the authorized export. A synthetic export opened in Microsoft Word with its images embedded.

**Live verification, 17 December 2026.** A disposable student uploaded two distinct photos to two activities on the same day through the production site. The downloaded Word logbook contained each photo directly beneath its matching editable activity. The dummy student was deactivated, the two test activities were removed, and their photos were queued for Blob cleanup. The three main accounts were untouched.

### Public landing page redesign

Rebuilt the landing page around a blue-and-gold hero with a generated internship photograph. Added About and a guided sample workspace covering attendance, activities, SOPs and Word logbook export. Retained the role descriptions and the public registration and login routes. The walkthrough runs only on visitor interaction and supports reduced-motion preferences. Verified the browser layout and walkthrough from 320 px through 1440 px.

### Landing alignment and spacing

Aligned the masthead, hero, sections and footer to shared page gutters and column lines. Reworked the first-screen hero spacing for desktop and compact phones, stacked the portrait-tablet layout, and moved the registration action into Roles to eliminate the separate short closing section. The About content and sample walkthrough remain accessible on the public landing page.

### SOP landing, workspace walkthrough and sign-in verification

The production landing page leads with the company SOP library and uses the hero photograph without a check-in overlay. The main sign-in action opens the SOP library after authentication. Attendance, activities, supervision and Word export remain available from the student workspace. The walkthrough shows the same workspace screens and labels with fictional records and a slower cursor with a trailing effect. Workspace changes that affect a demonstrated flow should also update the sample data and cursor targets.

The English and Bahasa Melayu privacy notice is available from the footer and uses Ashe Enterprise's published contact details. On 18 December 2026, the student, internship supervisor and academic supervisor each signed in successfully through the live browser form and reached their workspace. Sign-in failures now show clearer feedback. The credential reference stays local and is ignored by Git. This follow-up used only fictional demo data.

### SOP-only staff access and onboarding

Internship supervisors can create a single-use, 72-hour staff invitation for an email address and share the link directly. Staff accounts open the SOP library and can read procedures and their attachments. Access to student records, account administration and editing is restricted by the server. Password creation and recovery accept any nonempty password up to bcrypt's 72-byte limit, with no character requirements. The three existing accounts were left untouched.

The landing photo now shows a staff member walking an intern through a printed SOP checklist. The public roles and bilingual privacy notice cover invited staff access. The isolated database tests verified invitation permissions, replacement and reuse, read-only SOP access and short-password creation and reset using dummy accounts.

On 18 December 2026, a temporary supervisor issued an invitation through the live app and a dummy staff member accepted it, signed in with a one-character password and opened the SOP-only workspace. The dummy account could read the test procedure and download its private attachment. The server denied access to student records and administration, rejected edits and invitation reuse, and rejected attachment access after sign-out. Both test accounts were disabled and the test procedure was removed. The updated landing page loaded the correct hero image without horizontal overflow at 320, 390, 768 and 1440 pixels.

### Brand consistency and attendance terminology

The privacy notice uses the same masthead, logo and navigation as the public landing page, with English content. Added spacing between the white and gold hero headline lines. Updated the attendance controls, recorded-time messages, manual entry labels and walkthrough to use Clock in and Clock out.

At the account owner's explicit request, the three original account passwords were updated and verified in one database transaction. Their emails, names, roles and existing placement records were preserved. Outstanding sessions and recovery links were invalidated as part of the password changes. The ignored local credential reference was updated. UI and attendance tests use fictional records only.

The production build and all nine automated tests passed. Browser checks on the local build and Vercel production passed at 320, 390, 768 and 1440 pixels. The shared privacy masthead, English-only content, responsive hero gap, and sample Clock in and Clock out actions were verified without signing in to the main accounts.

### Staff onboarding walkthrough

The landing walkthrough now offers Internship and Staff onboarding choices. The staff guide renders the same internship supervisor workspace, staff invitation and login forms, and SOP-only staff workspace used by the live app. The cursor demonstrates creating and copying an invitation, accepting it and signing in, then searching a procedure and revealing its attachment. Visitors can use the sample controls directly. Sample invitations, credentials and procedure records stay in memory and the demonstration uses no application API calls or real invitation links.

On 18 December 2026, local and production browser checks passed at 320, 390, 768 and 1440 pixels, including normal cursor motion and reduced motion. All nine automated tests passed. A disposable supervisor invited a dummy staff account on the live site. The staff account accepted the invitation, signed in, read the test SOP and accessed its private attachment. Attempts to access student records, administration and editing endpoints, reuse the invitation, and download the attachment after sign-out were denied. The temporary accounts were disabled and their test procedure was removed. The three main accounts were untouched.

### Academic supervision walkthrough

Added an Academic supervision choice to the public walkthrough. The actual student workspace demonstrates creating and copying the academic supervisor invitation link. The shared academic invitation and login screens support both first-time supervisors and existing academic accounts. The supervisor preview uses the real read-only workspace to select a linked student, review attendance and activities, and view the attachment list. Student and supervisor samples share the same fictional records in memory. Corrected live academic invitation URLs to use the application's verified request origin, with automated coverage for the production origin.

On 18 December 2026, all nine automated tests and the production build passed. The academic walkthrough passed locally and in production at 320, 390, 768 and 1440 pixels, with both cursor motion and reduced motion checked. Live disposable accounts verified first-time academic registration, existing-supervisor invitation acceptance, attendance and activity review, student selection, and private activity photo access. Unlinked student records, editing, administration, logbook export, invitation replay and signed-out attachment access were denied. The dummy accounts were disabled, their test records and invitations removed, and their test attachment queued for storage cleanup. The three main accounts were untouched.

The existing staff onboarding and internship attendance demonstrations also passed their production regression checks at the same four viewport sizes.

### Internship supervisor walkthrough

Added a dedicated Internship supervisor choice to demonstrate creating, editing and deleting SOPs, uploading reference files, saving video links and reviewing assigned student attendance and activities. The demonstration uses shared workspace and attachment components, and all sample SOP and attachment metadata remains in memory. The real application and demo share an inline SOP deletion confirmation with Cancel and Delete SOP actions. The public sample uses a generated fictional checklist image and simulates storage operations without uploading any files to private Blob.

The production build and all nine automated tests passed. Local browser checks passed at 320, 390, 768 and 1440 pixels, with normal and reduced motion. The real app running locally was also tested through disposable supervisor and student accounts. SOP creation, editing, video links, cancellation and confirmed deletion, student selection, read-only attendance and activity review, and signed-out access denial passed. Test accounts were disabled and their records removed. The three main accounts were untouched.

Vercel reported a successful build on GitHub, but the previous production domain returned `DEPLOYMENT_NOT_FOUND`. The local private Blob credential was unavailable, so the live walkthrough and private attachment upload/download verification remain pending. The project owner is configuring the newly purchased `asheintern.com` domain with `www.asheintern.com` as the production address.

### Custom production domain and SOP-first browser title

On 18 December 2026, `www.asheintern.com` responded successfully over HTTPS and the HTTP address redirected to HTTPS. The deployed site served the internship supervisor walkthrough. Updated the browser title to “AsheIntern | SOP Library & Internships”.

The pending real production supervisor checks passed using disposable accounts on the new domain. The supervisor created and edited an SOP, uploaded a private file, saved a video link, confirmed and cancelled deletion, and selected assigned students to review attendance, activity records and private photos. A registered student could open the SOP attachment, while signed-out access and unauthorized editing were denied. The temporary supervisor and students were disabled and their test records removed, with private test files queued for cleanup. The three main accounts were untouched.

The new title and all six supervisor walkthrough steps passed live browser checks at 320, 390, 768 and 1440 pixels, including normal and reduced cursor motion. Public DNS published the intended root A and `www` CNAME records. The root domain returned a valid HTTPS 308 redirect to `www.asheintern.com` when checked directly against the assigned Vercel IP. The local resolver still cached the old IONOS IPv4 address during the check.

### SOP authoring, attachment budget and account list cleanup

The shared SOP editor now supports bold, italic, headings, numbered and bulleted lists with a formatted preview. SOP content is rendered as safe Markdown without raw HTML or embedded external images. Supervisors can save named HTTPS reference and video links. Stored images are compressed and capped at 2 MiB, PDFs at 5 MiB, and MP4/WebM videos at 10 MiB. The existing 250 MiB account allowance is supplemented with a 750 MiB project-wide reservation budget, including pending uploads and files queued for deletion. Neon retains metadata and the file bytes remain in private Vercel Blob.

Previously deactivated, verified dummy accounts are classified as QA fixtures and excluded from normal supervisor account and student lists. Genuine inactive accounts remain available through the Archived accounts filter. Newly invited QA accounts inherit the fixture classification. The three main accounts were not altered. The walkthrough label is now Academic / University supervisor and the shared SOP formatting and attachment-link controls are included in the supervisor demonstration. Password reset links use the validated origin of the recovery request, consistent with the other invitation flows.

Both archive migrations ran successfully. The production database showed 25 inactive QA fixtures, no other archived accounts, and exactly three active normal accounts. The isolated PostgreSQL suite passed all nine tests, including enforced MIME-specific upload limits, shared storage reservations, QA isolation and recovery origin. The updated supervisor walkthrough passed at 320, 390, 768 and 1440 pixels with normal and reduced motion.

On 18 December 2026, the live custom-domain recovery test used an isolated QA staff account and a disposable inbox. Resend delivered a password reset email containing `https://www.asheintern.com/reset-password#…`. The new password worked, the original password was rejected, and the used token could not be replayed. The dummy account was deactivated and the temporary inbox removed.

Production supervisor checks verified rendered bold, italic and bullet formatting, named HTTPS links, rejected oversized images, videos and PDFs, private file upload/download, SOP deletion and read-only student review. The shared walkthrough also passed all four screen sizes and normal/reduced motion on the live custom domain. All test accounts were deactivated. The database was checked again and contained exactly three active normal accounts, no active test accounts and 29 hidden inactive test fixtures, including the accounts created for these checks.

### Inline SOP media previews

The shared SOP attachment section now renders uploaded WebP images and MP4/WebM video players when expanded. Media is delivered through the authenticated application API, including byte-range responses for video playback and seeking. Existing attachment download links and all file, account and project storage limits remain in place. Recognized YouTube URLs offer an inline privacy-enhanced player loaded on request, with the original link still available. General HTTPS reference links and PDFs remain links. The staff and supervisor walkthroughs demonstrate the shared preview controls using fictional local image data and a sample YouTube player without contacting third-party services. The privacy notice describes the external connection when someone chooses to watch YouTube.

On 18 December 2026, the production build and all ten automated tests passed. Local browser checks verified the updated staff and supervisor walkthroughs at 320, 390, 768 and 1440 pixels with normal and reduced motion. On the live custom domain, disposable supervisor and staff accounts verified private image rendering, native WebM playback, full and partial video responses, invalid range rejection, and attachment downloads. Signed-out image and video requests were denied. The privacy-enhanced YouTube iframe loaded with the site's origin as its referrer, and a public Blender Foundation video played successfully inside the SOP. Some other videos were unavailable from YouTube itself, so the original video link remains accessible.

The temporary test SOPs were removed and all six disposable accounts were disabled. The production database contained 35 hidden inactive QA fixtures, zero active QA accounts and exactly three active normal accounts. The three main accounts were untouched throughout these tests.

### Media under individual SOP steps

Supervisors can save a procedure, upload images or videos or save a YouTube link in Attachments, then edit the procedure and insert the saved media below a selected step. The formatted editor preview and SOP reader use the shared media player, and numbered instructions retain their order. Media references point to existing attachments within the same SOP, so placement can be changed without storing another copy. Original attachment links and storage limits remain available. The supervisor and staff walkthroughs show the actual placement and reading controls using fictional content.

On 19 December 2026, the production build and ten automated tests passed. The supervisor walkthrough passed at 320, 390, 768 and 1440 pixels using reduced motion on the first three widths and the full cursor animation on desktop. The corrected build was verified on the production domain. With disposable supervisor and staff accounts, a private image, WebM video and YouTube reference were inserted under three separate numbered instructions and saved through the actual editor. The mobile staff workspace displayed the image and played the uploaded video under their respective steps. The embedded YouTube player loaded under the third step with the correct origin-only referrer, although playback from YouTube was not confirmed during this run. The full and ranged video responses, invalid range denial, attachment download and signed-out access denial also passed.

Both test procedures were removed and the four disposable accounts from the original and retried checks were disabled. The aggregate production account check showed 39 inactive QA fixtures, zero active test accounts and exactly three active normal accounts. The three main accounts were untouched.

### YouTube playback under an individual SOP step

On 19 December 2026, a disposable internship supervisor created a three-step SOP through the live editor and inserted public YouTube references beneath steps two and three. A disposable staff account opened the procedure and played the Blender Foundation's Big Buck Bunny video directly under step two on `www.asheintern.com`. The video time advanced in the embedded player on desktop (1440 × 900), in a phone-width touch-enabled browser (390 × 844), and in Pixel 7 mobile emulation with Android user agent, touch input and a device pixel ratio of 1. The default high-density Pixel 7 emulation rendered the cross-origin player controls at a reduced internal size, and playback could not be started in that preset. The one-to-one pixel-scale retest confirmed playback. These were browser emulation tests, with no physical handset available. The original YouTube link remained accessible, the embedded player fit the available viewport, and its request used the privacy-enhanced player with the correct origin-only referrer.

The four test procedures were removed and all eight disposable accounts from the checks were disabled. The aggregate production check confirmed zero remaining test SOPs for this run, 47 hidden inactive QA accounts, zero active QA accounts and exactly three active normal accounts. The three main accounts were untouched. No application code changes were required.

### Simplified SOP authoring

The supervisor's SOP library now opens a dedicated editor from Create SOP or Edit. Each numbered step has its own instruction field, text-formatting controls, direct image/video/PDF selection, YouTube/reference link entry and existing attachment picker. Steps can be reordered, and media can be removed from a step while remaining available as a reference attachment. The editor previews the entire SOP and saves instructions and selected media together. Existing Markdown procedures are supported without a content migration. Newly created procedures with staged uploads remain unpublished until all media has been saved; failed uploads preserve the editor input and allow retry. The original private Blob storage limits and access checks remain in place. The public walkthrough uses the same editor and controls.

On 22 December 2026, all twelve automated tests passed, including draft visibility, media references and legacy content/reordering. The responsive editor and Add step media walkthrough passed at 320, 390, 768 and 1440 pixels using reduced motion on mobile/tablet and normal animation on desktop. The live Create SOP and Edit SOP cursor demonstrations also passed. Migration 007 was applied successfully with the existing published procedure preserved. A disposable supervisor created a three-step procedure with a private image, WebM and YouTube link in one save, reopened it, reordered its steps and saved it again. A disposable staff account rendered the image, played the uploaded video and opened the YouTube iframe at its assigned step. Video range responses, downloads and signed-out denial passed. Actual YouTube playback was previously verified on 19 December.

The test procedure was removed and its two disposable accounts were disabled. The aggregate database check showed one published procedure, zero unpublished drafts, 49 hidden inactive QA accounts, zero active QA accounts and three active normal accounts. The three main accounts were untouched.

### Word-style SOP editing and drag-and-drop

The shared SOP builder now uses a rich-text writing surface with immediate bold, italic, bullet and numbered list formatting, active toolbar states, and undo/redo. Instructions continue to be stored as safe Markdown for the existing reader. Numbered steps and optional text sections retain their boundaries after editing and reordering, including nested lists and attached media. Each card has a drag handle supporting pointer, touch and keyboard input along with the existing move buttons. The editor loads on demand so public visitors and readers do not download the rich-text implementation until the supervisor authoring screen is opened. The landing walkthrough demonstrates the actual formatting and drag controls with fictional procedures. Existing private uploads, limits and access controls are reused.

On 22 December 2026, all thirteen automated tests passed, including the mixed text/step boundary and nested-list regression test. A disposable supervisor typed bold and italic text and built a two-item bullet list in the live editor, attached a private image and YouTube reference to separate steps, reordered them using a PC mouse drag, previewed and saved. In Android Pixel 7 emulation with touch input and a one-to-one pixel ratio, the same supervisor reopened the procedure, verified the persisted formatting, dragged the steps into a different order and saved again. A disposable staff member confirmed the formatted text and media were under their corresponding steps and a signed-out attachment request returned 401. The physical phone was not available for this test. The test SOP was deleted and both disposable accounts were disabled. The production aggregate showed 51 inactive QA accounts, no active QA accounts, no remaining rich-editor test SOPs or unpublished drafts, and three active normal accounts. The three main accounts were untouched.

The walkthrough's drag animation was corrected for the nested scrolling viewport, with the sortable keyboard interaction available as a fallback. The corrected production bundle passed the tablet-width reduced-motion and desktop full-motion cursor walkthrough tests. Responsive browser checks also verified formatted typing, keyboard sorting, persistence of attached media and the updated demonstrations at 320, 390, 768 and 1440 pixels. The installed editor/sortable packages introduced no additional npm-audit findings; the audit still reported the existing Vercel Blob dependency chain advisory.

### Retain unsaved SOP drafts across workspace sections

The supervisor's authoring screen remains mounted while navigating to Attendance, Daily activities, Accounts or Invite staff. Returning to the SOP library resumes the same working draft, including rich-text editor state, title and category, step order, staged files, and unfinished link-entry fields. Back to SOP library retains the working draft and offers Resume draft and an explicit Discard draft action. Switching to a different procedure or logging out with unsaved changes requires confirmation, and the browser's before-unload warning is active while a draft contains changes. Draft content is kept in the open authenticated workspace's memory without creating a published procedure or copying confidential content into persistent browser storage. Save SOP remains the explicit publication action; refreshing or closing the page after accepting the warning discards unsaved work. The walkthrough demonstrates a round trip to Accounts while creating an SOP.

On 22 December 2026, the production build and thirteen automated tests passed. The local browser tests verified the retained-draft scenario, rich formatting, staged image and unfinished link, Resume/Discard actions, successful publication and updated cursor demonstration at 320, 390, 768 and 1440 pixels. A disposable live supervisor verified repeated Accounts/Attendance round trips on desktop, preserved the same in-memory image preview and link fields, cancelled logout and resumed from the library. The before-unload guard prevented the dispatched event while dirty and cleared after saving. Android touch emulation verified the retained draft and both cancelling and confirming discard. The live staff reader displayed the saved formatting, image and YouTube reference. Both dummy accounts were disabled and their test procedure removed. Production aggregates showed 53 inactive QA accounts, zero active QA accounts, zero remaining draft-test procedures, zero unpublished drafts and exactly three active normal accounts. The three main accounts were untouched.

### Enterprise workspace visual refresh

On 23 December 2026, the student, academic supervisor, internship supervisor and SOP-only staff workspace received a shared enterprise portal design inspired by open-source dashboard layouts. The responsive navigation rail, gradient account panel, section icons and real-record summary cards create a clear visual hierarchy. Attendance and activity entries now have labelled values, status indicators, record icons and separate action areas; SOPs and account records use distinct reading cards and role/status labels. Search, editing, draft retention, media previews, role access, the Word export and invitations continue through the existing functional components. The public walkthrough uses the redesigned workspace and scrolls the responsive navigation when the cursor moves to a section.

The production build and thirteen automated tests passed. The local and final deployed visual checks exercised all workspace sections at 1440 × 900 and 390 × 844 with fictional data, verified absence of horizontal page overflow, and confirmed the public supervisor cursor demonstration created, formatted, retained and reordered a sample SOP with normal and reduced motion. Final spacing was inspected on the deployed portal, including the paired student clock/form and history panels, compact supervisor attendance rows and mobile clock priority. Four disposable live role accounts also passed desktop and phone-width browser checks. The student logged a daily activity and downloaded an editable Word logbook, the internship supervisor reviewed the assigned student's records and published a retained SOP draft, the academic supervisor reviewed the linked records, and staff accessed the SOP library. All temporary records were removed and all four temporary accounts were disabled. The production aggregate showed zero active QA accounts, 57 hidden inactive QA accounts, no remaining portal-test SOPs or unpublished drafts, and exactly three active normal accounts. The three main accounts were untouched.

### Public experience and workspace transitions

On 23 December 2026, redesigned the login, student registration, recovery and invitation pages with shared responsive authentication components, SOP imagery, navy gradient panels, gold actions, password visibility controls and subtle form motion. The SOP-first landing page retains its approved wording and now has a floating navigation bar, framed hero photograph, feature and role cards and a larger walkthrough. Opening the workspace and logging out show branded animated progress, with completion feedback and reduced-motion support. A single install control now serves the landing and workspace; the install eligibility listener is loaded before React, retaining the native browser event during authenticated loading and providing the same instruction fallback on both pages. The walkthrough pointer is kept inside its visible frame, remains visible under reduced motion and continues to demonstrate the actual shared workspace components.

The production build and all thirteen automated tests passed. Local Chromium checks at 320, 390, 768 and 1440 pixels covered login, registration, password visibility, mocked signup submission, recovery, landing layout and absence of horizontal overflow. A simulated early browser installation event exercised the prompt call and instruction fallback on both surfaces; physical-device installation remains dependent on browser eligibility. The opening and logout transitions appeared during delayed mock requests. The actual shared supervisor walkthrough completed with a visible pointer at mobile width with reduced motion and desktop width with full motion. The three main accounts were untouched.

The redesign was deployed to www.asheintern.com from commit `aa8d460`. The same four-width browser suite passed on the deployed site, including both simulated installation paths and the visible cursor walkthrough at phone and desktop widths. In a separate live browser test, one disposable staff account successfully logged in and saw the opening transition, logged out and saw the sign-out transition, and received HTTP 401 from `/api/me` after sign-out at both 390 and 1440 pixels. That account was deactivated. Production counts confirmed zero active QA accounts, 58 hidden inactive QA accounts and exactly three active normal accounts. The three main accounts were untouched.

### Monthly attendance and walkthrough polish

The shared attendance history groups records by calendar month and year, newest first, with collapsible month trays, record counts and weekday labels alongside ISO dates. The same component serves students, Ashe supervisors and University supervisors; existing edit and read-only permissions continue to apply. Renamed the two supervisor roles throughout the public and workspace interfaces while preserving existing account roles and data. Opening and closing transitions now move the gold dot along a stationary rounded track around the app icon. The four-role walkthrough uses the actual portal, account and SOP editor components, with 17 numbered steps, previous/next and playback controls beneath the preview, action captions, highlighted targets, a four-point following cursor trail and reduced-motion support. The sample attendance data spans multiple months and demonstrates expanding an older month. All sample actions stay in memory.

On 23 December 2026, all thirteen automated tests passed. The local browser tests exercised 65 fictional attendance rows spanning three months for the student and both supervisors at 390 and 1440 pixels, including weekday correctness and expansion/collapse. All 17 walkthrough steps completed at both screen widths with reduced motion, with no application API requests or page errors. The three main accounts were untouched.

The production deployment of `f7f0aea` passed the monthly attendance checks with three disposable accounts, 65 temporary attendance rows and browser widths of 390 and 1440 pixels. The student retained edit controls, and both supervisors could review records read-only. All temporary attendance and student records were removed, the three disposable accounts were disabled, and the production aggregate showed zero active QA accounts, 61 hidden inactive QA accounts and exactly three active normal accounts. All 17 public walkthroughs also completed at both widths using their in-memory sample data. Local and live full-motion browser checks confirmed that four staggered trail points follow the cursor and that the gold dot moves along the stationary rounded track; previous, next and preview play/stop controls passed live. The three main accounts were untouched.

The wide desktop walkthrough now positions the guide above a full-width preview so the workspace's actual desktop sidebar and layout can render, while phone and smaller tablet widths retain the responsive navigation. The production build and live browser retest of commit `7e98536` passed all 17 steps at 1440 pixels, confirming the shared workspace rendered its 238-pixel desktop sidebar in every role. Full-motion cursor trail, preview navigation and the stationary-track logo animation also passed again. The final step provides a completion caption directing visitors to replay or select another role.

### Permanent staff invitations, attendance policy and slower motion

Staff invitation links now have no time-based expiry. Newly issued tokens store an infinite expiry and previously issued unaccepted tokens can still be accepted after their former expiry, provided the issuing Ashe supervisor remains active and the token has not been replaced. The existing email-specific single-use acceptance remains; registered staff can log in to access SOPs whenever their account is active. University supervisor invitations retain their 72-hour expiry.

The work schedule is 9:00 AM–6:00 PM in Asia/Kuala_Lumpur. Server clock-in calculates Present at or before 9:00 AM and Late after that threshold. Manual attendance records calculate the same status from the entered clock-in time while keeping Absent and Leave available. Late is no longer a selectable student option; existing attendance records are retained until edited. Activity history now uses the same monthly trays and weekday indicators as attendance.

Replaced the loading dot with an SVG motion path around a stationary rounded rectangle. Normal-motion opening and closing screens remain visible for at least 1.8 seconds, giving the 1.6-second orbit time to complete. Reduced-motion users retain the static indicator. Walkthrough cursor travel takes 1.9 seconds with a 900 ms action pause and a longer-following trail; reduced-motion steps retain a readable pause. The shared demo now demonstrates automatic Late classification, past-month activity review and invitations without expiry. All thirteen automated tests passed, including expired legacy staff-token acceptance, server-derived clock status, the manual 9:00/9:00:01 boundary and Leave.
