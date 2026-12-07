# IPO Allotment Status Checker

A React + Vite + Tailwind app that checks IPO allotment status by PAN across Indian
IPO registrars, for one PAN or up to 50 at once.

It is a single Vite project. Some registrars block calls from other websites, so the
app's small server-side part (`/api/ipo-status` and `/api/ipos`) runs inside Vite
itself, through the plugin in [scripts/vite-plugin-api.js](scripts/vite-plugin-api.js).
There is no separate server to start.

## Quick start

Requires Node.js 20 or newer.

```bash
npm install
cp .env.example .env      # optional; defaults work without it
npm run dev               # site + /api at http://localhost:5173
npm test                  # unit tests
```

Production:

```bash
npm run build             # builds dist/
npm start                 # serves dist/ and /api at http://localhost:4173
```

`npm start` runs `vite preview`, so the host needs Node.js (any VPS, container or
Node web app service). A static-only host can't run `/api`; there, only KFintech
and Maashitla can work, in direct mode (`VITE_IPO_API_MODE=direct`). Vite documents
`vite preview` as a preview server; for heavy traffic, put it behind a reverse proxy
such as nginx.

## Registrars

| Registrar | Adapter | How it is checked | IPO list |
|---|---|---|---|
| KFin Technologies (KFintech) | [kfintech.js](src/registrars/kfintech.js) | `/api` (or the browser in direct mode) | Live, from the official site's JS bundle |
| MUFG Intime (Link Intime) | [mufg.js](src/registrars/mufg.js) | `/api` only (broken CORS header) | Live, `IPO.aspx/GetDetails` |
| Maashitla Securities | [maashitla.js](src/registrars/maashitla.js) | `/api` (or the browser in direct mode) | Live, `api.maashitla.com/api/company-directory` |
| Skyline Financial Services | [skyline.js](src/registrars/skyline.js) | `/api` only (no CORS) | Live, from the `ipo.php` company list |
| Purva Sharegistry | [purva.js](src/registrars/purva.js) | `/api` only (no CORS) | Live, from the `ipo-query` company list |
| Bigshare Services | [bigshare.js](src/registrars/bigshare.js) | **Link to Bigshare's site** | Not loaded |
| Cameo Corporate Services | [cameo.js](src/registrars/cameo.js) | **Link to Cameo's site** | Not loaded |

**Bigshare** answers HTTP 403 to every request that isn't from a web browser.
**Cameo** asks for an image CAPTCHA on every search. This app doesn't disguise
itself as a browser or get around CAPTCHAs, so both are marked `manual`: selecting
one shows why and links to the registrar's own page. Bigshare's adapter still holds
its full contract; if Bigshare ever allows server access, delete its `manual` line.

**Not yet verified with a real allotment record:** Skyline and Purva return HTML
pages, and their result layout could only be seen for "no record" (Purva had no open
IPOs on 2026-12-07). Results are read from the page's table by column or row label
(see `readRecordTables` in [src/registrars/html.js](src/registrars/html.js)). If a
real result shows as "unexpected format", save the HTML and adjust that reader.

**Adding a registrar:** write `src/registrars/<id>.js` with the interface documented
in [src/registrars/index.js](src/registrars/index.js), add it to `REGISTRARS`, and add
its URL variable to `UPSTREAM_ENV` in [src/registrars/proxyCore.js](src/registrars/proxyCore.js).

### Registrar contracts

Each adapter's header comment documents its contract and the date it was read.

- **KFintech:** `GET …/prod/api/query?type=pan` with headers `reqparam: <PAN>` and
  `client_id: <IPO id>`. `200 { data: [records] }`, `404` = no record. Records already
  use the app's field names (`Appln_No`, `Name`, `DP_CLID`, `Pan_No`, `App_Shares`,
  `All_Shares`, `category`).
- **MUFG Intime:** ASP.NET page methods. `IPO.aspx/generateToken` (session cookie),
  then `IPO.aspx/SearchOnPan` with the token AES-encrypted using the page's fixed key.
  The response is DataSet XML. `PEMNDG` → application no. is **unverified**.
