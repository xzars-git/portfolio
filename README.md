# Arsenius Purbandono · Portfolio

Personal portfolio of a Flutter mobile developer, in English, Indonesian and Japanese.

**Live:** https://arsenius-portfolio.vercel.app

## Highlights

- Trilingual (EN / ID / JA), switchable in the page or with `?lang=en|id|ja`
- Project case studies with screenshots, a career timeline and certifications
- Downloadable CVs, including Japanese 履歴書 and 職務経歴書
- Print-ready PDF version of the whole site, generated from the print stylesheet
- Light and dark theme, responsive down to phone width
- Plain HTML, CSS and JavaScript: no framework, no build step

## Project structure

```
.
├── index.html              # single page
├── assets/
│   ├── css/styles.css      # screen + print styles
│   ├── js/
│   │   ├── i18n.js         # all copy (I18N, APPS, MODELS, SANDBOX)
│   │   ├── app.js          # rendering, language switch, interactions
│   │   └── daily.js        # "line of the day" widget
│   └── img/                # photo, OG image, favicon, logos/, shots/
├── cv/                     # CV downloads (stable public URLs)
├── pdf/                    # generated portfolio PDFs (stable public URLs)
├── scripts/build-pdf.sh    # regenerates pdf/
└── vercel.json             # cache headers
```

## Run locally

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Editing

- **Text:** edit `assets/js/i18n.js`. Every string exists in all three languages.
- **PDFs:** after changing text, run `bash scripts/build-pdf.sh` (needs Python and Google Chrome).

## Ads report (`/ads/`)

- `ads/index.html` + `assets/js/report/`: the report page. `/ads/` lists the campaigns, and `/ads/?c=<key>` shows one campaign in tabs (Setup, Results, Evaluation, Theory and Raw data). It loads `/api/meta` and falls back to `data/snapshots/<key>.json` when the API is unavailable. **To refresh a snapshot,** run `node scripts/snapshot.mjs` (it saves only a complete live report, never an error or partial data), check the numbers, and commit. The old `/ads-report.html` redirects to `/ads/`. Check the page code with `node scripts/report.test.mjs`. `glossary.js` marks technical terms in every section and `popover.js` shows their plain-English definitions. A link to `#<any id>` opens the tab that holds that element and scrolls to it.
- `assets/js/report/rules.js`: the rule engine behind Results and Evaluation. It turns a report into funnel rates with a 95% likely range (Wilson interval), insights that each name their benchmark source, and the next test with its sample size (Evan Miller's formula). The rule tests use a frozen copy of the first snapshot in `scripts/fixtures/`, so refreshing a snapshot doesn't change them.
- `api/meta.mjs`: the reusable report API. `?list` returns a summary of every allowlisted campaign, and `?c=<key>` returns one campaign's setup, results, breakdowns and daily rows. It needs `META_ACCESS_TOKEN` (`ads_read`) and `META_AD_ACCOUNT_ID` in the Vercel env vars. `META_APP_SECRET` is optional: when set, every Meta call is signed with `appsecret_proof`. The token stays on the server. Transient Meta errors are retried once; rate limits are not, and high usage in Meta's headers starts a 5-minute cooldown. Check it with `node scripts/meta-api.test.mjs`.
- `data/campaigns.json`: the allowlist. **To add a campaign,** copy an entry, give it a new `key`, and paste the campaign ID from Ads Manager. Everything else in the entry is optional context (goal, decisions, notes, `targetMarkets`, and `compareWith` for a side-by-side table in Evaluation).
- `data/manual/<key>.json`: campaigns on platforms without an API (TikTok Promote). Same shape as an `/api/meta` report with `"source": "manual"`, holding only the numbers the platform's screens showed. Add an entry with that `key` and its `platform` to `campaigns.json`.
- `assets/js/report/theory.js`: the Theory tab. Cards T1–T9 with their sources (Primary or Summary), a live line for this campaign and links to the insights that cite them. To add a theory, add a card here and cite its id from a rule in `rules.js`.
- `data/benchmarks.json`: the benchmarks the rules compare against, each with its source and the date it was checked (`checked`).
- **Languages:** the app bar (the same one as the home page) switches English, Indonesian and Japanese, and light or dark. Both choices are shared with the home page through `localStorage` (`lang`, `theme`), and `?lang=id` works too. Every text goes through `t()` in `format.js`, with the English text as the key. The translations live in `assets/js/report/lang/strings.js` as `[English, Indonesian, Japanese]` rows, plus each glossary term's pattern per language. **If you change or add a text,** add or update its row; `node scripts/report.test.mjs` lists any text with no translation, and any row whose `{placeholders}` differ. The text in `campaigns.json` and `benchmarks.json` is translated the same way. The ad copy itself stays as it ran.
- **Security:** `vercel.json` sets `nosniff`, `Referrer-Policy`, `X-Frame-Options` and `Permissions-Policy` on every route, and a strict CSP on `/ads/` (inline scripts allowed only by hash). If you change the inline script in `ads/index.html`, update its hash; the tests fail until you do. The tests also fail if any public file contains a Meta token or ad account ID.
- Plan and research: `docs/ads-report/`.

## Deployment

Every push to `main` is deployed by Vercel as a static site. `scripts/`, `promo/`, `docs/` and `.github/` are excluded by `.vercelignore`. GitHub Actions (`.github/workflows/test.yml`) runs both test scripts on Node 22 for every push and pull request.

## Note

Work at Bapenda Jabar is described with the agency's permission. No source code or internal data from those projects is included.
