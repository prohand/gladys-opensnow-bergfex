import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CONFIG,
  MAX_UPDATE_INTERVAL,
  MIN_UPDATE_INTERVAL,
  normalizeConfig,
} from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig keeps user values over the defaults, trimmed', () => {
  const config = normalizeConfig({
    bergfex_resorts: ' tignes ',
    opensnow_api_key: ' key ',
    opensnow_resorts: 'alta',
    update_interval: 60,
  });
  assert.equal(config.bergfex_resorts, 'tignes');
  assert.equal(config.opensnow_api_key, 'key');
  assert.equal(config.opensnow_resorts, 'alta');
  assert.equal(config.update_interval, 60);
});

test('normalizeConfig coerces the interval sent as a string and keeps it in bounds', () => {
  assert.equal(normalizeConfig({ update_interval: '45' }).update_interval, 45);
  assert.equal(normalizeConfig({ update_interval: 1 }).update_interval, MIN_UPDATE_INTERVAL);
  assert.equal(normalizeConfig({ update_interval: 99999 }).update_interval, MAX_UPDATE_INTERVAL);
  assert.equal(
    normalizeConfig({ update_interval: 'often' }).update_interval,
    DEFAULT_CONFIG.update_interval,
  );
});

test('normalizeConfig turns missing or non-text values into empty texts', () => {
  const config = normalizeConfig({ bergfex_resorts: null, opensnow_api_key: 42 });
  assert.equal(config.bergfex_resorts, '');
  assert.equal(config.opensnow_api_key, '');
});
