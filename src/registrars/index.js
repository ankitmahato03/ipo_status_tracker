/*
 * Registrar adapters. Each one implements:
 *
 *   id, name            identifier ("kfintech") and display name
 *   officialUrl         the registrar's own allotment-status page
 *   defaultUrl          upstream endpoint (overridable per registrar, see proxyCore.js)
 *   browserDirect       true if browsers may call it directly (CORS allowed);
 *                       false means requests always go through /api
 *   manual              optional; set when lookups can't be automated (CAPTCHA,
 *                       blocked). The text explains why, and the page sends the
 *                       user to officialUrl instead of checking.
 *   ipos                fallback IPO list: [{ clientId, name }]. clientId is the
 *                       registrar's IPO id: digits, or a slug (Maashitla).
 *   query({ pan, clientId }, { url, fetch, signal })
 *                       -> Promise<record[]> using the app's field names
 *                          (Name, Appln_No, Pan_No, DP_CLID, category,
 *                          App_Shares, All_Shares; extra fields are kept).
 *                          [] means no record. Throws IpoApiError on failure.
 *   listIpos({ url, fetch, signal })   optional; live IPO list, read by
 *                                      GET /api/ipos and cached there
 *
 * To add a registrar, write an adapter file, add it to REGISTRARS, and add its
 * URL env var to UPSTREAM_ENV in proxyCore.js.
 */
import { bigshare } from './bigshare.js'
import { cameo } from './cameo.js'
import { kfintech } from './kfintech.js'
import { maashitla } from './maashitla.js'
import { mufg } from './mufg.js'
import { purva } from './purva.js'
import { skyline } from './skyline.js'

export const REGISTRARS = [kfintech, mufg, bigshare, maashitla, skyline, cameo, purva]
export const DEFAULT_REGISTRAR_ID = kfintech.id

// IPO ids: digits for most registrars, a slug for Maashitla.
export const CLIENT_ID_REGEX = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/

export function getRegistrar(id) {
  return REGISTRARS.find((registrar) => registrar.id === id) ?? null
}
