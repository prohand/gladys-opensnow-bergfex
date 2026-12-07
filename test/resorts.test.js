import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SOURCES,
  bergfexIdFrom,
  nameFromId,
  opensnowIdFrom,
  resortKey,
  resortsFromConfig,
} from '../src/resorts.js';
import { normalizeConfig } from '../src/config.js';

test('a bergfex resort is accepted as a path or an address', () => {
  assert.equal(bergfexIdFrom('serfaus-fiss-ladis'), 'serfaus-fiss-ladis');
  assert.equal(bergfexIdFrom(' /Les-Saisies/ '), 'les-saisies');
  assert.equal(
    bergfexIdFrom('https://www.bergfex.com/serfaus-fiss-ladis/schneebericht/'),
    'serfaus-fiss-ladis',
  );
  assert.equal(bergfexIdFrom('https://www.bergfex.fr/tignes/'), 'tignes');
  assert.equal(bergfexIdFrom('https://example.com/tignes/'), null, 'another site');
  assert.equal(bergfexIdFrom('tignes?x=1'), null);
  assert.equal(bergfexIdFrom(''), null);
});

test('an OpenSnow resort is accepted as a slug, an id or an address', () => {
  assert.equal(opensnowIdFrom('Alta'), 'alta');
  assert.equal(opensnowIdFrom('42'), '42');
  assert.equal(opensnowIdFrom('https://opensnow.com/location/alta/snow-report'), 'alta');
  assert.equal(opensnowIdFrom('alta ski'), null);
});

test('the configured resorts are listed once, in order, with the invalid entries', () => {
  const { resorts, invalid } = resortsFromConfig(
    normalizeConfig({
      bergfex_resorts: 'tignes, serfaus-fiss-ladis;\nTignes, not valid!',
      opensnow_api_key: 'key',
      opensnow_resorts: 'alta, tignes',
    }),
  );
  assert.deepEqual(resorts, [
    { source: SOURCES.BERGFEX, id: 'tignes' },
    { source: SOURCES.BERGFEX, id: 'serfaus-fiss-ladis' },
    { source: SOURCES.OPENSNOW, id: 'alta' },
    { source: SOURCES.OPENSNOW, id: 'tignes' },
  ]);
  assert.deepEqual(invalid, ['not valid!']);
});

test('the OpenSnow resorts are skipped without an API key', () => {
  const { resorts } = resortsFromConfig(normalizeConfig({ opensnow_resorts: 'alta' }));
  assert.deepEqual(resorts, []);
});

test('resort keys tell the sources apart, names are readable', () => {
  assert.equal(resortKey({ source: SOURCES.BERGFEX, id: 'tignes' }), 'bergfex-tignes');
  assert.equal(resortKey({ source: SOURCES.OPENSNOW, id: 'tignes' }), 'opensnow-tignes');
  assert.equal(nameFromId('les-saisies'), 'Les Saisies');
});
