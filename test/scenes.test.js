import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { SnowService } from '../src/snow.js';
import { SCENE_ACTIONS, reportOutputs } from '../src/scenes.js';
import { NOW, fakeFetch, fixture } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declaredOutputs = (key) =>
  manifest.scene_actions.find((entry) => entry.key === key).outputs.map((output) => output.key);
const DEVICE = 'ext:test-integration:resort:bergfex-alpine-example';

function setup(answer = () => ({ body: fixture('bergfex-resort.html') })) {
  const gladys = createFakeGladys();
  // The scene actions run through the real SDK handlers, as Gladys calls them.
  const service = new SnowService(gladys, { fetchImpl: fakeFetch(answer), now: () => NOW });
  service.setConfig({ bergfex_resorts: 'alpine-example, small-hill' });
  for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
    gladys.onSceneAction(key, (fields) => handler(service, { fields }));
  }
  return { gladys, service };
}

test('get_snow_report reads the chosen resort and returns the declared outputs', async () => {
  const { gladys } = setup();
  const ack = await gladys.fake.sceneAction('get_snow_report', { resort: DEVICE });
  assert.equal(ack.success, true);
  assert.deepEqual(ack.data.outputs, {
    reachable: true,
    resort_name: 'Alpine Example - Sunny Valley',
    status: 'open',
    snow_mountain: 85,
    snow_valley: 30,
    new_snow: 20,
    lifts_open: 37,
    snow_condition: 'powder',
  });
  for (const key of Object.keys(ack.data.outputs)) {
    assert.ok(declaredOutputs('get_snow_report').includes(key), `output ${key} is declared`);
  }
  assert.equal(gladys.fake.lastState(`${DEVICE}:snow-mountain`), 85, 'the states follow');
  assert.deepEqual(gladys.fake.sceneEvents, [], 'a scene action never fires a trigger');
});

test('get_snow_report tells an unreachable source through its output', async () => {
  const { gladys } = setup(() => ({ status: 403, body: '' }));
  const ack = await gladys.fake.sceneAction('get_snow_report', { resort: DEVICE });
  assert.deepEqual(ack.data.outputs, { reachable: false });
});

test('get_snow_report fails on a resort no longer followed', async () => {
  const { gladys } = setup();
  const ack = await gladys.fake.sceneAction('get_snow_report', {
    resort: 'ext:test-integration:resort:bergfex-gone',
  });
  assert.equal(ack.success, false);
  assert.match(ack.error, /no longer followed/);
});

test('refresh_snow_reports counts the resorts read and failed', async () => {
  const { gladys } = setup((url) =>
    url.includes('small-hill') ? { status: 404 } : { body: fixture('bergfex-resort.html') },
  );
  const ack = await gladys.fake.sceneAction('refresh_snow_reports', {});
  assert.deepEqual(ack.data.outputs, { refreshed: 1, failed: 1 });
  for (const key of Object.keys(ack.data.outputs)) {
    assert.ok(declaredOutputs('refresh_snow_reports').includes(key));
  }
});

test('unknown values are left out of the outputs', () => {
  assert.deepEqual(reportOutputs(null, 'blocked'), { reachable: false });
});
