// SEO content shared by the build (vite-plugin-site.js: <head> tags, sitemap,
// JSON-LD) and the React app (home page guide and FAQ). Plain data only, so
// Node can import it from vite.config.js.

export const SITE_NAME = 'IPO Allotment Status Checker'

// Used when VITE_SITE_URL is not set. Change it (or set VITE_SITE_URL) when the
// site moves to a custom domain, so canonical URLs and the sitemap follow.
export const DEFAULT_SITE_URL = 'https://gray-plant-026fd3c0f.3.azurestaticapps.net'

// One entry per page. `file` is the HTML source relative to the project root;
// pages under site/ are written to dist/ without the site/ prefix.
export const PAGES = [
  {
    path: '/',
    file: 'index.html',
    title: 'IPO Allotment Status Check by PAN – KFintech, MUFG Intime, Maashitla, Skyline & More',
    description:
      'Check IPO allotment status by PAN for KFintech, MUFG Intime (Link Intime), Maashitla, Skyline and Purva IPOs. Check up to 50 PANs at once, free, with live IPO lists. PANs are never stored.',
    priority: '1.0',
    changefreq: 'daily',
  },
  {
    path: '/kfintech-ipo-allotment-status/',
    file: 'site/kfintech-ipo-allotment-status/index.html',
    title: 'KFintech IPO Allotment Status Check by PAN (KFin Technologies)',
    description:
      'Check KFintech (KFin Technologies, formerly Karvy) IPO allotment status by PAN. Pick the IPO, enter one or more PANs and see allotted shares instantly.',
    priority: '0.9',
    changefreq: 'weekly',
  },
  {
    path: '/mufg-intime-ipo-allotment-status/',
    file: 'site/mufg-intime-ipo-allotment-status/index.html',
    title: 'MUFG Intime (Link Intime) IPO Allotment Status Check by PAN',
    description:
      'Check MUFG Intime India (formerly Link Intime) IPO allotment status by PAN. The IPO list loads live from the registrar, so new issues appear automatically.',
    priority: '0.9',
    changefreq: 'weekly',
  },
  {
    path: '/how-to-check-ipo-allotment-status/',
    file: 'site/how-to-check-ipo-allotment-status/index.html',
    title: 'How to Check IPO Allotment Status by PAN (Step-by-Step Guide)',
    description:
      'Step-by-step guide to checking IPO allotment status by PAN: find the registrar, when allotment is announced, what each result means and what to do next.',
    priority: '0.8',
    changefreq: 'monthly',
  },
  {
    path: '/faq/',
    file: 'site/faq/index.html',
    title: 'IPO Allotment Status FAQ – Common Questions Answered',
    description:
      'Answers to common IPO allotment questions: when allotment happens, why no record is found, refunds and unblocking, demat credit and listing day.',
    priority: '0.7',
    changefreq: 'monthly',
  },
  {
    path: '/about/',
    file: 'site/about/index.html',
    title: 'About – IPO Allotment Status Checker',
    description: 'Why this free IPO allotment status checker exists, how it works and which registrars it supports.',
    priority: '0.4',
    changefreq: 'yearly',
  },
  {
    path: '/privacy-policy/',
    file: 'site/privacy-policy/index.html',
    title: 'Privacy Policy – IPO Allotment Status Checker',
    description: 'How the IPO Allotment Status Checker handles your PAN: sent only to the registrar to fetch your status, never stored or logged.',
    priority: '0.3',
    changefreq: 'yearly',
  },
  {
    path: '/disclaimer/',
    file: 'site/disclaimer/index.html',
    title: 'Disclaimer – IPO Allotment Status Checker',
    description: 'This site is not affiliated with any IPO registrar, SEBI or any stock exchange. Always confirm allotment with the registrar.',
    priority: '0.3',
    changefreq: 'yearly',
  },
  {
    path: '/404.html',
    file: 'site/404.html',
    title: 'Page not found – IPO Allotment Status Checker',
    description: 'This page does not exist. Check your IPO allotment status by PAN on the home page.',
    noindex: true,
  },
]

// Links shown in the header/footer of every page.
export const NAV_LINKS = [
  { path: '/', label: 'Check status' },
  { path: '/kfintech-ipo-allotment-status/', label: 'KFintech' },
  { path: '/mufg-intime-ipo-allotment-status/', label: 'MUFG Intime' },
  { path: '/how-to-check-ipo-allotment-status/', label: 'How to check' },
  { path: '/faq/', label: 'FAQ' },
]

