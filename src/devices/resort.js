// -----------------------------------------------------------------------------
// Device type: SKI RESORT
//
// One device per followed resort, its features read-only sensors fed by the
// refresh loop (src/snow.js). The external ids are built from the source and
// the identifier the source gives the resort, never from its name:
//   ext:<selector>:resort:bergfex-serfaus-fiss-ladis
//   ext:<selector>:resort:bergfex-serfaus-fiss-ladis:snow-mountain
// Feature keys are forever: Gladys keys the history and the scenes on them.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { SOURCES, nameFromId, resortKey } from '../resorts.js';

export const DEVICE_TYPE = 'resort';

export const FEATURES = {
  STATUS: 'status',
  SNOW_MOUNTAIN: 'snow-mountain',
  SNOW_VALLEY: 'snow-valley',
  NEW_SNOW: 'new-snow',
  LIFTS_OPEN: 'lifts-open',
  SNOW_CONDITION: 'snow-condition',
  AVALANCHE_LEVEL: 'avalanche-level',
  SLOPES_OPEN: 'slopes-open',
  RUNS_OPEN: 'runs-open',
};

// Sensors only: nothing to command, no feedback.
const SENSOR = { read_only: true, has_feedback: false };

// What a text feature carries: no range (min 0 / max 0), as Gladys requires.
const textFeature = (name) => ({
  name,
  category: DEVICE_FEATURE_CATEGORIES.TEXT,
  type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
  min: 0,
  max: 0,
  keep_history: false,
  ...SENSOR,
});

const snowDepthFeature = (name) => ({
  name,
  category: DEVICE_FEATURE_CATEGORIES.DISTANCE_SENSOR,
  type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
  unit: DEVICE_FEATURE_UNITS.CM,
  min: 0,
  max: 2000,
  keep_history: true,
  ...SENSOR,
});

const countFeature = (name, max) => ({
  name,
  category: DEVICE_FEATURE_CATEGORIES.COUNTER_SENSOR,
  type: DEVICE_FEATURE_TYPES.SENSOR.INTEGER,
  min: 0,
  max,
  keep_history: true,
  ...SENSOR,
});

// Feature definitions, with the report value each one carries. `sources`
// limits a feature to the sources that publish its value.
const FEATURE_DEFINITIONS = [
  {
    key: FEATURES.STATUS,
    value: (report) => report.status,
    text: true,
    feature: textFeature('Status'),
  },
  {
    key: FEATURES.SNOW_MOUNTAIN,
    value: (report) => report.snowMountain,
    feature: snowDepthFeature('Snow depth (mountain)'),
  },
  {
    key: FEATURES.SNOW_VALLEY,
    value: (report) => report.snowValley,
    feature: snowDepthFeature('Snow depth (valley)'),
  },
  {
    key: FEATURES.NEW_SNOW,
    value: (report) => report.newSnow,
    feature: {
      name: 'New snow (24 h)',
      category: DEVICE_FEATURE_CATEGORIES.PRECIPITATION_SENSOR,
      type: DEVICE_FEATURE_TYPES.PRECIPITATION_SENSOR.INTEGER,
      unit: DEVICE_FEATURE_UNITS.CM,
      min: 0,
      max: 500,
      keep_history: true,
      ...SENSOR,
    },
  },
  {
    key: FEATURES.LIFTS_OPEN,
    value: (report) => report.liftsOpen,
    feature: countFeature('Open lifts', 500),
  },
  {
    key: FEATURES.SNOW_CONDITION,
    value: (report) => report.snowCondition,
    text: true,
    feature: textFeature('Snow condition'),
  },
  {
    key: FEATURES.SLOPES_OPEN,
    sources: [SOURCES.BERGFEX],
    value: (report) => report.slopesOpenKm,
    feature: {
      name: 'Open pistes',
      category: DEVICE_FEATURE_CATEGORIES.DISTANCE_SENSOR,
      type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
      unit: DEVICE_FEATURE_UNITS.KM,
      min: 0,
      max: 1000,
      keep_history: true,
      ...SENSOR,
    },
  },
  {
    key: FEATURES.AVALANCHE_LEVEL,
    sources: [SOURCES.BERGFEX],
    value: (report) => report.avalancheLevel,
    feature: {
      name: 'Avalanche danger level',
      category: DEVICE_FEATURE_CATEGORIES.RISK,
      type: DEVICE_FEATURE_TYPES.RISK.INTEGER,
      min: 1,
      max: 5,
      keep_history: true,
      ...SENSOR,
    },
  },
  {
    key: FEATURES.RUNS_OPEN,
    sources: [SOURCES.OPENSNOW],
    value: (report) => report.runsOpen,
    feature: countFeature('Open runs', 1000),
  },
];

const definitionsFor = (resort) =>
  FEATURE_DEFINITIONS.filter((def) => !def.sources || def.sources.includes(resort.source));

/** External ids of a resort device and its features. */
export function resortIds(gladys, resort) {
  return gladys.externalIds(DEVICE_TYPE, resortKey(resort));
}

/**
 * Discovery payload of a resort.
 * @param {object} gladys SDK client
 * @param {{ source: string, id: string }} resort
 * @param {import('../providers/report.js').SnowReport} [report] last report, for its name
 */
export function buildResortDevice(gladys, resort, report) {
  const ids = resortIds(gladys, resort);
  return {
    name: report?.name ?? nameFromId(resort.id),
    external_id: ids.device,
    // The refresh loop publishes the states at the user's interval (15 min
    // at least, slower than any Gladys poll): no polling by the core.
    should_poll: false,
    features: definitionsFor(resort).map((def) => ({
      ...def.feature,
      external_id: ids.feature(def.key),
    })),
  };
}

/**
 * The states of a report, ready for publishStates: unknown values (null) are
 * left out, so Gladys keeps the last known one instead of a fake zero.
 */
export function resortStates(gladys, resort, report) {
  const ids = resortIds(gladys, resort);
  const states = [];
  for (const def of definitionsFor(resort)) {
    const value = def.value(report);
    if (value === null || value === undefined) {
      continue;
    }
    const entry = { device_feature_external_id: ids.feature(def.key) };
    if (def.text) {
      entry.text = String(value);
    } else {
      entry.state = value;
    }
    states.push(entry);
  }
  return states;
}