- **Maashitla:** `GET https://z1dpqsxxrj.execute-api.ap-south-1.amazonaws.com/prod/check/<company_slug>?pan=<PAN>`
  → `{ name, shares_applied, shares_allotted }`, with `{}` or `404` for no record.
  IPOs are identified by slug, not number.
- **Skyline:** `POST display_application.php` with `company=<id>` to get a session cookie
  and `csrf_token`, then `POST` again with `pan`, `csrf_token`, `company` and `action=search`.
- **Purva:** `GET investor-service/ipo-query` for the `csrftoken` cookie and
  `csrfmiddlewaretoken`, then `POST` with `company_id` and `panNumber` (and `Referer`).
- **Bigshare (unused):** `POST Data.aspx/FetchIpodetails` with
  `{ Company, SelectionType: "PN", PanNo, … }` → `{ d: { Status, Records, … } }`.

### One IPO per request

Registrars answer **per IPO**, so the user picks the IPO and the app shows every
application record for that PAN in that IPO. The app never loops over all IPOs in the
background, which would multiply the load on the registrar.

### Checking many PANs

Paste up to 50 PANs (one per line, or separated by commas or spaces). Duplicates are
ignored, and invalid entries must be fixed before the check starts. PANs are checked
**one at a time** with a pause between requests (`VITE_BULK_DELAY_MS`, default 1500 ms,
so 40 PANs take about a minute). Failed requests are retried automatically: twice,
after 15 s on a 429 and after 3 s on timeouts and 5xx errors. If 3 PANs fail in a row,
the batch stops. **Stop** pauses a batch, **Retry unfinished** resumes it, and
**Export CSV** saves the results.

### Keeping the IPO dropdown current

The dropdown loads from `GET /api/ipos?registrar=<id>`, which reads each registrar's
live list and caches it for 5 minutes (`IPO_LIST_CACHE_MS`), serving the last good copy
if the registrar is unreachable. The page re-checks every 10 minutes while open and
when the tab comes back into view; **Refresh list** checks right away. If a live list
can't load, the page uses the adapter's built-in list (or a `VITE_IPO_LIST_<ID>`
override) and labels it "saved list". A registrar with no open IPOs (Purva, often) shows
"No open IPOs at this registrar right now".

## The /api routes

Served by [scripts/vite-plugin-api.js](scripts/vite-plugin-api.js) in both `npm run dev`
and `npm start`, using the logic in [src/registrars/proxyCore.js](src/registrars/proxyCore.js):

| Route | Body / query | Response |
|---|---|---|
| `POST /api/ipo-status` | `{ registrar, pan, clientId }` (JSON, max 1 KB) | `{ data: [records] }` or `{ error, kind }` |
| `GET /api/ipos` | `?registrar=<id>` | `{ data: [{ clientId, name }], updatedAt }` |

They validate the registrar, PAN and IPO id, accept only same-origin calls (plus
`ALLOWED_ORIGINS`), rate-limit each IP (`RATE_LIMIT_PER_MINUTE`, default 60), send
`Cache-Control: no-store`, and never log request contents.

## Configuration

All variables are optional; see [.env.example](.env.example). **Anything prefixed
`VITE_` is bundled into the browser build and is public.** The other variables are
read only by `/api`.