export const FOOTER_LINKS = [
  ...NAV_LINKS.slice(1),
  { path: '/about/', label: 'About' },
  { path: '/privacy-policy/', label: 'Privacy policy' },
  { path: '/disclaimer/', label: 'Disclaimer' },
]

// Shown on the home page and in its FAQPage structured data, so the two always
// match (Google requires the marked-up answers to be visible on the page).
export const HOME_FAQ = [
  {
    q: 'How do I check IPO allotment status by PAN?',
    a: 'Choose the registrar of the IPO (KFintech, MUFG Intime, Maashitla, Skyline or Purva), pick the IPO from the list, enter your PAN and press Check status. You can paste up to 50 PANs, one per line, to check a whole family at once.',
  },
  {
    q: 'Which registrar handles my IPO?',
    a: 'Every IPO has one registrar, named in its offer document (RHP) and on the exchange IPO page. Most are handled by KFin Technologies, MUFG Intime India (formerly Link Intime) or Bigshare, and many SME IPOs by Maashitla, Skyline, Cameo or Purva. If the IPO is not in one list, switch the registrar and look again.',
  },
  {
    q: 'When is IPO allotment status available?',
    a: 'Under SEBI’s T+3 timeline, the basis of allotment is usually finalised one working day after the issue closes (T+1). Status becomes available on the registrar soon after, shares reach demat accounts on T+2 and the stock lists on T+3.',
  },
  {
    q: 'Why does it say no record found for my PAN?',
    a: 'Usually the allotment has not been finalised yet, the wrong IPO or registrar was selected, or the application was rejected or never reached the registrar (for example, the UPI mandate was not approved). Check again after allotment day and confirm the PAN matches the one on your application.',
  },
  {
    q: 'Is it safe to enter my PAN here?',
    a: 'Your PAN is sent only to the registrar’s own status service to fetch your result. It is not stored, logged or shared, and results stay in your browser until you close the page.',
  },
  {
    q: 'Is this the official registrar website?',
    a: 'No. This is an independent, free tool that fetches results from the registrars’ public status services. It is not affiliated with any registrar, SEBI or any stock exchange. Always treat the registrar as the final word.',
  },
]

// The FAQ page: the home page questions plus more detail. Rendered into
// site/faq/index.html at build time along with matching FAQPage data.
export const FAQ_PAGE_FAQ = [
  ...HOME_FAQ,
  {
    q: 'What does “Allotted” mean in the result?',
    a: 'Shares were allotted to that application. The result shows how many shares you applied for and how many you received. They are credited to the demat account on the application, usually on T+2.',
  },
  {
    q: 'What does “Not allotted” mean?',
    a: 'The application was valid but did not receive shares, usually because the issue was oversubscribed and the lottery (for retail and small HNI applicants) did not pick it. The blocked amount is released.',
  },
  {
    q: 'When will my blocked money be released if I did not get shares?',
    a: 'The bank releases the ASBA or UPI block for unallotted applications, normally by T+2. If the amount is still blocked after that, contact your bank first, then the registrar with your application number.',
  },
  {
    q: 'When will allotted shares appear in my demat account?',
    a: 'Allotted shares are usually credited by T+2, the day before listing. They appear in your depository (CDSL or NSDL) statement and in your broker’s holdings, sometimes only after listing day starts.',
  },
  {
    q: 'Can I check allotment status for many PANs at once?',
    a: 'Yes. Paste up to 50 PANs, one per line or separated by commas. Each PAN is checked in turn, the results appear in a table, and you can stop and resume at any time.',
  },
  {
    q: 'Can I check SME IPO allotment status?',
    a: 'Yes, for SME IPOs handled by KFintech, MUFG Intime, Maashitla, Skyline or Purva, as long as the IPO appears in that registrar’s list. Bigshare and Cameo don’t allow outside lookups (Cameo asks for a CAPTCHA), so for them the site links to the registrar’s own page.',
  },
  {
    q: 'Can I check allotment with an application number or DP ID instead of PAN?',
    a: 'Not on this site; it checks by PAN only, which is the simplest way to find every application made with that PAN. The registrars’ own websites also offer search by application number or DP/client ID.',
  },
  {
    q: 'A new IPO is missing from the list. What should I do?',
    a: 'The lists load live from the registrars and refresh every few minutes, so new issues normally appear on their own. Use the refresh button next to the IPO list, and make sure you have chosen the right registrar.',
  },
]
