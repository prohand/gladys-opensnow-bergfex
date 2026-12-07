// -----------------------------------------------------------------------------
// The snow report both sources are normalized to.
//
// Every value is metric (cm, km) or null when the source does not publish it:
// null means "unknown", never zero.
// -----------------------------------------------------------------------------

export const RESORT_STATUS = {
  OPEN: 'open',
  CLOSED: 'closed',
  UNKNOWN: 'unknown',
};

/**
 * @typedef {object} SnowReport
 * @property {string} name             resort name, as the source writes it
 * @property {string} status           one of RESORT_STATUS
 * @property {number|null} snowMountain snow depth at the top, cm
 * @property {number|null} snowValley   snow depth at the bottom, cm
 * @property {number|null} newSnow      fresh snow of the last 24 hours, cm
 * @property {number|null} liftsOpen
 * @property {number|null} liftsTotal
 * @property {number|null} slopesOpenKm  bergfex: open pistes, km
 * @property {number|null} slopesTotalKm
 * @property {number|null} runsOpen      OpenSnow: open runs
 * @property {number|null} runsTotal
 * @property {string|null} snowCondition
 * @property {string|null} slopeCondition
 * @property {string|null} lastSnowfall
 * @property {number|null} avalancheLevel European danger scale, 1 to 5
 * @property {string|null} updatedAt     time of the report, ISO-like string
 * @property {string} url                page of the resort on the source site
 */

/** An empty report: every value unknown. */
export function emptyReport(name, url) {
  return {
    name,
    status: RESORT_STATUS.UNKNOWN,
    snowMountain: null,
    snowValley: null,
    newSnow: null,
    liftsOpen: null,
    liftsTotal: null,
    slopesOpenKm: null,
    slopesTotalKm: null,
    runsOpen: null,
    runsTotal: null,
    snowCondition: null,
    slopeCondition: null,
    lastSnowfall: null,
    avalancheLevel: null,
    updatedAt: null,
    url,
  };
}

/** Status from the lifts when the source states nothing better. */
export function statusFromLifts(liftsOpen) {
  if (liftsOpen === null || liftsOpen === undefined) {
    return RESORT_STATUS.UNKNOWN;
  }
  return liftsOpen > 0 ? RESORT_STATUS.OPEN : RESORT_STATUS.CLOSED;
}

/** A finite number, or null. */
export function numberOrNull(value) {
  if (value === null || value === undefined || value === '') {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}
