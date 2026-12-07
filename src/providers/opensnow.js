// -----------------------------------------------------------------------------
// OpenSnow source: the `snow-report` route of the OpenSnow API.
//
//   GET https://api.opensnow.com/snow-report/{id_or_slug}?v=1&units=metric&api_key=...
//
// Access is reserved to OpenSnow's commercial partners: the user brings their
// own key. The key travels in the query string, as the API requires, and is
// never logged (see redact() in http.js).
// -----------------------------------------------------------------------------

import { ERROR_CODES, SnowSourceError, httpGet } from './http.js';
import { RESORT_STATUS, emptyReport, numberOrNull, statusFromLifts } from './report.js';

export const OPENSNOW_API_URL = 'https://api.opensnow.com';

export function opensnowApiUrl(id, apiKey) {
  const url = new URL(`/snow-report/${encodeURIComponent(id)}`, OPENSNOW_API_URL);
  url.searchParams.set('v', '1');
  url.searchParams.set('units', 'metric');
  url.searchParams.set('api_key', apiKey);
  return url.toString();
}

/** Public page of the resort, for the links shown to the user. */
export function opensnowPageUrl(id) {
  return `https://opensnow.com/location/${encodeURIComponent(id)}/snow-report`;
}

function textOrNull(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** OpenSnow `status_display` ("Open", "Closed", "Temporarily Closed"...) → status. */
function statusFrom(display, liftsOpen) {
  const text = display?.toLowerCase() ?? '';
  if (text === 'open') {
    return RESORT_STATUS.OPEN;
  }
  if (text.includes('closed') || text.includes('summer')) {
    return RESORT_STATUS.CLOSED;
  }
  // "Not Available" or nothing: the lifts tell.
  return statusFromLifts(liftsOpen);
}

/**
 * Read an OpenSnow `snow-report` answer (metric units) into a SnowReport.
 * @param {object} body the JSON answer
 * @param {{ id: string }} options
 */
export function parseOpenSnowReport(body, { id }) {
  const name = textOrNull(body?.name) ?? id;
  const report = emptyReport(name, opensnowPageUrl(body?.slug ?? id));
  const snow = body?.snow_report;
  if (!snow) {
    throw new SnowSourceError(ERROR_CODES.NO_REPORT, `no snow report on OpenSnow for ${id}`);
  }
  const baseDepth = numberOrNull(snow.base_depth);
  report.liftsOpen = numberOrNull(snow.lifts_open);
  report.liftsTotal = numberOrNull(snow.lifts_total);
  report.runsOpen = numberOrNull(snow.runs_open);
  report.runsTotal = numberOrNull(snow.runs_total);
  // OpenSnow reports a base depth, and sometimes its range across the resort:
  // the top of the range is the summit, the bottom the base area.
  report.snowMountain = numberOrNull(snow.base_depth_max) ?? baseDepth;
  report.snowValley = numberOrNull(snow.base_depth_min) ?? baseDepth;
  report.newSnow = numberOrNull(snow.precip_snow_24h);
  report.snowCondition = textOrNull(snow.conditions);
  report.updatedAt = textOrNull(snow.display_at);
  report.status = statusFrom(textOrNull(snow.status_display), report.liftsOpen);
  return report;
}

function opensnowStatusCode(status) {
  if (status === 401 || status === 403) {
    return ERROR_CODES.UNAUTHORIZED;
  }
  if (status === 404) {
    return ERROR_CODES.NOT_FOUND;
  }
  if (status === 429) {
    return ERROR_CODES.BLOCKED;
  }
  return ERROR_CODES.UNAVAILABLE;
}

/** Fetch and read the report of one OpenSnow resort. */
export async function fetchOpenSnowReport(id, { apiKey, fetchImpl } = {}) {
  if (!apiKey) {
    throw new SnowSourceError(ERROR_CODES.UNAUTHORIZED, 'no OpenSnow API key configured');
  }
  const response = await httpGet(opensnowApiUrl(id, apiKey), {
    fetchImpl,
    accept: 'application/json',
    statusCode: opensnowStatusCode,
  });
  let body;
  try {
    body = await response.json();
  } catch (err) {
    throw new SnowSourceError(ERROR_CODES.UNAVAILABLE, `invalid OpenSnow answer: ${err.message}`);
  }
  return parseOpenSnowReport(body, { id });
}
