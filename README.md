# Prepration Tracker

Prepration Tracker is a study workspace for interview preparation. Open **My Trackers**, choose **Continue**, and return to the section you last studied. The built-in templates cover **Java Full Stack** and **Data Analytics & Data Science**. You can also build a tracker for any subject or import one from plain text.

## Start the website on your Mac

Install Node.js 22.12 or newer, which includes npm. Open Terminal and run these commands for your first launch. If you moved the project, replace the first path with the folder containing `package.json`.

```sh
cd "$HOME/Documents/ChatGPT/Prepration Tracker"
node --version
npm ci
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open **[My Trackers in your browser](http://127.0.0.1:5173/)**. With the default configuration, you should see two starter trackers and **Local workspace** in the sidebar. Click **Continue** on Java Full Stack, check one topic, then refresh. The checkbox and completed count should persist.

Keep the terminal running while you study. Press **Ctrl+C** to stop the server. For later sessions, open Terminal in the project folder and run the same `npm run dev` command. Use the same browser and address to reopen your local trackers.

| What you want to do | Setup | Where your progress lives |
| --- | --- | --- |
| Study on this computer | Run the commands above with both Supabase settings empty | This browser’s local storage. Clearing site data removes its trackers. |
| Sign in and study across devices | Connect Supabase below, then deploy the website | Your private account in PostgreSQL. Create your first account tracker from a template, TXT import, or a blank outline. |
| Send someone an editable template | Open the deployed account workspace and generate a share link | The recipient’s copy belongs to their account. They only need a browser, the link, and a sign-in. |

Local trackers and account trackers are separate. If you want your study history available on both your laptop and phone, configure accounts before starting that tracker.

## Technology stack

| Component | Role |
| --- | --- |
| React 19 and TypeScript 5 | Dashboard, study view, editable outline, and TXT import preview |
| Vite 7 | Local development server and production build |
| Tailwind CSS 4, custom CSS, and Lucide icons | Layout, responsive controls, and visual styling |
| Supabase Auth and the Supabase JavaScript client | Email/password sign-in, sessions, and database requests from the browser |
| PostgreSQL on Supabase | Ordered tracker content and progress, row-level ownership policies, and functions for sharing and copying |
| Node.js test runner, tsx, and Playwright | Importer unit tests and desktop/mobile browser checks |
| Vercel | Hosts the built frontend and serves direct template links |

For local study, Vite is the only server you start. For accounts, the browser connects directly to your Supabase project using its publishable key. Supabase enforces access in PostgreSQL. Each tracker has an owner and an ordered outline of phases, sections, and topics.

## Connect accounts and PostgreSQL

1. Create a Supabase project. Open **SQL Editor**, paste the entire contents of `supabase/migrations/202612090001_trackers.sql` into a new query, and run it once. This creates the private tracker table, owner policies, content version trigger, and sharing functions.
2. Under **Integrations → Data API** (or **Project Settings → Data API**), enable the Data API and include `public` among the exposed schemas. Keep `tracker_private` outside the exposed schemas.
3. Under **Authentication → Sign In / Providers**, enable **Email**, allow new users to sign up, and enable email confirmation. Under **Authentication → Email**, configure a custom SMTP service that can deliver confirmation emails to both people's addresses. Keep the sign-up confirmation template's link pointing to `{{ .ConfirmationURL }}`. [Supabase email delivery](https://supabase.com/docs/guides/auth/auth-smtp)
4. Under **Authentication → URL Configuration**, set **Site URL** to `http://127.0.0.1:5173` while developing. Add `http://127.0.0.1:5173/` and `http://127.0.0.1:5173/share/**` to **Redirect URLs**. The second entry permits returning to a particular template and pending copy after email confirmation. Use the same hostname in your browser as in these settings. [Supabase redirect configuration](https://supabase.com/docs/guides/auth/redirect-urls)
5. Run `cp .env.example .env.local`. From the project's **Connect** dialog, copy the Project URL into `VITE_SUPABASE_URL` and the publishable key into `VITE_SUPABASE_PUBLISHABLE_KEY`. Use only the public browser key. Keep the service-role and secret keys outside the frontend.
6. Restart the Vite command above. Choose **Create an account**, confirm your email, and sign in. Create your first private tracker on **My Trackers**. Local demo data and account data have separate storage.

