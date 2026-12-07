import { HOME_FAQ } from '../site/content.js'

// Text below the checker on the home page. The FAQ is also published as
// FAQPage structured data (scripts/vite-plugin-site.js), so it must stay visible.
export default function HomeGuide() {
  return (
    <section className="article card p-5 sm:p-8" aria-labelledby="guide-heading">
      <h2 id="guide-heading" className="!mt-0">
        How to check IPO allotment status by PAN
      </h2>
      <ol>
        <li>
          Choose the IPO’s registrar: KFin Technologies, MUFG Intime (formerly Link Intime), Bigshare, Maashitla, Skyline,
          Cameo or Purva. Bigshare and Cameo don’t allow outside lookups, so the page links to their own sites.
        </li>
        <li>Select the IPO. The lists load live from the registrars, so new IPOs appear automatically.</li>
        <li>Enter your PAN, or paste up to 50 PANs to check the whole family at once.</li>
        <li>Press Check status to see shares applied for and allotted for each PAN.</li>
      </ol>
      <p>
        Registrar guides: <a href="/kfintech-ipo-allotment-status/">KFintech IPO allotment status</a> ·{' '}
        <a href="/mufg-intime-ipo-allotment-status/">MUFG Intime (Link Intime) IPO allotment status</a> ·{' '}
        <a href="/how-to-check-ipo-allotment-status/">step-by-step guide</a>
      </p>

      <h2>Frequently asked questions</h2>
      <div className="mt-2">
        {HOME_FAQ.map(({ q, a }) => (
          <details key={q} className="faq-item">
            <summary>{q}</summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
      <p>
        More in the <a href="/faq/">full FAQ</a>.
      </p>
    </section>
  )
}
