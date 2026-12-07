import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  fetchOpenSnowReport,
  opensnowApiUrl,
  parseOpenSnowReport,
} from '../src/providers/opensnow.js';
import { ERROR_CODES, redact } from '../src/providers/http.js';
import { RESORT_STATUS } from '../src/providers/report.js';
import { fakeFetch, fixture } from './helpers.js';

const body = () => JSON.parse(fixture('opensnow-snow-report.json'));

test('an OpenSnow snow report is read into a report, in metric units', () => {
  const report = parseOpenSnowReport(body(), { id: 'example-peak' });
  assert.deepEqual(report, {
    name: 'Example Peak',
    status: RESORT_STATUS.OPEN,
    snowMountain: 140,
    snowValley: 95,
    newSnow: 15,
    liftsOpen: 8,
    liftsTotal: 10,
    slopesOpenKm: null,
    slopesTotalKm: null,
    runsOpen: 42,
    runsTotal: 100,
    snowCondition: 'Packed Powder',
    slopeCondition: null,
    lastSnowfall: null,
    avalancheLevel: null,
    updatedAt: '2026-12-07T13:45:00Z',
    url: 'https://opensnow.com/location/example-peak/snow-report',
  });
});

test('a single base depth stands for both ends of the resort', () => {
  const answer = body();
  delete answer.snow_report.base_depth_min;
  delete answer.snow_report.base_depth_max;
  const report = parseOpenSnowReport(answer, { id: 'example-peak' });
  assert.equal(report.snowMountain, 120);
  assert.equal(report.snowValley, 120);
});

test('the OpenSnow statuses map to open, closed or unknown', () => {
  const statusOf = (display, liftsOpen = 0) => {
    const answer = body();
    answer.snow_report.status_display = display;
    answer.snow_report.lifts_open = liftsOpen;
    return parseOpenSnowReport(answer, { id: 'x' }).status;
  };
  assert.equal(statusOf('Open'), RESORT_STATUS.OPEN);
  assert.equal(statusOf('Temporarily Closed', 3), RESORT_STATUS.CLOSED);
  assert.equal(statusOf('Summer Operations', 3), RESORT_STATUS.CLOSED);
  assert.equal(statusOf('Not Available', 0), RESORT_STATUS.CLOSED, 'the lifts tell');
  assert.equal(statusOf('Not Available', null), RESORT_STATUS.UNKNOWN);
});

test('a resort without a snow report is refused', () => {
  assert.throws(
    () => parseOpenSnowReport({ name: 'Alta', snow_report: null }, { id: 'alta' }),
    (err) => err.code === ERROR_CODES.NO_REPORT,
  );
});

test('the API is called in metric units, and the key never reaches the logs', async () => {
  const fetchImpl = fakeFetch(() => ({ body: body() }));
  await fetchOpenSnowReport('example-peak', { apiKey: 'SECRET', fetchImpl });
  const url = new URL(fetchImpl.calls[0].url);
  assert.equal(url.origin + url.pathname, 'https://api.opensnow.com/snow-report/example-peak');
  assert.equal(url.searchParams.get('v'), '1');
  assert.equal(url.searchParams.get('units'), 'metric');
  assert.equal(url.searchParams.get('api_key'), 'SECRET');
  assert.ok(!redact(opensnowApiUrl('alta', 'SECRET')).includes('SECRET'));

  await assert.rejects(
    fetchOpenSnowReport('example-peak', {
      apiKey: 'SECRET',
      fetchImpl: fakeFetch(() => ({ status: 500 })),
    }),
    (err) => err.code === ERROR_CODES.UNAVAILABLE && !err.message.includes('SECRET'),
  );
});

test('the API errors are told apart', async () => {
  const cases = [
    [401, ERROR_CODES.UNAUTHORIZED],
    [403, ERROR_CODES.UNAUTHORIZED],
    [404, ERROR_CODES.NOT_FOUND],
    [429, ERROR_CODES.BLOCKED],
    [502, ERROR_CODES.UNAVAILABLE],
  ];
  for (const [status, code] of cases) {
    await assert.rejects(
      fetchOpenSnowReport('alta', { apiKey: 'k', fetchImpl: fakeFetch(() => ({ status })) }),
      (err) => err.code === code,
      `HTTP ${status} → ${code}`,
    );
  }
  await assert.rejects(
    fetchOpenSnowReport('alta', { apiKey: '', fetchImpl: fakeFetch(() => ({ body: body() })) }),
    (err) => err.code === ERROR_CODES.UNAUTHORIZED,
    'no key, no request',
  );
  await assert.rejects(
    fetchOpenSnowReport('alta', {
      apiKey: 'k',
      fetchImpl: fakeFetch(() => ({ body: 'not json' })),
    }),
    (err) => err.code === ERROR_CODES.UNAVAILABLE,
  );
});
