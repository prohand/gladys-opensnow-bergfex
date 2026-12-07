import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { NO_RESORT_MESSAGE, SnowService } from '../src/snow.js';
import {
  SNOW_REPORT_WIDGET,
  WIDGETS,
  formatReportTime,
  refreshWidgets,
  snowReportContent,
} from '../src/widgets.js';
import { NOW, fakeFetch, fixture } from './helpers.js';

const BERGFEX_DEVICE = 'ext:test-integration:resort:bergfex-alpine-example';
const OPENSNOW_DEVICE = 'ext:test-integration:resort:opensnow-example-peak';
const widget = WIDGETS[SNOW_REPORT_WIDGET];

function setup(answers = {}) {
  const gladys = createFakeGladys();
  const fetchImpl = fakeFetch((url) => {
    if (url.includes('bergfex')) {
      return answers.bergfex ?? { body: fixture('bergfex-resort.html') };
    }
    return answers.opensnow ?? { body: JSON.parse(fixture('opensnow-snow-report.json')) };
  });
  const service = new SnowService(gladys, { fetchImpl, now: () => NOW });
  service.setConfig({
    bergfex_resorts: 'alpine-example',
    opensnow_api_key: 'key',
    opensnow_resorts: 'example-peak',
  });
  gladys.onWidgetGet(SNOW_REPORT_WIDGET, (request) => widget.get(service, request));
  gladys.onWidgetAction(SNOW_REPORT_WIDGET, (actionKey, params, { settings }) =>
    widget.action(service, { actionKey, params, settings }),
  );
  return { gladys, service };
}

const ofType = (content, type) => content.components.filter((c) => c.type === type);

test('the widget shows the chosen resort, rendered exactly as sent', async () => {
  const { gladys, service } = setup();
  await service.refreshAll();
  const ack = await gladys.fake.widgetGet(SNOW_REPORT_WIDGET, {
    settings: { resort: BERGFEX_DEVICE },
  });
  assert.equal(ack.success, true);
  const content = ack.data.content;
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(ofType(content, 'text')[0].text, 'Alpine Example - Sunny Valley');
  assert.deepEqual(
    ofType(content, 'value').map((tile) => tile.value),
    [85, 30, 20, '37/38'],
  );
  const [status] = ofType(content, 'status');
  assert.equal(status.items[0].color, 'success', 'open resort');
  assert.ok(
    status.items.some((item) => item.value === '3/5'),
    'avalanche danger',
  );
  assert.ok(
    status.items.some((item) => item.value === '156/214 km'),
    'open pistes',
  );
  const link = ofType(content, 'button').find((button) => button.link);
  assert.equal(link.link.url, 'https://www.bergfex.com/alpine-example/schneebericht/');
});

test('the OpenSnow resort shows its open runs', async () => {
  const { service } = setup();
  await service.refreshAll();
  const content = snowReportContent(service, { settings: { resort: OPENSNOW_DEVICE } });
  assert.deepEqual(validateWidgetContent(content), []);
  const [status] = ofType(content, 'status');
  assert.ok(status.items.some((item) => item.value === '42/100'));
});

test('without a chosen resort the widget shows the first one', async () => {
  const { service } = setup();
  await service.refreshAll();
  const content = snowReportContent(service, { settings: {} });
  assert.equal(ofType(content, 'text')[0].text, 'Alpine Example - Sunny Valley');
});

test('a resort never read and a failing source still give a valid content', async () => {
  const { service } = setup({ bergfex: { status: 403, body: '' } });
  const before = snowReportContent(service, { settings: { resort: BERGFEX_DEVICE } });
  assert.deepEqual(validateWidgetContent(before), []);
  await service.refreshAll();
  const content = snowReportContent(service, { settings: { resort: BERGFEX_DEVICE } });
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(ofType(content, 'text')[0].text, 'Alpine Example', 'named after its id');
  const [status] = ofType(content, 'status');
  assert.equal(status.items.at(-1).color, 'warning');
});

test('without any resort the widget says how to add one', () => {
  const gladys = createFakeGladys();
  const service = new SnowService(gladys);
  service.setConfig({});
  const content = snowReportContent(service, {});
  assert.deepEqual(validateWidgetContent(content), []);
  assert.deepEqual(content.components[0].text, NO_RESORT_MESSAGE);
});

test('the refresh button reads every resort and answers a short toast', async () => {
  const { gladys } = setup();
  const content = (await gladys.fake.widgetGet(SNOW_REPORT_WIDGET)).data.content;
  const button = ofType(content, 'button').find((b) => b.action);
  const ack = await gladys.fake.widgetAction(SNOW_REPORT_WIDGET, button.action.key, {}, {});
  assert.equal(ack.success, true);
  assert.equal(ack.data.message.en, 'Snow reports refreshed: 2/2.');
  for (const text of Object.values(ack.data.message)) {
    assert.ok(text.length <= 200);
  }
  assert.deepEqual(gladys.fake.sceneEvents, []);
});

test('an unknown widget action fails, so the user sees the error', async () => {
  const { gladys } = setup();
  const ack = await gladys.fake.widgetAction(SNOW_REPORT_WIDGET, 'unknown', {}, {});
  assert.equal(ack.success, false);
  assert.match(ack.error, /Unknown widget action/);
});

test('report times are written in the viewer language', () => {
  assert.equal(formatReportTime('2026-12-07T08:15', 'fr'), '07/12/2026 08:15');
  assert.equal(formatReportTime('not a date', 'en'), 'not a date');
});

test('refreshWidgets nudges every widget', () => {
  const gladys = createFakeGladys();
  refreshWidgets(gladys);
  assert.deepEqual(gladys.fake.widgetRefreshes, Object.keys(WIDGETS));
});
