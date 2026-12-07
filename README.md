# Alerted.

**Your year in alerts.** Turn a bank statement into a Spotify Wrapped–style story — total spent, biggest month, top spots, airtime count, your most expensive day, what the bank quietly took, and your money personality — with a share card for WhatsApp Status and Instagram Stories.

**Everything happens in the browser. Your statement never leaves your device.**

Built with Next.js 16, React 19, Tailwind CSS 4 and Motion.

---

## Features

- **Alert-storm intro** — bank alerts flood in faster and faster as the year flies past, then collapse into one card: *2026. 1,284 alerts.*
- **Statement reading on-device** — PDF (via pdf.js), Excel `.xlsx` (built-in reader, no library), CSV, and the HTML-table `.xls` some banks export. Password-protected PDFs supported.
- **Several accounts, one Wrapped** — add statements from all your banks/apps; duplicates from overlapping statements are dropped.
- **Moved, not spent** — money to your savings, transfers between your own accounts (detected from the statement's account name, or tap **This is me**) and reversals/refunds are not counted as spending.
- **Who took the most** — top 3 on your biggest month and most expensive day; tap any row to see the actual alerts behind it.
- **Your people** — who you sent money to most, who sent you the most, and the number you topped up most (shown only in your own story, phone numbers partly masked, with a **Hide names** toggle for screen recordings; never on the share card).
- **Wrapped story** — nine auto-advancing slides, each with its own tinted photo, with colour sweeps, rolling numbers, word-by-word headlines and confetti. Tap left/right, hold to pause, arrow keys on desktop.
- **Safe share card** — drawn on a canvas on the device; saved or shared through the phone's own share sheet.
- **Sample year** — a seeded, made-up year so anyone can try it without a statement.
- **Fully responsive** — phone, tablet (portrait and landscape) and laptop layouts.

## Privacy & security

Privacy is the product, so it's enforced in code — not just promised.

| Protection | How |
|---|---|
| No upload | Files are read with `File.text()` / `File.arrayBuffer()` and parsed in the page. There are no API routes and no server code. |
| Browser-enforced | Production builds send `Content-Security-Policy` with `connect-src 'self'`, so the browser refuses connections to any other origin — even from a misbehaving dependency. |
| Nothing stored | Data lives only in React state (`DataProvider`). No cookies, `localStorage`, IndexedDB or URL params. Reload or **Clear my data** wipes it. |
| Minimal data | Parsers keep only `date`, `amount`, `type` (in/out) and `memo` — plus, for airtime/data lines only, the topped-up phone number. Every other long number (account, card, reference, phone) and emails are masked (`•••`) on read. |
| No third parties | No analytics, pixels or widgets. Fonts are self-hosted by `next/font`; the pdf.js worker is served from `/public`, never a CDN. |
| Locked PDFs | The password is used once to open the file in the browser, then cleared from state. |
| Safe sharing | The share card never shows names of people, balances or account numbers. **Hide amounts** is on by default. |
| Anti-phishing copy | The upload screen states that Alerted never asks for bank login, PIN, token or OTP. |

Other headers: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer`, a locked-down `Permissions-Policy`, HSTS, and `X-Powered-By` removed. See [`next.config.mjs`](./next.config.mjs).

> The strict CSP is applied only in production (`next build && next start` or on Vercel) because `next dev` needs `eval` and websockets for hot reload.

**Verify it yourself:** open DevTools → Network, upload a statement, and watch the story. Only the app's own files load; nothing carrying statement data is sent. The `/privacy` page explains this for users.

## Getting started

Requires **Node.js 22.13+** (Next.js needs 20.9+, and `pdfjs-dist` asks for 22.13+). Check with `node -v`.

```bash
npm install        # the pdf.js worker is copied into /public automatically
npm run dev        # http://localhost:3000
```

Production build (with the CSP active):

```bash
npm run build
npm start
```

| Script | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint |
| `postinstall` / `predev` / `prebuild` | Copy `pdfjs-dist/build/pdf.worker.min.mjs` to `public/` (so it's always there) |

## Project structure

```
app/
  page.js            Alert-storm intro + reveal
  upload/page.js     Statement picker, password unlock, results
  wrap/page.js       Story player, colour sweeps, share slide
  privacy/page.js    Plain-language privacy page
  terms/page.js      Short terms + not-financial-advice
  manifest.js        "Add to Home Screen" details
  icon.png, apple-icon.png, opengraph-image.jpg, twitter-image.jpg
  layout.js          Fonts, DataProvider, AppShell
components/
  DataProvider.js    In-memory store (+ MotionConfig reducedMotion="user")
  Slides.js          Builds the story slides from the analysis
  ShareCard.js       Canvas share image + save/share
  AlertBanner.js     Notification-style alert row
  Odometer.js        Rolling-digit numbers
  Confetti.js        Self-stopping canvas confetti
  CountUp.js         Number count-up (writes to the DOM directly)
lib/
  parse/common.js    Dates, amounts, header normalising, account-name finder, memo scrubbing
  parse/rows.js      Table → transactions (shared by CSV, Excel, HTML .xls)
  parse/csv.js       CSV splitter
  parse/xlsx.js      No-dependency .xlsx reader + HTML-table .xls
  parse/pdf.js       pdf.js text → lines → transactions (balance-aware)
  parse/index.js     Picks the reader by file contents/type
  analyze.js         Categories, top spots, peaks, personality
  sample.js          Seeded sample year
  money.js           Formatting helpers
  storm.js           Made-up alerts for the intro
scripts/
  copy-pdf-worker.mjs
```

## Accuracy rules

Every alert is classified as one of:

| Kind | What counts | Effect |
|---|---|---|
| Spending | Debits that aren't moves | Counted everywhere |
| Income | Credits that aren't moves or reversals | "Came in" |
| Moved | Savings (auto-save, OWealth, piggy, fixed deposit…) and transfers to/from **your own** accounts | Shown separately as "Not counted as spending" |
| Reversal | Credits marked reversal/refund | Subtracted from spending |

Your own accounts are recognised from the **Account Name** in each statement's header (used only for this, never shown), plus any name you tap **This is me** on. Cash withdrawals count as spending (the cash usually gets spent).

## How statements are read

**Excel (.xlsx)** — an .xlsx is a zip of XML files. `lib/parse/xlsx.js` unzips it with the browser's built-in `DecompressionStream` and reads the first sheet, then hands the rows to the same table reader as CSV. Excel date serials are converted. Old binary `.xls` (97–2003) asks the user to re-save as .xlsx/CSV; `.xls` files that are really HTML tables are read directly.

**CSV / tables** — scans the first 60 rows for a header containing a date column plus either *Debit/Credit* columns or a single *Amount* column (with a *DR/CR* type column or signed values). Headers are normalised first (`Debit(₦)` → `debit`, `Trans. Time` → `trans time`), and common Nigerian labels (*Trans. Date, Narration, Remarks, Withdrawals, Lodgements, Money In/Out…*) are recognised. A separate *To / From*, *Beneficiary* or *Counterparty* column is folded into the description so names are found.

**PDF** — pdf.js extracts positioned text; pieces are grouped into visual lines by their y-position. A line that starts with a date and contains money values (`1,234.56`) becomes a transaction; wrapped description lines are joined onto the previous one. Debit vs credit is decided from the **running balance** (`previous − amount = balance` → debit), which works across layouts and for newest-first statements. Opening/closing balance and total lines are skipped.

### Adding support for a new bank

1. Export a statement and look at the column headers (don't commit real statements).
2. For CSV, add any new header labels to the `H` patterns in `lib/parse/csv.js`.
3. For PDF, if dates or amounts use an unusual format, extend `parseDate` / `parseAmount` in `lib/parse/common.js`, or the `DATE_AT_START` / `MONEY` patterns in `lib/parse/pdf.js`.
4. Test with a **made-up** statement in the same layout.

## Tests

```bash
npm test
```

Uses Node's built-in test runner (no extra packages). `tests/fixtures/` holds **made-up** statements in common Nigerian layouts (OPay-style CSV, Kuda-style CSV with a To/From column, GTB-style Excel with real Excel dates, a single Amount + DR/CR CSV, and an HTML `.xls`) with their expected totals in `expected.json`. The tests check exact totals, account-name detection, moved/reversal handling, name extraction, date and amount formats, and that no long numbers leak into descriptions. Never commit real statements.

## Performance

Animations are built to stay smooth on budget Android phones:

- Only `transform` and `opacity` are animated (bars use `scaleX`/`scaleY`, the colour sweep is a scaling circle).
- The story progress bar is driven by a Motion value — no React re-render per frame.
- Count-ups write to the DOM directly; confetti is a single canvas that stops itself after ~3s.
- No `backdrop-filter`; the glow is a radial gradient rather than a blur filter.
- pdf.js loads only when a PDF is chosen.
- Background photos go through `next/image` (resized, modern formats, blur placeholder); their slow zoom is a transform.
- `prefers-reduced-motion` is respected everywhere.

Measured with Chrome at 4× CPU slowdown: story transitions and confetti hold ~60 fps; the intro holds ~58 fps.

## Deploying

Deploy to [Vercel](https://vercel.com) as a standard Next.js app — no database needed. The pdf.js worker is copied automatically before every build.

Optional environment variable: `NEXT_PUBLIC_SITE_URL` (e.g. `https://alerted.vercel.app`) so link previews use your exact domain. On Vercel the production URL is picked up automatically if it isn't set.

After deploying, check:
- the response headers include `Content-Security-Policy`
- pasting the link in WhatsApp shows the preview image
- a PDF, an Excel file and a CSV all read correctly on a real phone

## Limitations

- Bank PDF layouts vary; unusual layouts may need a parser tweak (see above). Scanned/image-only PDFs aren't supported.
- Excel files aren't read directly — save as CSV.
- Categories are keyword-based, so some descriptions land in "Everything else".
- Alerted is an independent project and is not affiliated with any bank.

## Credits

Built by **Bacay** ([@Bacay01](https://github.com/Bacay01)).

Background photos (free under the [Unsplash License](https://unsplash.com/license)):

- Lagos at night, Civic Centre, Victoria Island — [Seun Idowu](https://unsplash.com/photos/time-lapse-photography-of-city-lights-during-night-time-0EhDwwtMDks) (`public/bg/lagos-night.jpg`, front page)
- Lagos at dusk — [Ben Iwara](https://unsplash.com/photos/a-view-of-a-busy-city-street-with-a-bridge-in-the-background-Lpk_o-XeRWo) (`public/bg/lagos-dusk.jpg`, upload page; tinted for the "Your people" slide)

Story slides (`public/slides/`, each tinted to its slide colour):

- Naira notes — [Sunday Abegunde](https://unsplash.com/photos/a-persons-hand-reaching-for-a-piece-of-paper-money-C8N-j4ZmZBU)
- Street festival — [Ahmad Jaafar](https://unsplash.com/photos/a-group-of-people-walking-down-a-street-next-to-a-horse-WYQEE17s8FM)
- Jollof rice — [Umair Ali Asad](https://unsplash.com/photos/a-tray-of-food-u8oFTbtcTQM)
- Phone selfie — [Ahmed Nasiru](https://unsplash.com/photos/a-woman-taking-a-selfie-with-her-cell-phone-hia6L60e0VA)
- Party — [Sthembile Nobathana](https://unsplash.com/photos/a-group-of-people-standing-next-to-each-other-jX6MY8Rauwg)
- Card payment — [Helcim Payments](https://unsplash.com/photos/a-person-holding-a-smart-phone-with-a-credit-card-on-top-of-it-qTxTyvHcjL8)
- Friends laughing — [Andra C. Taylor Jr.](https://unsplash.com/photos/woman-in-black-dress-sitting-beside-woman-in-green-and-yellow-dress-KfoNVMCFb5M)
