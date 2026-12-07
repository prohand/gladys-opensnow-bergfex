import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { NO_RESORT_MESSAGE, SnowService } from '../src/snow.js';
import { TRIGGERS } from '../src/events.js';
import { ERROR_MESSAGES } from '../src/providers/http.js';
import { NOW, fakeFetch, fixture } from './helpers.js';

const CONFIG = {
  bergfex_resorts: 'alpine-example',
  opensnow_api_key: 'SECRET',
  opensnow_resorts: 'example-peak',
  update_interval: 30,
};
const BERGFEX_DEVICE = 'ext:test-integration:resort:bergfex-alpine-example';
const OPENSNOW_DEVICE = 'ext:test-integration:resort:opensnow-example-peak';

// A world where both sources answer with the fixtures; `answers` overrides one.
function world(answers = {}) {
  return fakeFetch((url) => {
    if (url.startsWith('https://www.bergfex.com/')) {
      return answers.bergfex ?? { body: fixture('bergfex-resort.html') };
    }
    return answers.opensnow ?? { body: JSON.parse(fixture('opensnow-snow-report.json')) };
  });
}

function setup({ config = CONFIG, fetchImpl = world() } = {}) {
  const gladys = createFakeGladys({ config });
  let refreshed = 0;
  const service = new SnowService(gladys, {
    fetchImpl,
    now: () => NOW,
    onRefreshed: () => {
      refreshed += 1;
    },
  });
  service.setConfig(config);
  return { gladys, service, refreshedCount: () => refreshed };
}

test('a refresh publishes the states of every resort and reports the connection', async () => {
  const { gladys, service, refreshedCount } = setup();
  const results = await service.refreshAll();
  assert.equal(results.length, 2);
  assert.equal(gladys.fake.lastState(`${BERGFEX_DEVICE}:snow-mountain`), 85);
  assert.equal(gladys.fake.lastState(`${OPENSNOW_DEVICE}:snow-mountain`), 140);
  assert.equal(gladys.fake.lastState(`${OPENSNOW_DEVICE}:runs-open`), 42);
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
  assert.equal(refreshedCount(), 1, 'the widget is nudged');
  // The real names were learned: the discovery list is re-published with them.
  assert.deepEqual(
    gladys.fake.discoveredDevices.map((device) => device.name),
    ['Alpine Example - Sunny Valley', 'Example Peak'],
  );
  assert.deepEqual(gladys.fake.sceneEvents, [], 'nothing to compare the first reading with');
});

test('an unchanged report publishes no state again', async () => {
  const { gladys, service } = setup();
  await service.refreshAll();
  const published = gladys.fake.states.length;
  await service.refreshAll();
  assert.equal(gladys.fake.states.length, published);
});

test('the scheduled refresh fires the events of what changed', async () => {
  let page = fixture('bergfex-resort.html');
  const { gladys, service } = setup({
    config: { bergfex_resorts: 'alpine-example' },
    fetchImpl: fakeFetch(() => ({ body: page })),
  });
  await service.refreshAll();
  page = page.replaceAll('Today, 08:15', 'Today, 16:00').replace('new: 20 cm', 'new: 35 cm');
  await service.refreshAll();
  assert.deepEqual(
    gladys.fake.sceneEvents.map((event) => event.key),
    [TRIGGERS.REPORT_UPDATED, TRIGGERS.FRESH_SNOW],
  );
  assert.equal(gladys.fake.sceneEvents[1].data.resort, BERGFEX_DEVICE);
  assert.equal(gladys.fake.sceneEvents[1].data.new_snow, 35);
});