### Optional private study room

After setting up accounts, run [the room migration](supabase/migrations/202612180001_room.sql) once in the Supabase SQL Editor. It expects pgcrypto in the extensions schema. Keep `prep_private` outside the Data API. The room starts locked to everyone. Copy both confirmed account UUIDs from **Authentication → Users**, replace both placeholders, and run this once in SQL Editor.

```sql
insert into prep_private.members (seat, account)
values (1, 'YOUR-ACCOUNT-UUID'), (2, 'PARTNER-ACCOUNT-UUID');
```

Deploy the updated app with the same Supabase project. In the signed-in workspace, tap the monitor, sun or moon beside the appearance selector three times within 2.5 seconds, then enter the shared four-digit code. Five failed attempts pause access for five minutes. Each account can have one open session. Closing the dialog, switching tabs, or reaching the one-hour session limit locks it. The small dot checks for unread messages every 20 seconds while the workspace is visible. There are no sounds or push alerts.

The room displays the newest 100 messages and checks for updates every three seconds. Messages remain in the database and are readable by the database administrator. Before replacing either member, remove the previous history and invalidate existing sessions to keep earlier conversations private.

For document sharing, run [the document migration](supabase/migrations/202612200001_documents.sql) once after the room migration. Use the paperclip to choose a document and add an optional caption. Tap the document in chat to download it, or open the folder in the header to find older files. Supported extensions are PDF, DOC, DOCX, XLS, XLSX, PPT, PPTX, ODT, ODS, ODP, RTF, TXT, MD and CSV. File types are checked by extension only. Open files only from someone you trust.

To enable photos, run [the image migration](supabase/migrations/202612200002_images.sql) after the document migration. Use the photo button to select a JPG, PNG, WebP or GIF. Photos load as you scroll, and tapping a photo opens the larger view. Downloads preserve the original file including embedded metadata. Photos share the document limits.

The room stores documents in the private PostgreSQL schema. Each document can be up to 5 MiB. The room accepts up to 100 MiB of file data or 1,000 files, whichever comes first. Files count toward database usage. The list contains only metadata. Downloading requires an active room session. Files remain until their associated message or uploader account is deleted.

After the image migration, apply [chat retention](supabase/migrations/202612200003_retention.sql), [the scheduled cleanup](supabase/migrations/202612200004_retention_cron.sql) and [the safeupdate fix](supabase/migrations/202612200005_scoped_retention.sql) once in that order. Cleanup runs on room requests and every minute via pg_cron, even when both people are offline.

Either member can use the timer in the room header. Keep until cleared is the default. After 24 hours deletes each message and its files based on its original send time, including existing messages already that old. Clear chat now removes the entire history for both people after confirmation and leaves the timer setting unchanged. Neither action removes downloaded copies.

Apply [audio sharing](supabase/migrations/202612200006_audio.sql) after the retention migrations. The music button accepts MP3, M4A, WAV, AAC, OGG, Opus and FLAC up to 5 MiB each. Audio uses the same storage quota and deletion rules as photos. Tap Play audio to load a clip or download the original file if the browser cannot play its codec.

For local testing without Supabase, Vite provides a temporary localhost room for two open windows. Anyone on this computer who knows the passcode can access the preview. It keeps the latest 100 messages in memory until the dev server restarts.

### Password reset emails

In Supabase **Authentication → URL Configuration → Redirect URLs**, add the exact reset URL for each site you use, such as `http://127.0.0.1:5173/reset-password` locally and `https://your-project.vercel.app/reset-password` in production. Keep the reset email template linked to `{{ .ConfirmationURL }}`. From the sign-in screen choose **Forgot password?**, enter your tracker account email, then open the newest reset link, enter your new password twice, and save.

## Use the tracker

Use the appearance selector in the top bar to choose **Light**, **Dark**, or **System**. System follows your device automatically. Your choice is saved in this browser.

1. On **My Trackers**, choose **Create tracker**. Pick **Use template** under a subject, enter a name, and create it. **Start from scratch** gives you an empty outline with an **Add topic** action.
2. Choose a section from the outline on desktop or the section picker on mobile. Check a topic when you finish it. For example, you can complete **String Constant Pool**, turn on **Revise again**, and add a note about what to practice next.
   In **Personal notes**, type your answer and choose **Add code** to attach a snippet. Select a language, paste the code, then choose **Done** to see syntax highlighting. You can add several examples. Code examples are private and excluded from shared templates.
