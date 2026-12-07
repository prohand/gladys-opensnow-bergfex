// -----------------------------------------------------------------------------
// The resorts the user follows, read from the configuration.
//
// A resort is `{ source, id }`: `source` is the provider ('bergfex' or
// 'opensnow'), `id` the identifier THAT provider gives the resort (the bergfex
// page path, the OpenSnow slug or numeric id). Both make the device external
// id: they must stay stable, never derived from a display name.
// -----------------------------------------------------------------------------

export const SOURCES = {
  BERGFEX: 'bergfex',
  OPENSNOW: 'opensnow',
};

// bergfex paths and OpenSnow slugs are both made of these characters (the
// OpenSnow API documents `^[0-9a-zA-Z-]+$`).
const ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,99}$/;

/**
 * Turn what the user typed for ONE bergfex resort into its page path:
 * "serfaus-fiss-ladis", "/serfaus-fiss-ladis/" and
 * "https://www.bergfex.com/serfaus-fiss-ladis/schneebericht/" all give
 * "serfaus-fiss-ladis". Returns null when nothing usable is left.
 */
export function bergfexIdFrom(entry) {
  let path = entry.trim().toLowerCase();
  if (/^https?:\/\//.test(path)) {
    try {
      const url = new URL(path);
      if (!/(^|\.)bergfex\.[a-z]+$/.test(url.hostname)) {
        return null;
      }
      path = url.pathname;
    } catch {
      return null;
    }
  }
  const [first] = path.split('/').filter(Boolean);
  return first && ID_PATTERN.test(first) ? first : null;
}

/**
 * Turn what the user typed for ONE OpenSnow resort into its slug or id:
 * "alta", "Alta" or "https://opensnow.com/location/alta/snow-report" give "alta".
 */
export function opensnowIdFrom(entry) {
  let id = entry.trim().toLowerCase();
  if (/^https?:\/\//.test(id)) {
    try {
      const segments = new URL(id).pathname.split('/').filter(Boolean);
      const index = segments.indexOf('location');
      id = index >= 0 ? (segments[index + 1] ?? '') : (segments.at(-1) ?? '');
    } catch {
      return null;
    }
  }
  return ID_PATTERN.test(id) ? id : null;
}

function splitList(text) {
  return text
    .split(/[,;\n]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
}

/**
 * The resorts of the configuration, without duplicates, in the order typed.
 * `invalid` lists the entries that could not be understood, to tell the user.
 */
export function resortsFromConfig(config) {
  const resorts = [];
  const invalid = [];
  const seen = new Set();
  const add = (source, entries, toId) => {
    for (const entry of entries) {
      const id = toId(entry);
      if (!id) {
        invalid.push(entry);
        continue;
      }
      const key = resortKey({ source, id });
      if (!seen.has(key)) {
        seen.add(key);
        resorts.push({ source, id });
      }
    }
  };
  add(SOURCES.BERGFEX, splitList(config.bergfex_resorts), bergfexIdFrom);
  // Without a key the OpenSnow API answers nothing: its resorts are skipped.
  if (config.opensnow_api_key) {
    add(SOURCES.OPENSNOW, splitList(config.opensnow_resorts), opensnowIdFrom);
  }
  return { resorts, invalid };
}

/** Stable key of a resort, unique across the sources. */
export function resortKey(resort) {
  return `${resort.source}-${resort.id}`;
}

/** Readable fallback name before the first report: "les-saisies" → "Les Saisies". */
export function nameFromId(id) {
  return id
    .split('-')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}
