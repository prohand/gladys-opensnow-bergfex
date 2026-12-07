// -----------------------------------------------------------------------------
// One entry point for both sources: fetch the report of a resort, whatever
// the provider that publishes it.
// -----------------------------------------------------------------------------

import { SOURCES } from '../resorts.js';
import { bergfexUrl, fetchBergfexReport } from './bergfex.js';
import { fetchOpenSnowReport, opensnowPageUrl } from './opensnow.js';

/**
 * @param {{ source: string, id: string }} resort
 * @param {object} config normalized config (the OpenSnow key)
 * @param {{ fetchImpl?: typeof fetch, now?: Date }} [options]
 * @returns {Promise<import('./report.js').SnowReport>}
 */
export function fetchReport(resort, config, { fetchImpl, now } = {}) {
  if (resort.source === SOURCES.OPENSNOW) {
    return fetchOpenSnowReport(resort.id, { apiKey: config.opensnow_api_key, fetchImpl });
  }
  return fetchBergfexReport(resort.id, { fetchImpl, now });
}

/** Public page of a resort on its source site. */
export function resortPageUrl(resort) {
  return resort.source === SOURCES.OPENSNOW ? opensnowPageUrl(resort.id) : bergfexUrl(resort.id);
}

/** Display name of a source. */
export function sourceName(source) {
  return source === SOURCES.OPENSNOW ? 'OpenSnow' : 'bergfex';
}
