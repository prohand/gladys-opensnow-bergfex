import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ACTIONS, checkMessage } from '../src/actions.js';
import { NO_RESORT_MESSAGE, SnowService } from '../src/snow.js';
import { NOW, fakeFetch, fixture } from './helpers.js';

function setup(config) {
  const gladys = createFakeGladys();
  const fetchImpl = fakeFetch((url) =>
    url.includes('missing') ? { status: 404 } : { body: fixture('bergfex-resort.html') },
  );
  const service = new SnowService(gladys, { fetchImpl, now: () => NOW });
  service.setConfig(config);
  gladys.onAction('check_resorts', (fields) => ACTIONS.check_resorts(service, { fields }));
  return { gladys };
}

test('check_resorts reads every resort and says how it went, in four languages', async () => {
  const { gladys } = setup({ bergfex_resorts: 'alpine-example, missing, bad entry!' });
  const ack = await gladys.fake.action('check_resorts', {});
  assert.equal(ack.success, true);
  assert.equal(
    ack.data.message.en,
    [
      '1 of 2 resort(s) read.',
      'Alpine Example - Sunny Valley: OK',
      'Missing: Resort not found: check its identifier.',
      'Not understood: bad entry!',
    ].join('\n'),
  );
  assert.deepEqual(Object.keys(ack.data.message), ['en', 'fr', 'de', 'es']);
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('check_resorts without any resort says how to add one', () => {
  assert.deepEqual(checkMessage([], []), NO_RESORT_MESSAGE);
});
