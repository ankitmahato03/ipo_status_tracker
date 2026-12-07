import { IpoApiError } from './errors.js'

/*
 * Cameo Corporate Services (https://ipostatus1.cameoindia.com/) asks for an
 * image CAPTCHA on every search. This app does not get around CAPTCHAs, so
 * Cameo is listed for completeness and users are sent to its own page.
 */
const OFFICIAL_URL = 'https://ipostatus1.cameoindia.com/'
const MANUAL = 'Cameo asks for a CAPTCHA on every search, so its allotment status can only be checked on Cameo’s own website.'

export const cameo = {
  id: 'cameo',
  name: 'Cameo Corporate Services',
  officialUrl: OFFICIAL_URL,
  defaultUrl: OFFICIAL_URL,
  browserDirect: false,
  manual: MANUAL,
  ipos: [],

  async query() {
    throw new IpoApiError('unsupported', MANUAL)
  },
}