3. Open **Revision** to revisit flagged topics. Search and filters narrow the list on screen. Progress always uses completed topics divided by all topics in the tracker.
4. Read the four figures below the tracker title to see overall progress, completed topics, completed modules, and completed priority topics. Each section is a module. A nonempty module is complete when all its topics are checked. Open **Modules** to browse all sections together and filter by **Priority** or **Pending**. Expand an individual module or use **Expand all** and **Collapse all**.
5. Use **Edit tracker** to add, rename, reorder, move, or remove content. Use the options button on a dashboard card to rename, duplicate, delete, or share the tracker. **Continue** reopens the last section.

### Import a TXT tracker

Choose **Create tracker → Import from file**, upload a .txt or macOS .textClipping file, or paste text, and inspect the preview. For a quick check, paste this example exactly as shown.

```text
Data Analytics & Data Science Revision Tracker
Phase 1 – Foundations
1. SQL Basics
1.1 SELECT and WHERE
★
[ ]

1.2 GROUP BY and HAVING
[x]
```

You should see one phase, one section, and two topics. The first topic has a priority star. Correct names, line types, or topic placement in the preview and resolve any ambiguous lines. Choose **Start fresh** to open at **0/2 (0%)**, or **Keep progress from file** to open at **1/2 (50%)**. Click **Create tracker** to save. TXT parsing runs in the browser and also accepts simple topic lists.

### Share the analytics tracker

1. Sign in on the deployed website. Create or open your **Data Analytics & Data Science** tracker and wait for edits to save.
2. From its dashboard card, select **Share as template → Get share link → Copy link**. Send that link to the recipient.
3. The recipient opens the link, previews the outline, and chooses **Use this tracker**. If prompted, they sign in or create an account. The app returns them to the copy flow and opens their editable tracker.
4. To stop future copies, open the same sharing dialog and choose **Revoke link**. The recipient can keep studying in a copy they already created.

The database assembles each public preview from tracker, phase, section, and topic titles plus topic numbers and priority stars. The order comes from PostgreSQL JSON arrays. Copies receive a new tracker ID and start with blank notes, completion cleared, and revision flags cleared. The application's save requests use content versions to detect conflicting edits from another device. **Revoke link** immediately disables new previews and copies. Existing copies belong to their respective owners.

## Deploy on Vercel