| Variable | Default | Purpose |
|---|---|---|
| `VITE_REGISTRAR` | `kfintech` | Registrar selected on load |
| `VITE_SITE_URL` | `DEFAULT_SITE_URL` in [src/site/content.js](src/site/content.js) | Public address used in canonical URLs, `sitemap.xml` and `robots.txt` |
| `VITE_IPO_API_MODE` | `proxy` | `proxy`: every lookup goes through `/api`. `direct`: KFintech and Maashitla are called from the browser. |
| `VITE_IPO_API_URL` | KFintech endpoint | KFintech URL in direct mode (must be `https://`) |
| `VITE_IPO_PROXY_URL` | `/api/ipo-status` | Status endpoint |
| `VITE_IPO_LIST_URL` | `/api/ipos` | IPO-list endpoint |
| `VITE_IPO_API_TIMEOUT_MS` | `20000` | Client request timeout |
| `VITE_IPO_LIST_<ID>` | adapter's list | JSON array of `{ "clientId", "name" }` per registrar (`VITE_IPO_LIST` = KFintech) |
| `VITE_BULK_DELAY_MS` | `1500` | Pause between requests when checking several PANs |
| `KFIN_API_URL`, `MUFG_API_URL`, `MAASHITLA_API_URL`, `SKYLINE_API_URL`, `PURVA_API_URL` | adapter's URL | Upstream URL per registrar (must be `https://`) |
| `RATE_LIMIT_PER_MINUTE` | `60` | `/api` requests per IP per minute |
| `ALLOWED_ORIGINS` | none | Extra origins allowed to call `/api` |
| `IPO_LIST_CACHE_MS` | `300000` | How long a registrar's IPO list is reused (`0` = always refetch) |
| `UPSTREAM_TIMEOUT_MS` | `15000` | Timeout for each registrar request |

## Verifying a registrar

1. `npm run dev` and open the browser's DevTools → Network tab.
2. Pick the registrar and an IPO, enter **your own** PAN, and click **Check IPO Status**.
3. Look at the `POST /api/ipo-status` response:
   - `{ "data": [...] }` with your application confirms the contract.
   - `{ "data": [] }` means the registrar said no record.
   - `kind: "malformed"` means the registrar's response changed; update that adapter and its tests.

## Security and privacy

- PAN and DP/Client IDs are masked in the UI and the CSV export (last 4 characters visible).
- The PAN is never written to localStorage, sessionStorage, cookies, analytics or logs, and there is no search history. It is held in memory only so Retry can repeat the search.
- `/api` logs only error types, never request contents.
- PAN validation is a format check (`^[A-Z]{5}[0-9]{4}[A-Z]$`) only. A match does not mean the PAN was validly issued.
- Allotment status ("Allotted" / "Not allotted") is shown only when the registrar returns a numeric shares-allotted value.
- CSV export contains masked values. Check each registrar's terms before redistributing data.
- **Never commit:** `node_modules/`, `.env`, or any file with real PANs (such as `pan.txt`; `*.txt` is git-ignored).

## Project structure

```
index.html                     Home page (the checker)
src/
  App.jsx                      Registrar/IPO selection, batch state, stop/resume
  registrars/index.js          Registrar list and adapter interface
  registrars/<id>.js           One adapter per registrar (kfintech, mufg, bigshare,
                               maashitla, skyline, cameo, purva)
  registrars/html.js           HTML readers for form-based registrars
  registrars/proxyCore.js      /api logic: validation, upstream calls, IPO-list cache
  registrars/errors.js         Shared error types
  config/ipos.js               IPO list overrides, starting registrar
  services/ipoApi.js           Browser client: /api vs direct, timeouts, error mapping
  services/bulkCheck.js        Sequential multi-PAN checking with pacing and retries
  hooks/useIpoList.js          Live IPO list with periodic refresh
  utils/                       PAN validation, field labels, masking, CSV
  components/                  Header, PanSearchForm, BulkResults, ResultsTable, …
  site/content.js              Page list, titles, descriptions, nav links, FAQs (SEO source of truth)
site/                          Static content pages (registrar guides, how-to, FAQ, about, privacy, disclaimer, 404)
scripts/vite-plugin-api.js     /api routes inside Vite (dev and preview)
scripts/vite-plugin-site.js    Multi-page build: <head> tags, JSON-LD, shared header/footer, sitemap.xml, robots.txt
```

## SEO pages

Every page is listed in [src/site/content.js](src/site/content.js) with its URL, title
and description. To add one, create `site/<slug>/index.html` (copy an existing page;
keep the `<!--seo-head-->`, `<!--site-header-->` and `<!--site-footer-->` placeholders)
and add an entry to `PAGES`. The build fills in the `<head>` and adds the page to
`sitemap.xml`.