test('a refresh asked by a user or a scene fires no event, the next scheduled one does', async () => {
  let newSnow = '20';
  const { gladys, service } = setup({
    config: { bergfex_resorts: 'alpine-example' },
    fetchImpl: fakeFetch(() => ({
      body: fixture('bergfex-resort.html').replace('new: 20 cm', `new: ${newSnow} cm`),
    })),
  });
  await service.refreshAll();
  newSnow = '40';
  await service.refreshAll({ emitEvents: false });
  assert.equal(gladys.fake.lastState(`${BERGFEX_DEVICE}:new-snow`), 40, 'states are published');
  assert.deepEqual(gladys.fake.sceneEvents, []);
  await service.refreshAll();
  assert.deepEqual(
    gladys.fake.sceneEvents.map((event) => event.key),
    [TRIGGERS.FRESH_SNOW],
  );
});

test('a failing resort keeps its last report and fires resort_unreachable once', async () => {
  let blocked = false;
  const { gladys, service } = setup({
    config: { bergfex_resorts: 'alpine-example' },
    fetchImpl: fakeFetch(() =>
      blocked
        ? { status: 403, body: 'Just a moment...' }
        : { body: fixture('bergfex-resort.html') },
    ),
  });
  await service.refreshAll();
  blocked = true;
  const [result] = await service.refreshAll();
  assert.equal(result.error, 'blocked');
  assert.equal(result.report.snowMountain, 85, 'the last good report is kept');
  await service.refreshAll();
  assert.deepEqual(
    gladys.fake.sceneEvents.map((event) => event.key),
    [TRIGGERS.UNREACHABLE],
  );
  assert.deepEqual(gladys.fake.connectionStatus, {
    connected: false,
    message: ERROR_MESSAGES.blocked,
  });
});

test('one failing source among several keeps the integration connected', async () => {
  const { gladys, service } = setup({ fetchImpl: world({ opensnow: { status: 401 } }) });
  const results = await service.refreshAll();
  assert.deepEqual(
    results.map((result) => result.error),
    [null, 'unauthorized'],
  );
  assert.deepEqual(gladys.fake.connectionStatus, { connected: true });
});

test('without any resort the user is told to add one', async () => {
  const { gladys, service } = setup({ config: {} });
  assert.deepEqual(await service.refreshAll(), []);
  assert.deepEqual(gladys.fake.connectionStatus, { connected: false, message: NO_RESORT_MESSAGE });
});

test('a resort removed from the configuration is forgotten', async () => {
  const { service } = setup();
  await service.refreshAll();
  service.setConfig({ bergfex_resorts: 'alpine-example' });
  assert.equal(service.resorts.length, 1);
  assert.deepEqual([...service.outcomes.keys()], [BERGFEX_DEVICE]);
});

test('two refreshes asked at once share one round of requests', async () => {
  const fetchImpl = world();
  const { service } = setup({ fetchImpl });
  await Promise.all([service.refreshAll(), service.refreshAll()]);
  assert.equal(fetchImpl.calls.length, 2, 'one request per resort');
});

test('a device created by the user gets the cached states at once', async () => {
  const { gladys, service } = setup();
  await service.refreshAll();
  // Gladys forgets nothing here, but the SDK drops its memory of the device
  // when it is created: the states must be sent again.
  gladys.forgetPublishedStates(BERGFEX_DEVICE);
  const before = gladys.fake.states.length;
  await service.republishDevice(BERGFEX_DEVICE);
  assert.ok(gladys.fake.states.length > before);
  await service.republishDevice('ext:test-integration:resort:unknown');
});

test('the loop refreshes at the configured interval and stops', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval'] });
  const fetchImpl = world();
  const { service } = setup({ fetchImpl });
  await service.start();
  assert.equal(fetchImpl.calls.length, 2, 'a refresh at start');
  t.mock.timers.tick(29 * 60_000);
  assert.equal(fetchImpl.calls.length, 2);
  t.mock.timers.tick(60_000);
  await service.running;
  assert.equal(fetchImpl.calls.length, 4, 'then every 30 minutes');
  service.stop();
  t.mock.timers.tick(60 * 60_000);
  assert.equal(fetchImpl.calls.length, 4);
});
