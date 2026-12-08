# The Stoplight Approach: Feedback Website

A feedback-only website for [The Stoplight Approach](https://www.thestoplightapproach.org), with an admin dashboard.
Built with the same stack as the Arlanda project: **Next.js 15, TypeScript, Tailwind, Drizzle ORM and Turso**.

## What it does

**Public website**
- Home page with the Stoplight look, the three vision pillars, and an **Announcements** section.
- **Feedback page.** Until a form is published it says **"Feedback form coming soon"**. As soon as an admin publishes a form, it appears there automatically.
- Multi-step, mobile-friendly form. Name, email and phone are optional, so feedback can be anonymous.
- Contact and Privacy pages, and a small help chat (optional AI).

**Admin dashboard** (`/admin`)
- **Feedback form**: upload a PDF *or* build the form in the editor, preview it, publish it, take it offline, put it back online.
- **Feedback responses**: search, filter, review, internal notes, follow-ups, per-response PDF, CSV export.
- **Overview**: totals, average rating, rating trend, sentiment, topics, recent responses.
- **Announcements**: text announcements with optional scheduling. Shown on the home page and above the feedback form.
- AI summaries, help-chat log, team and roles (owner / admin / viewer), settings, light and dark mode.

Removed from the Arlanda project, as requested: the gallery, image uploads / ImageKit, and everything safari-specific.

## Uploading a PDF form

`Admin → Feedback form → Upload a PDF`. The PDF is read and turned into an **editable draft**:

| In the PDF | Becomes |
|---|---|
| `1. Your name: ______` or `Email:` | Short answer |
| Question followed by `☐ Option` lines | Single choice (multiple choice if it says "select all that apply") |
| `☐ Yes ☐ No` | Yes / No |
| `1 2 3 4 5` or `Poor Fair Good Very good Excellent` | Star rating |
| `(1 = Not likely, 10 = Very likely)` | Numeric rating with end labels |
| Blank lines to write on, or "What / Why / Comments" questions | Long answer |
| ALL CAPS titles | New page with a heading |
| Fillable PDF fields | Questions, using the field names |

Then review it in the editor (wording, types, order, required), use **Preview**, and press **Publish**.
You can also tick *Publish straight away* when uploading, and *Offer the original PDF as a printable download*.

Works best with PDFs saved from Word or Google Docs. **Scanned or image-only PDFs cannot be read** (there is no text in them). The app tells you so, and you can build the form in the editor instead.
Importing is automatic and best-effort, which is why the result is saved as a draft for you to check first.

## Set-up

```bash
npm install
cp .env.example .env.local     # fill in the values (see below)
npm run dev                    # http://localhost:3000
```

1. Create a free database at [turso.tech](https://turso.tech) and put its URL and token in `.env.local`
   (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`). Tables are created automatically on first start.
2. Set `AUTH_SECRET` (`openssl rand -base64 32`) and `AUTH_URL` (your site address).
3. Create the first admin, either by opening `/admin/setup` (needs `ADMIN_SETUP_TOKEN`) or with
   `npm run admin:create -- you@example.com "Your Name"`. Remove `ADMIN_SETUP_TOKEN` afterwards.
4. Optional: `GROQ_API_KEY` switches on AI summaries and a smarter help chat.

For local testing without Turso: `TURSO_DATABASE_URL=file:local.db` and `ALLOW_LOCAL_DB=true`. This is blocked in production.

### Deploy (Render)
`render.yaml` is included. Add the environment variables from `.env.example` in the Render dashboard.

### Commands
`npm run build` · `npm start` · `npm test` · `npm run typecheck` · `npm run db:generate` (after changing `src/lib/db/schema.ts`)

## Branding

- Colours (from the website): red `#F5003C`, orange `#FF8A00`, green `#00854F`, light grey background. Defined in `src/app/globals.css` and `src/lib/brand.ts`.
- Font: Outfit (public site), Inter (admin).
- **The official logo and the three pillar pictures are loaded from thestoplightapproach.org** (their Squarespace CDN). The addresses are in `src/lib/brand.ts`. If an image cannot load, a drawn stoplight mark is shown instead, so nothing looks broken.
  For a more robust set-up, download the images, put them in `public/` and change the paths in `brand.ts`. The favicon is the stoplight drawing in `src/app/icon.png`, `src/app/apple-icon.png` and `src/app/favicon.ico`; the same drawing for the page heroes is `public/images/stoplight-icon.png`.

## Security notes
Passwords are hashed (bcrypt), sessions are signed cookies re-checked against the database, all admin actions are role-checked,
public submissions are rate-limited with a honeypot, answers are validated on the server with the same code as in the browser,
CSV exports neutralise spreadsheet formulas, and a Content-Security-Policy is applied in production.


## Many feedback forms at once

The system runs any number of forms side by side (one per school, conference, camp, organisation or person).

- **Admin → Feedback forms**: create a form (or create one from a PDF), set who it is for, edit its questions, take it offline, archive it when it is finished.
- **Each form has its own link**: `/feedback/<slug>`, ready to share or turn into a QR code. `/feedback` shows the form directly when only one is open, and a chooser when several are.
- **Admin → Overview** analyses one form at a time. Pick the form, then a period (this month, last month, this year, last year, a specific month, or any date range). Print the page to save it as a PDF report, or export the same view as CSV.
- Responses, AI summaries and exports can all be filtered by form. Archived forms keep every response.
- Existing data is untouched: the original form becomes `/feedback/feedback` and keeps all its responses (migration `0001_multi_forms`, applied automatically on start).
