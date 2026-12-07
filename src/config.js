// -----------------------------------------------------------------------------
// Integration configuration.
//
// The configuration is filled in by the user in Gladys, from the `config_schema`
// declared in `gladys-assistant-integration.json`. The SDK fetches it
// (`gladys.getConfig()`) and notifies every change (`gladys.onConfigUpdated()`).
//
// This module provides the defaults and normalizes the received object, so the
// rest of the code never deals with `undefined` or with numbers sent as strings.
// -----------------------------------------------------------------------------

// Bounds of the refresh interval, in minutes. Snow reports are published once
// or twice a day: polling faster only loads the sources (same bounds as the
// Home Assistant integration).
export const MIN_UPDATE_INTERVAL = 15;
export const MAX_UPDATE_INTERVAL = 1440;

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  // Comma-separated bergfex resorts: the path of the resort page
  // ("serfaus-fiss-ladis") or its full URL.
  bergfex_resorts: '',
  // OpenSnow API key (commercial partners only) and the resorts to follow
  // there, as slugs ("alta") or numeric ids.
  opensnow_api_key: '',
  opensnow_resorts: '',
  // Minutes between two refreshes of every resort.
  update_interval: 30,
};

function asText(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function clampInterval(value) {
  const minutes = Number(value);
  if (!Number.isFinite(minutes)) {
    return DEFAULT_CONFIG.update_interval;
  }
  return Math.min(MAX_UPDATE_INTERVAL, Math.max(MIN_UPDATE_INTERVAL, Math.round(minutes)));
}

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    bergfex_resorts: asText(raw.bergfex_resorts),
    opensnow_api_key: asText(raw.opensnow_api_key),
    opensnow_resorts: asText(raw.opensnow_resorts),
    update_interval: clampInterval(raw.update_interval ?? DEFAULT_CONFIG.update_interval),
  };
}