1. Push this repository to a Git provider connected to Vercel.
2. In Vercel, choose **Add New → Project**, import the repository, and select the repository root. Select the **Vite** framework preset and Node.js **22.x**. Set the install command to `npm ci`, the build command to `npm run build`, and the output directory to `dist`. The included `vercel.json` routes shared links to the single-page app. [Vite deployment guide](https://vercel.com/docs/frameworks/frontend/vite)
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the Vercel **Production** environment, then deploy. Include them in **Preview** only when those deployments should connect to a project. Vite embeds these values during the build, so redeploy after changing them.
4. Set the Supabase **Site URL** to the deployed HTTPS origin. For example, for `https://your-study-app.vercel.app`, add `https://your-study-app.vercel.app/` and `https://your-study-app.vercel.app/share/**` to the allowed redirect URLs. Repeat for your custom domain if you use one. Use the deployed domain when creating links for another person.

## Checks

```sh
npm test
npm run build
npm run preview -- --host 127.0.0.1 --port 4173
```

Open [the production preview](http://127.0.0.1:4173/) after the preview command starts. Press **Ctrl+C** when finished.

The unit tests exercise TXT imports, including detached priority and checkbox markers. The build type-checks the app before bundling it.

With Google Chrome installed, run `npm run test:e2e`. If Chrome is missing, install it with `npx playwright install chrome`. Run browser tests with the Supabase variables unset and port 5173 available for the local test server. Playwright creates isolated browser contexts for these checks. The browser tests cover appearance preferences, module progress and filtering, dashboard CRUD, independent duplicates, study notes and revision, moving and reordering topics, refresh and resume, mobile section selection, both TXT import modes, and retry after a failed save.

`supabase/tests/sharing.sql` is a repeatable database regression test. Run it in a test project's SQL Editor after the migration. It creates two temporary user IDs, switches between the PostgreSQL anonymous and authenticated roles, and rolls back. The migration and this suite passed in PGlite with simulated Supabase auth roles. No live Supabase project or account credentials were available for end-to-end account testing.

### Live two-account acceptance check

1. In one browser profile, sign in as A and create a tracker. Complete a topic, give it a priority star, mark it **Revise again**, and enter a private note. Wait for the saved state and refresh.
2. Generate a share link. In a separate signed-out browser profile, open it. Verify the title, ordered topic names, numbers and stars. Inspect the `preview_template` response in the network panel to confirm that personal notes, completion and revision fields are absent.
3. Click **Use this tracker** in the second profile. Sign up or sign in as B. If email confirmation is enabled, open the confirmation in B's browser profile. Confirm that exactly one copy opens, its completion is 0%, its notes are blank and its revision flags are cleared.
4. Rename a topic and add a note in B's copy. Refresh both accounts and verify the edits are present only in B's copy. Make a separate edit in A's tracker and verify B's copy retains its own content.
5. Revoke the link as A. Open it in a fresh tab and attempt another copy from a previously loaded preview. Confirm both operations are blocked. Reopen B's tracker from **My Trackers** and verify the saved edit and note still exist. Sign in to B's account on a second device to check synchronization.

## Project map

| File or folder | What to look for |
| --- | --- |
| [package.json](package.json) | npm commands and dependency ranges. `package-lock.json` pins the installed versions. |
| [src/model.ts](src/model.ts) | Tracker data types, progress calculation, and both starter curricula |
| [src/main.tsx](src/main.tsx) and [src/Study.tsx](src/Study.tsx) | Dashboard navigation, tracker actions, study sessions, and outline editing |
| [src/importer.ts](src/importer.ts) and [src/Import.tsx](src/Import.tsx) | Local parsing rules and editable import preview |
| [src/Auth.tsx](src/Auth.tsx) and [src/storage.ts](src/storage.ts) | Sign-in, local storage, account saves, and template requests |
| [Supabase migration](supabase/migrations/202612090001_trackers.sql) | Initial database schema, row-level security, and sharing functions |
| [Database tests](supabase/tests/sharing.sql) and [browser tests](tests/) | Permission checks and end-to-end user flows |
| [.env.example](.env.example) and [vercel.json](vercel.json) | Frontend configuration and routing for shared URLs |

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Terminal says `npm: command not found` | Install Node.js with npm, reopen Terminal, and run `node --version` and `npm --version`. |
| npm cannot find `package.json` | Run the `cd` command in the quick start. Run `ls package.json` to confirm you are in the project folder. |
| Port 5173 is in use | If this app is already running there, open the local dashboard. Otherwise stop the process you started on that port or choose another port. For accounts, update the Supabase redirect settings to match. |
| You expected sign-in but see **Local workspace** | Set both values in `.env.local` and restart Vite. On Vercel, set them in the deployment environment and redeploy. |
| A signed-in tracker request fails | Confirm the migration ran in the same Supabase project as the frontend URL and key, and that the Data API exposes `public`. |
| Confirmation email fails or returns to the wrong page | Check SMTP delivery, the Site URL, and the redirect entries for the domain you opened, including the shared-link path. |
| A recipient cannot open the link | Generate it from your deployed HTTPS site. A loopback address points to the recipient’s own computer. If the owner revoked the link, generate a new one. |
| A save fails during study | Keep the tab open and use **Retry** after restoring connectivity. If the app reports a conflicting edit from another session, copy your unsaved text before reloading the latest version. |
# Prepration-Tracker

## Dashboard image

The dark mode [dashboard panorama](public/folio.webp) was generated with the built-in ImageGen tool using this prompt.

> Ultra-wide panoramic photograph, 3:1. Luxury design gallery editorial still life. Extreme macro abstract closeup of a sculptural open book, its hundreds of thin unprinted champagne ivory paper pages tightly curved in a dramatic sweeping wave across the frame, gilded bronze edges, exquisite ribbed texture lit by one raking warm sidelight against pitch black. Monumental elegant sweeping arcs from lower left to upper right. Dramatic chiaroscuro. No lettering, text, branding or interface.

Light mode pairs the study horizon with a [sky-blue book banner](public/folio-light.webp) and a summary of progress across trackers.
