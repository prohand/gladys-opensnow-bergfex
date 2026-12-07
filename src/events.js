// -----------------------------------------------------------------------------
// Scene triggers: what HAPPENED between two refreshes of a resort.
//
// Pure functions: given the previous and the new outcome of a resort, they
// list the scene events to publish (key + flat data). One event per
// transition, never one per refresh: a value that stays the same fires
// nothing. The very first reading after a start fires nothing either, since
// there is nothing to compare it with (a restart must not replay the events).
//
// Every key below is declared in the manifest `scene_triggers`, and every
// `data` key is one of that trigger's `fields` (filters) or `variables`:
// test/manifest.test.js and test/events.test.js check both.
// -----------------------------------------------------------------------------

import { RESORT_STATUS } from './providers/report.js';

export const TRIGGERS = {
  FRESH_SNOW: 'fresh_snow',
  STATUS_CHANGED: 'resort_status_changed',
  REPORT_UPDATED: 'snow_report_updated',
  UNREACHABLE: 'resort_unreachable',
};

const KNOWN_STATUSES = [RESORT_STATUS.OPEN, RESORT_STATUS.CLOSED];

/**
 * @typedef {object} Outcome
 * @property {import('./providers/report.js').SnowReport|null} report last report read
 * @property {string|null} error  error code of the last attempt, null when it worked
 */

/**
 * Scene events between two outcomes of the same resort.
 * @param {string} device     device external id (the `resort` filter value)
 * @param {Outcome|undefined} previous
 * @param {Outcome} current
 * @returns {Array<{ key: string, data: object }>}
 */
export function sceneEventsBetween(device, previous, current) {
  if (!previous) {
    return [];
  }
  const events = [];

  if (current.error) {
    if (!previous.error) {
      events.push({
        key: TRIGGERS.UNREACHABLE,
        data: {
          resort: device,
          reason: current.error,
          resort_name: current.report?.name ?? previous.report?.name ?? null,
        },
      });
    }
    return events;
  }

  const before = previous.report;
  const now = current.report;
  if (!before || !now) {
    return events;
  }
  const common = { resort: device, resort_name: now.name };

  const newReport = now.updatedAt !== null && now.updatedAt !== before.updatedAt;
  if (newReport) {
    events.push({
      key: TRIGGERS.REPORT_UPDATED,
      data: {
        ...common,
        status: now.status,
        snow_mountain: now.snowMountain,
        snow_valley: now.snowValley,
        new_snow: now.newSnow,
        lifts_open: now.liftsOpen,
      },
    });
  }

  if (now.newSnow > 0 && (now.newSnow !== before.newSnow || newReport)) {
    events.push({
      key: TRIGGERS.FRESH_SNOW,
      data: {
        ...common,
        new_snow: now.newSnow,
        snow_mountain: now.snowMountain,
        snow_valley: now.snowValley,
      },
    });
  }

  if (
    KNOWN_STATUSES.includes(before.status) &&
    KNOWN_STATUSES.includes(now.status) &&
    before.status !== now.status
  ) {
    events.push({
      key: TRIGGERS.STATUS_CHANGED,
      data: { ...common, status: now.status, lifts_open: now.liftsOpen },
    });
  }

  return events;
}
