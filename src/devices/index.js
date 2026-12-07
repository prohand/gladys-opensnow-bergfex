// -----------------------------------------------------------------------------
// Device registry.
//
// This integration has a single device type, the ski resort
// (src/devices/resort.js): one device per resort followed in the
// configuration. This module builds the discovery list and finds the resort
// behind a device external id (scene actions and widget settings hand one).
// -----------------------------------------------------------------------------

import { buildResortDevice, resortIds } from './resort.js';

/**
 * Discovery payload: one device per followed resort.
 * @param {object} gladys SDK client
 * @param {Array<{ source: string, id: string }>} resorts
 * @param {Map<string, object>} [reports] last report per resort key, for the names
 */
export function buildDiscoveredDevices(gladys, resorts, reports = new Map()) {
  return resorts.map((resort) =>
    buildResortDevice(gladys, resort, reports.get(resortIds(gladys, resort).device)),
  );
}

/** The followed resort whose device external id is `externalId`, or undefined. */
export function findResortByExternalId(gladys, resorts, externalId) {
  return resorts.find((resort) => resortIds(gladys, resort).device === externalId);
}
