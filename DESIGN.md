# AsheIntern · Shift

## Workspace refresh · 23 December 2026

The authenticated workspace uses an enterprise portal layout with a Midnight-to-indigo navigation rail, the approved AsheIntern wordmark and gold selected-state controls. A gradient profile panel establishes the signed-in user's name, role and local date. The workspace surface uses cool paper-grey backgrounds, white record cards, restrained shadows, and consistent Lucide navigation and record icons. Every section has its own title, brief task description and relevant controls. Attendance, activities, SOPs and account directories show summary cards calculated from the actual loaded records. Supervisors review an explicitly selected assigned student; students see their own clock and activity tools; staff have the SOP-only navigation.

At wide widths the navigation rail is sticky and the content uses fluid columns, including paired attendance history and clock controls for students and paired activity records and entry form. At narrow widths the same navigation becomes a scrollable horizontal row, while record cards and forms stack. The SOP editor, unsaved-draft handling and media previews remain available through the shared components. The public walkthrough embeds this same portal with fictional records and scrolls the visible navigation to its cursor target. The landing and account-entry screens retain their public brand presentation.

Visual references for the layout and component hierarchy include [shadcn/ui dashboard blocks](https://ui.shadcn.com/blocks/dashboard), [shadcn-admin](https://github.com/satnaing/shadcn-admin) and [Square UI](https://github.com/zerostaticthemes/square-ui). The portal's layout, records and brand styling are implemented in AsheIntern's existing React application.

Approved direction B, 11 December 2026. On the student’s Today screen, the first glance should answer two questions. When did I check in? What can I do next? The midnight clock panel pairs the server-recorded time with one gold action. Activities sit on a white reading surface alongside or below it. On supervisor screens the student and their records take priority.

The supplied AsheIntern wordmark has a transparent background in the public masthead and footer. The browser tab and installed app use the supplied gold cap and letter icon.

The public landing page leads with the SOP library and uses a midnight hero with gold serif emphasis and an editorial internship photograph. About explains the SOP workflow and the supporting internship tools. The walkthrough renders the same workspace and account controls with fictional records and a cursor. Visitors can choose Student for search, attendance, activities and Word export, Ashe supervisor for SOP creation and formatting, editing, attachment management, deletion and assigned-student review, University supervisor for student invitations and read-only university review, or Staff for supervisor invitations, staff registration and login, and the read-only SOP library. Each role has numbered steps, previous/next navigation, an action caption in the preview, a target highlight and a trailing cursor. At wide desktop sizes the walkthrough guide sits above a full-width workspace preview so the actual desktop sidebar and layout fit; smaller screens use the portal's responsive navigation. Visitors start or stop each demonstration and can use the sample controls directly. Motion follows reduced-motion preferences.

When updating a workspace section shown in the public walkthrough, keep the demo on the shared workspace component and shared section labels. Update its fictional data, instructions and cursor targets for any changed workflow, then run that demonstration at phone and desktop widths.

SOP attachments preview authenticated WebP images and MP4/WebM videos inside the expanded attachment section, with responsive media sizing and a download link. YouTube reference links offer a click-to-load embedded player; other references remain links. The sample walkthrough uses local fictional previews and an embedded-player placeholder without sending third-party requests.

See [the interactive student screen](docs/design/shift-responsive.html) and [the original direction comparison](docs/design/style-explorer.html). Both use fictional records. The interactive preview focuses on attendance and activity controls. Sample edits last until the page reloads.

### Today composition and feedback

Place the day title and date on one shared baseline above the two work areas. On phones, stack attendance before activities. From 768 px, pair a dark attendance panel with a slightly wider white activity journal, aligned at their upper and lower edges. Give this compact screen a 68rem maximum content width. Keep time and its small analogue clock together, anchored above the primary action. Use the clock face in place of the decorative tick rule on Today. Anchor the activity total below its expandable records.

On a fine pointer, give the hovered control a frosted surface with a diagonal white reflection, a fine inset rim and a soft contact shadow. Keep the primary action gold and use a cool translucent tint for rows, secondary buttons and inputs. Confine the 8 px backdrop blur to the hovered control. The tint and rim also work in browsers without backdrop blur. Move the checkout arrow 4 px over 150 ms. Turn each disclosure chevron when expanded. Apply the same highlight on touch press and keyboard focus, keeping the focus outline visible. With reduced motion enabled, preserve the static finish and remove transitions and press movement.

## Colour

| Token | Value | Use |
| --- | --- | --- |
| Midnight | `#100D39` | Masthead, attendance panel and high-emphasis text on light surfaces |
| Gold | `#FFDC24` | Primary action with Midnight text. Also the small status marker on Midnight. Reserve the largest area of gold for the next action. |
| Paper | `#FFFFFF` | Reading surface, inputs and primary text on Midnight |
| Slate | `#525C72` | Secondary text and input boundaries on Paper |
| Mist | `#C2CBE1` | Secondary text on Midnight and decorative timing marks |
| Rule | `#DCE0E8` | Separators between records on Paper |

Use `#A32938` for destructive actions and errors on Paper. Pair errors with a message and a field label. Use a two-pixel Midnight focus outline on light surfaces and Gold on dark surfaces, offset by three pixels. Indicate selection with text weight plus an underline or explicit state label. Preserve visible focus and current-page indicators in forced-colour mode.

## Type and spacing

Use Inter with Segoe UI, Arial and sans-serif fallbacks. Keep the app readable before any font download completes. Left-align labels and prose, right-align comparable durations, and use tabular numerals for time and hours.

| Role | Size / line height | Weight |
| --- | --- | --- |
| Attendance time | Fluid 64–88 px / 1 | 650, tracking −0.06 em. Keep AM/PM on the same baseline at 20 px. |
| Page title | 28–40 px / 1.15 | 700 |
| Section title and wordmark | 22–24 px / 1.2 | 700 |
| Body, input, primary action | 16 px / 1.5 | 400 body, 600–700 controls |
| Navigation, field label, metadata | 13–14 px / 1.4 | 500–600 |

Use rem units for text and permit browser text enlargement. Use 4, 8, 12, 16, 24, 32 and 48 px spacing steps. Cap long SOP and privacy text at 68ch. Keep the AsheIntern text wordmark replaceable within the masthead.

## Layout across devices

Breakpoints use available CSS viewport width. A narrow PC window gets the same usable layout as a phone. Keep reading and keyboard order consistent across orientations.

| Available width | Today layout | Other pages |
| --- | --- | --- |
| Below 640 px, including 360 px phones | Single column, 16 px outer gutters. Masthead → clock and full-width action → activities → navigation. | Stack form fields, attachment details and row actions. Show each attendance record as a labelled group. |
| 640–767 px, including landscape phones | One column with 24 px gutters. Short screens scroll vertically. | Keep labels and controls together. Let navigation wrap and long titles break across lines. |
| 768–1023 px, including tablets | Two columns, 5:7 ratio and 24 px gap. Attendance sits left, activity rows right. | Pair related fields when both fit. Use a single column for the SOP reader and authentication forms. |
| 1024 px and above, including PCs | Two columns, 32 px gap and at least 32 px gutters. Center the work area and cap its width at 1152 px. | Use aligned columns for record lists, a bounded reading column for SOPs and a 28rem form for login and invitations. |

Use fluid tracks with zero minimum width, wrapping input groups and intrinsic image sizes. In record lists, preserve dates, status, duration and available actions when converting a table into labelled rows. Keep navigation in normal flow with safe-area padding. Allow dialogs to scroll within the visible viewport when a phone keyboard opens. Long filenames, matric numbers and student names must wrap without pushing actions off-screen.

## Components and states

| Component | Presentation and behaviour |
| --- | --- |
| Masthead and navigation | Wordmark at the leading edge and role label at the trailing edge. Use labelled links, group destinations by role and mark the current one visually and with `aria-current`. All active roles can open the SOP reader. |
| Attendance panel | Show the Kuala Lumpur date, 9:00 AM–6:00 PM working hours, server time and system-calculated attendance status. Before clock-in show “Clock in”. After success show the recorded time, Present or Late status and “Clock out”. A clock-in after 9:00 AM is Late. After clock-out retain the status. For absence or leave with no clock event, display “No clock event today”. |
| Buttons and links | Use a 7 px radius and 48 px minimum height for the primary action. Secondary actions use Midnight text on Paper. Give interactive targets at least 44 × 44 px of space. Use visible hover, pressed and keyboard-focus states. During a save, show a short progress label and prevent duplicate submission. |
| Activity and attendance lists | Give the title space to wrap and keep the duration or time aligned at the trailing edge. Both histories group records by calendar month in collapsible trays, newest first with the latest month open. Each tray shows its month, year and record count, and each date has a weekday label. Label corrected records “Edited” on authorized supervisor views. Supervisors see read-only record details. |
| Forms and status selection | Place persistent labels above controls and validation beneath the affected field. Manual attendance offers Present, Absent and Leave; the server calculates Late from the entered clock-in time. Preserve form values on recoverable errors. Delete confirmation names the affected record, with a distinct destructive action. |
| SOPs and attachments | Search and the Create SOP action precede the list. Readers see title, steps and permitted attachments. Supervisors author procedures in a dedicated editor with numbered step cards, an in-place rich-text toolbar with active formatting states, optional text sections, media previews and a single Save SOP action. Each card offers direct file upload, YouTube/reference links, a drag handle, keyboard or arrow reordering and existing attachments. Keep the unsaved editor and staged files in the active workspace when navigating other sections. Show the retained draft status, Resume draft and an explicit discard action. Warn before leaving the page or logging out with unsaved changes. For uploads show filename, progress or retryable errors. Scale photos within their container. |
| Logbook and invitations | Place the date range beside or above the Word export action. Show the download when ready. Show “No expiry” for staff invitations and the expiry for university supervisor invitations, with “Copy link” and confirmation. Staff invitations remain email-specific and single-use. Use normal labelled fields for acceptance and password entry. |
| Account and supervisor lists | Lead with the student or account name. Show newest sign-ups first in the company directory. Label the deactivation action with its consequence. Keep supervisor student selection and the selected student's records clearly associated. |
| Public pages and installation | Carry the same masthead, type and action hierarchy onto the landing page. Explain the three roles, provide login and student sign-up, and use the approved privacy and install entry points. On iPhone use readable Add to Home Screen instructions. |
| Feedback and offline | Provide inline errors and a polite live region for save, upload and copy feedback. Empty activity lists offer “Add activity” to the student. Offline, show a public reconnection message. Keep private data out of the service worker cache. |

Keep motion local to the action that triggered it. Use 120–160 ms colour or opacity transitions and disable nonessential transitions under reduced-motion preferences. Restore focus after a dialog closes. Expose progress and errors as text for assistive technology.

## Verification

### Public entry pages and workspace transitions (23 December 2026)

The navy and gold palette extends to a split-screen authentication experience, combining the existing SOP photography with a spacious form panel, clear focus states, password visibility control and action-specific feedback. The same composition adapts for student registration, password recovery and invitation acceptance. The landing page retains its SOP-first content and introduces a framed hero image, layered gradients, feature cards and a larger live workspace preview. Opening and closing the workspace use branded progress and completion states with reduced-motion alternatives. A shared install control uses the browser's native installation prompt when available and presents device-specific instructions otherwise. The public walkthrough uses the same workspace components, ensures the pointer remains in the visible demonstration frame and retains its position indicator in reduced-motion mode.

Visual references: [shadcn authentication blocks](https://ui.shadcn.com/blocks), [Orbitly](https://github.com/mattantimatter/orbitly-template), [Flowbase](https://github.com/rajat318/Flowbase-landing). Installation behavior follows [MDN's beforeinstallprompt guidance](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event).

Open the responsive preview at 360 × 800, 640 × 360, 768 × 1024, 1024 × 768 and 1440 × 900. Check the column transition, visibility of the clock and action, row alignment and absence of horizontal scrolling. For implementation, repeat with 200% text enlargement, keyboard-only navigation, long record names, mobile keyboards, iOS Safari and Android Chrome. Test page permissions and API access when each role’s screens exist.
