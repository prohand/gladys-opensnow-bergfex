// -----------------------------------------------------------------------------
// bergfex source: the public snow report page of a resort.
//
// bergfex has no public API: like the Home Assistant integration this one
// follows, the report is read from the resort page, in English
// (www.bergfex.com) so a single set of labels is enough. The page is a list of
// <dt>label</dt><dd>value</dd> pairs:
//
//   <dt class="big">Mountain <span>(Piste, 2,700m)</span></dt>
//   <dd class="big">75 cm<div class="default-size">new: 20 cm</div></dd>
//   <dt>Open lifts</dt><dd class="big">37 <span>of 38</span>...</dd>
//
// bergfex sits behind Cloudflare, which may refuse automated clients (403):
// the integration reports it clearly and never tries to get around it.
// -----------------------------------------------------------------------------

import { ERROR_CODES, SnowSourceError, httpGet } from './http.js';
import { RESORT_STATUS, emptyReport, statusFromLifts } from './report.js';
import { dateFormatter } from '../dateFormatter.js';

export const BERGFEX_BASE_URL = 'https://www.bergfex.com';

// bergfex keeps its resorts on Central European time.
const BERGFEX_TIME_ZONE = 'Europe/Vienna';

/** Page of a resort snow report. */
export function bergfexUrl(id) {
  return `${BERGFEX_BASE_URL}/${id}/schneebericht/`;
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decodeEntities(text) {
  return text.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity) => {
    if (entity.startsWith('#')) {
      const hex = entity[1] === 'x' || entity[1] === 'X';
      const code = parseInt(entity.slice(hex ? 2 : 1), hex ? 16 : 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return ENTITIES[entity.toLowerCase()] ?? match;
  });
}

/** The text pieces of an HTML fragment, one per element, trimmed. */
function segments(html) {
  return decodeEntities(html.replace(/<[^>]*>/g, '|'))
    .split('|')
    .map((part) => part.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
}

function textOf(html) {
  return segments(html).join(' ');
}

// What bergfex writes when it has nothing to say.
const NO_VALUE = new Set(['-', 'no info', 'no information', 'n/a']);

function meaningful(text) {
  const value = text?.trim();
  return value && !NO_VALUE.has(value.toLowerCase()) ? value : null;
}

// "75 cm", "1,20 m" is never used: depths are integers in cm.
function centimeters(text) {
  const match = text?.match(/(\d+(?:[.,]\d+)?)\s*cm/i);
  return match ? Math.round(Number(match[1].replace(',', '.'))) : null;
}

// "(Piste, 2,700m)" → 2700
function elevation(label) {
  const match = label.match(/([\d.,]+)\s*m\)/);
  return match ? Number(match[1].replace(/[.,]/g, '')) : null;
}

// "37 of 38" → [37, 38]; "156 km of 214 km" → [156, 214]
function openOfTotal(text) {
  const match = text.match(/(\d+(?:[.,]\d+)?)\s*(km)?\s*of\s*(\d+(?:[.,]\d+)?)\s*(km)?/i);
  if (!match) {
    return null;
  }
  return {
    open: Number(match[1].replace(',', '.')),
    total: Number(match[3].replace(',', '.')),
    km: Boolean(match[2] || match[4]),
  };
}

// The European avalanche danger scale, as bergfex.com words it.
const AVALANCHE_LEVELS = [
  ['very high', 5],
  ['high', 4],
  ['considerable', 3],
  ['significant', 3],
  ['moderate', 2],
  ['low', 1],
];

export function avalancheLevelFrom(text) {
  const value = text?.toLowerCase() ?? '';
  const digit = value.match(/\b([1-5])\b/);
  if (digit) {
    return Number(digit[1]);
  }
  const found = AVALANCHE_LEVELS.find(([word]) => value.includes(word));
  return found ? found[1] : null;
}

// Calendar date in the resort time zone, "YYYY-MM-DD".
function zonedDate(date) {
  return dateFormatter('en-CA', {
    timeZone: BERGFEX_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

const pad = (number) => String(number).padStart(2, '0');

/**
 * Time of the report, from the label bergfex shows ("Today, 21:05",
 * "Yesterday, 09:47", "Fri, 28.11., 09:33", "12/18/2025, 08:00"), as a local
 * time of the resort: "2026-12-07T21:05". Null when the label says no time.
 */
export function parseReportTime(label, now = new Date()) {
  const text = label?.toLowerCase() ?? '';
  const time = text.match(/(\d{1,2}):(\d{2})/);
  if (!time) {
    return null;
  }
  const clock = `${pad(time[1])}:${time[2]}`;
  if (text.includes('today')) {
    return `${zonedDate(now)}T${clock}`;
  }
  if (text.includes('yesterday')) {
    return `${zonedDate(new Date(now.getTime() - 86_400_000))}T${clock}`;
  }
  // English pages write month/day/year.
  const us = text.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);
  if (us) {
    const year = us[3].length === 2 ? `20${us[3]}` : us[3];
    return `${year}-${pad(us[1])}-${pad(us[2])}T${clock}`;
  }
  const dotted = text.match(/(\d{1,2})\.\s*(\d{1,2})\.(?:\s*(\d{4}))?/);
  if (dotted) {
    const [currentYear] = zonedDate(now).split('-').map(Number);
    let year = dotted[3] ? Number(dotted[3]) : currentYear;
    // "28.12." read on January 2nd is last year's.
    if (!dotted[3] && `${year}-${pad(dotted[2])}-${pad(dotted[1])}` > zonedDate(now)) {
      year -= 1;
    }
    return `${year}-${pad(dotted[2])}-${pad(dotted[1])}T${clock}`;
  }
  return null;
}

/**
 * Read a bergfex resort page into a SnowReport.
 * @param {string} html the English resort page
 * @param {{ id: string, now?: Date }} options
 */
export function parseBergfexReport(page, { id, now = new Date() }) {
  // Comments, scripts and styles may hold anything, markup-looking text included.
  const html = page.replace(/<!--[\s\S]*?-->|<(script|style)\b[\s\S]*?<\/\1>/gi, '');
  const heading = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
  // The heading holds "Snow report" then the resort name, in two spans.
  const headingParts = heading ? segments(heading[1]) : [];
  const name = headingParts.at(-1) ?? null;

  const pairs = [...html.matchAll(/<dt([^>]*)>([\s\S]*?)<\/dt>\s*<dd([^>]*)>([\s\S]*?)<\/dd>/gi)];
  if (!name || pairs.length === 0) {
    throw new SnowSourceError(ERROR_CODES.NO_REPORT, `no snow report on the bergfex page of ${id}`);
  }

  const report = emptyReport(name, bergfexUrl(id));
  let operation = null;
  const elevations = {};

  for (const [, dtAttributes, dtHtml, , ddHtml] of pairs) {
    const label = textOf(dtHtml);
    const key = label.toLowerCase();
    const values = segments(ddHtml);
    const big = /\bbig\b/.test(dtAttributes);

    if (key.startsWith('snow report') && report.updatedAt === null) {
      report.updatedAt = parseReportTime(values.join(' '), now);
    } else if (big && (key.startsWith('mountain') || key.startsWith('valley'))) {
      const where = key.startsWith('mountain') ? 'Mountain' : 'Valley';
      report[`snow${where}`] = centimeters(values[0]);
      elevations[where] = elevation(label);
      const fresh = values.find((value) => /new/i.test(value));
      // The fresh snow of the top, or of the bottom when the top has none.
      if (fresh && (report.newSnow === null || where === 'Mountain')) {
        report.newSnow = centimeters(fresh);
      }
    } else if (big && key.startsWith('snow depth') && report.snowValley === null) {
      // A resort with a single measuring point.
      report.snowValley = centimeters(values[0]);
    } else if (key.startsWith('snow condition')) {
      report.snowCondition = meaningful(values[0]);
    } else if (key.startsWith('piste condition')) {
      report.slopeCondition = meaningful(values[0]);
    } else if (key.startsWith('latest snowfall')) {
      report.lastSnowfall = meaningful(values[0]);
    } else if (key.startsWith('avalanche')) {
      report.avalancheLevel = avalancheLevelFrom(meaningful(values[0]));
    } else if (key.startsWith('open lifts')) {
      const counts = openOfTotal(values.join(' '));
      if (counts) {
        report.liftsOpen = counts.open;
        report.liftsTotal = counts.total;
      }
    } else if (key.startsWith('open pistes')) {
      const counts = openOfTotal(values.join(' '));
      if (counts?.km) {
        report.slopesOpenKm = counts.open;
        report.slopesTotalKm = counts.total;
      }
    } else if (key === 'operation' && operation === null) {
      operation = meaningful(values[0]);
    }
  }

  report.status =
    operation?.toLowerCase() === 'closed'
      ? RESORT_STATUS.CLOSED
      : statusFromLifts(report.liftsOpen);
  return report;
}

function bergfexStatusCode(status, body) {
  if (status === 404 || status === 410) {
    return ERROR_CODES.NOT_FOUND;
  }
  // 403 with a Cloudflare challenge, 429 rate limit, 451: turned away.
  if ([403, 429, 451].includes(status) || /cloudflare|just a moment/i.test(body)) {
    return ERROR_CODES.BLOCKED;
  }
  return ERROR_CODES.UNAVAILABLE;
}

/** Fetch and read the report of one bergfex resort. */
export async function fetchBergfexReport(id, { fetchImpl, now } = {}) {
  const response = await httpGet(bergfexUrl(id), {
    fetchImpl,
    accept: 'text/html',
    statusCode: bergfexStatusCode,
  });
  return parseBergfexReport(await response.text(), { id, now });
}
