import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { TRIGGERS, sceneEventsBetween } from '../src/events.js';
import { emptyReport, RESORT_STATUS } from '../src/providers/report.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const DEVICE = 'ext:test-integration:resort:bergfex-tignes';

const report = (values = {}) => ({
  ...emptyReport('Tignes', 'https://www.bergfex.com/tignes/schneebericht/'),
  status: RESORT_STATUS.OPEN,
  snowMountain: 100,
  snowValley: 40,
  newSnow: 0,
  liftsOpen: 30,
  liftsTotal: 40,
  updatedAt: '2026-12-07T08:00',
  ...values,
});
const ok = (values) => ({ report: report(values), error: null });
const keys = (events) => events.map((event) => event.key);

test('the first reading after a start fires nothing', () => {
  assert.deepEqual(sceneEventsBetween(DEVICE, undefined, ok({ newSnow: 30 })), []);
});

test('the same report again fires nothing', () => {
  assert.deepEqual(sceneEventsBetween(DEVICE, ok(), ok()), []);
});

test('a new report fires snow_report_updated with its values', () => {
  const events = sceneEventsBetween(DEVICE, ok(), ok({ updatedAt: '2026-12-08T08:00' }));
  assert.deepEqual(events, [
    {
      key: TRIGGERS.REPORT_UPDATED,
      data: {
        resort: DEVICE,
        resort_name: 'Tignes',
        status: 'open',
        snow_mountain: 100,
        snow_valley: 40,
        new_snow: 0,
        lifts_open: 30,
      },
    },
  ]);
});

test('fresh snow fires fresh_snow, once', () => {
  const before = ok();
  const after = ok({ newSnow: 25, snowMountain: 125, updatedAt: '2026-12-08T08:00' });
  const events = sceneEventsBetween(DEVICE, before, after);
  assert.deepEqual(keys(events), [TRIGGERS.REPORT_UPDATED, TRIGGERS.FRESH_SNOW]);
  assert.deepEqual(events[1].data, {
    resort: DEVICE,
    resort_name: 'Tignes',
    new_snow: 25,
    snow_mountain: 125,
    snow_valley: 40,
  });
  assert.deepEqual(sceneEventsBetween(DEVICE, after, after), [], 'not again on the same report');
  // The fresh snow of the report changed without a new report time.
  assert.deepEqual(
    keys(sceneEventsBetween(DEVICE, after, ok({ newSnow: 30, updatedAt: after.report.updatedAt }))),
    [TRIGGERS.FRESH_SNOW],
  );
});

test('a resort opening or closing fires resort_status_changed', () => {
  const closed = ok({ status: RESORT_STATUS.CLOSED, liftsOpen: 0 });
  const opened = sceneEventsBetween(DEVICE, closed, ok());
  assert.deepEqual(opened, [
    {
      key: TRIGGERS.STATUS_CHANGED,
      data: { resort: DEVICE, resort_name: 'Tignes', status: 'open', lifts_open: 30 },
    },
  ]);
  assert.deepEqual(keys(sceneEventsBetween(DEVICE, ok(), closed)), [TRIGGERS.STATUS_CHANGED]);
  // An unknown status is no transition.
  const unknown = ok({ status: RESORT_STATUS.UNKNOWN });
  assert.deepEqual(sceneEventsBetween(DEVICE, unknown, ok()), []);
});

test('a failing source fires resort_unreachable once, then nothing until it recovers', () => {
  const failed = { report: report(), error: 'blocked' };
  assert.deepEqual(sceneEventsBetween(DEVICE, ok(), failed), [
    {
      key: TRIGGERS.UNREACHABLE,
      data: { resort: DEVICE, reason: 'blocked', resort_name: 'Tignes' },
    },
  ]);
  assert.deepEqual(sceneEventsBetween(DEVICE, failed, failed), []);
  assert.deepEqual(sceneEventsBetween(DEVICE, failed, ok()), [], 'recovered, same report');
});

test('every event only carries keys its trigger declares, as primitives', () => {
  const samples = [
    ...sceneEventsBetween(DEVICE, ok(), ok({ newSnow: 10, updatedAt: '2026-12-08T08:00' })),
    ...sceneEventsBetween(DEVICE, ok({ status: RESORT_STATUS.CLOSED }), ok()),
    ...sceneEventsBetween(DEVICE, ok(), { report: report(), error: 'not_found' }),
  ];
  assert.deepEqual(new Set(keys(samples)), new Set(Object.values(TRIGGERS)));
  for (const { key, data } of samples) {
    const trigger = manifest.scene_triggers.find((entry) => entry.key === key);
    assert.ok(trigger, `${key} is declared`);
    const declared = [...trigger.fields, ...trigger.variables].map((entry) => entry.key);
    for (const [name, value] of Object.entries(data)) {
      assert.ok(declared.includes(name), `${key}: data.${name} is not declared`);
      assert.ok(value === null || typeof value !== 'object', `${key}: data.${name} is flat`);
    }
    // The filter values must be among the declared options.
    for (const field of trigger.fields.filter((entry) => entry.options)) {
      assert.ok(
        field.options.some((option) => option.value === data[field.key]),
        `${key}: data.${field.key} "${data[field.key]}" is one of the filter options`,
      );
    }
  }
});
