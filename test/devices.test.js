import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
} from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, findResortByExternalId } from '../src/devices/index.js';
import { FEATURES, buildResortDevice, resortStates } from '../src/devices/resort.js';
import { parseBergfexReport } from '../src/providers/bergfex.js';
import { parseOpenSnowReport } from '../src/providers/opensnow.js';
import { SOURCES } from '../src/resorts.js';
import { NOW, fixture } from './helpers.js';

const gladys = createFakeGladys();
const BERGFEX = { source: SOURCES.BERGFEX, id: 'alpine-example' };
const OPENSNOW = { source: SOURCES.OPENSNOW, id: 'example-peak' };
const RESORTS = [BERGFEX, OPENSNOW];
const bergfexReport = parseBergfexReport(fixture('bergfex-resort.html'), {
  id: BERGFEX.id,
  now: NOW,
});
const opensnowReport = parseOpenSnowReport(JSON.parse(fixture('opensnow-snow-report.json')), {
  id: OPENSNOW.id,
});

const featureKeys = (device) => device.features.map((f) => f.external_id.split(':').at(-1));

test('external ids come from the source and its resort id, never from the name', () => {
  const device = buildResortDevice(gladys, BERGFEX, bergfexReport);
  assert.equal(device.external_id, 'ext:test-integration:resort:bergfex-alpine-example');
  assert.equal(
    device.features[1].external_id,
    'ext:test-integration:resort:bergfex-alpine-example:snow-mountain',
  );
  const renamed = buildResortDevice(gladys, BERGFEX, { ...bergfexReport, name: 'Another' });
  assert.equal(renamed.external_id, device.external_id);
});

test('a resort is named after its report, or after its id before the first one', () => {
  assert.equal(buildResortDevice(gladys, BERGFEX, bergfexReport).name, bergfexReport.name);
  assert.equal(buildResortDevice(gladys, BERGFEX).name, 'Alpine Example');
});

test('each source gets the features it can feed', () => {
  assert.deepEqual(featureKeys(buildResortDevice(gladys, BERGFEX)), [
    FEATURES.STATUS,
    FEATURES.SNOW_MOUNTAIN,
    FEATURES.SNOW_VALLEY,
    FEATURES.NEW_SNOW,
    FEATURES.LIFTS_OPEN,
    FEATURES.SNOW_CONDITION,
    FEATURES.SLOPES_OPEN,
    FEATURES.AVALANCHE_LEVEL,
  ]);
  assert.deepEqual(featureKeys(buildResortDevice(gladys, OPENSNOW)), [
    FEATURES.STATUS,
    FEATURES.SNOW_MOUNTAIN,
    FEATURES.SNOW_VALLEY,
    FEATURES.NEW_SNOW,
    FEATURES.LIFTS_OPEN,
    FEATURES.SNOW_CONDITION,
    FEATURES.RUNS_OPEN,
  ]);
});

test('snow depths are distances in cm, the fresh snow a precipitation', () => {
  const [, mountain, , fresh] = buildResortDevice(gladys, BERGFEX).features;
  assert.equal(mountain.category, DEVICE_FEATURE_CATEGORIES.DISTANCE_SENSOR);
  assert.equal(mountain.type, DEVICE_FEATURE_TYPES.SENSOR.INTEGER);
  assert.equal(mountain.unit, DEVICE_FEATURE_UNITS.CM);
  assert.equal(fresh.category, DEVICE_FEATURE_CATEGORIES.PRECIPITATION_SENSOR);
  assert.equal(fresh.unit, DEVICE_FEATURE_UNITS.CM);
});

test('Gladys accepts the discovery payload, and no device is polled by the core', async () => {
  const fresh = createFakeGladys();
  const devices = buildDiscoveredDevices(fresh, RESORTS);
  await fresh.publishDiscoveredDevices(devices);
  assert.equal(fresh.fake.discoveredDevices.length, 2);
  for (const device of devices) {
    assert.equal(device.should_poll, false, 'the snow service refreshes on its own timer');
    assert.equal(device.poll_frequency, undefined);
  }
});

test('every feature carries the columns Gladys needs to create it', () => {
  for (const device of buildDiscoveredDevices(gladys, RESORTS)) {
    for (const feature of device.features) {
      const where = `${device.name} / ${feature.name ?? feature.external_id}`;
      assert.ok(typeof feature.name === 'string' && feature.name.length > 0, `${where}: name`);
      assert.ok(Number.isFinite(feature.min), `${where}: min must be a finite number`);
      assert.ok(Number.isFinite(feature.max), `${where}: max must be a finite number`);
      assert.ok(feature.min <= feature.max, `${where}: min must not exceed max`);
      assert.equal(feature.read_only, true, `${where}: a sensor is read-only`);
      assert.equal(feature.has_feedback, false, `${where}: has_feedback`);
    }
  }
});

test('the discovery uses the names of the reports already read', () => {
  const reports = new Map([[buildResortDevice(gladys, BERGFEX).external_id, bergfexReport]]);
  const [bergfex, opensnow] = buildDiscoveredDevices(gladys, RESORTS, reports);
  assert.equal(bergfex.name, 'Alpine Example - Sunny Valley');
  assert.equal(opensnow.name, 'Example Peak', 'from the id until its first report');
});

test('the states of a report are accepted by Gladys, unknown values left out', async () => {
  const fresh = createFakeGladys();
  const states = resortStates(fresh, BERGFEX, bergfexReport);
  await fresh.publishStates(states);
  const id = (key) => `ext:test-integration:resort:bergfex-alpine-example:${key}`;
  assert.equal(fresh.fake.lastState(id(FEATURES.SNOW_MOUNTAIN)), 85);
  assert.equal(fresh.fake.lastState(id(FEATURES.NEW_SNOW)), 20);
  assert.equal(fresh.fake.lastState(id(FEATURES.AVALANCHE_LEVEL)), 3);
  assert.equal(fresh.fake.lastState(id(FEATURES.SLOPES_OPEN)), 156);
  const status = states.find((s) => s.device_feature_external_id === id(FEATURES.STATUS));
  assert.deepEqual(status, { device_feature_external_id: id(FEATURES.STATUS), text: 'open' });

  const closed = parseBergfexReport(fixture('bergfex-closed.html'), { id: 'small', now: NOW });
  const keys = resortStates(fresh, BERGFEX, closed).map((s) => s.device_feature_external_id);
  assert.ok(!keys.includes(id(FEATURES.SNOW_MOUNTAIN)), 'an unknown depth is not a zero');
  assert.ok(keys.includes(id(FEATURES.LIFTS_OPEN)), 'zero open lifts is a value');
});

test('the OpenSnow states carry the open runs', () => {
  const states = resortStates(gladys, OPENSNOW, opensnowReport);
  const runs = states.find((s) => s.device_feature_external_id.endsWith(':runs-open'));
  assert.equal(runs.state, 42);
});

test('a device external id leads back to its resort', () => {
  const id = buildResortDevice(gladys, OPENSNOW).external_id;
  assert.deepEqual(findResortByExternalId(gladys, RESORTS, id), OPENSNOW);
  assert.equal(findResortByExternalId(gladys, RESORTS, 'ext:test-integration:resort:x'), undefined);
});
