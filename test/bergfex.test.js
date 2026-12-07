import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  avalancheLevelFrom,
  bergfexUrl,
  fetchBergfexReport,
  parseBergfexReport,
  parseReportTime,
} from '../src/providers/bergfex.js';
import { ERROR_CODES, USER_AGENT } from '../src/providers/http.js';
import { RESORT_STATUS } from '../src/providers/report.js';
import { NOW, fakeFetch, fixture } from './helpers.js';

test('a bergfex resort page is read into a full report', () => {
  const report = parseBergfexReport(fixture('bergfex-resort.html'), { id: 'alpine', now: NOW });
  assert.deepEqual(report, {
    name: 'Alpine Example - Sunny Valley',
    status: RESORT_STATUS.OPEN,
    snowMountain: 85,
    snowValley: 30,
    newSnow: 20,
    liftsOpen: 37,
    liftsTotal: 38,
    slopesOpenKm: 156,
    slopesTotalKm: 214,
    runsOpen: null,
    runsTotal: null,
    snowCondition: 'powder',
    slopeCondition: 'good',
    lastSnowfall: 'Today',
    avalancheLevel: 3,
    updatedAt: '2026-12-07T08:15',
    url: 'https://www.bergfex.com/alpine/schneebericht/',
  });
});

test('a closed resort reads as closed, with unknown values left null', () => {
  const report = parseBergfexReport(fixture('bergfex-closed.html'), { id: 'small', now: NOW });
  assert.equal(report.name, 'Small Hill & Co', 'HTML entities are decoded');
  assert.equal(report.status, RESORT_STATUS.CLOSED);
  assert.equal(report.snowValley, null, '"-" is unknown, not zero');
  assert.equal(report.snowMountain, null);
  assert.equal(report.newSnow, null);
  assert.equal(report.snowCondition, null, '"no info" is unknown');
  assert.equal(report.avalancheLevel, null);
  assert.equal(report.liftsOpen, 0);
  assert.equal(report.liftsTotal, 12);
  assert.equal(report.slopesOpenKm, null, 'pistes counted, not in km');
  assert.equal(report.updatedAt, '2025-12-18T09:47');
});

test('a page without a snow report is refused', () => {
  assert.throws(
    () => parseBergfexReport('<html><h1>Oops</h1></html>', { id: 'x' }),
    (err) => err.code === ERROR_CODES.NO_REPORT,
  );
});

test('report times are read in the resort time zone', () => {
  assert.equal(parseReportTime('Today, 21:05', NOW), '2026-12-07T21:05');
  assert.equal(parseReportTime('Yesterday, 9:47', NOW), '2026-12-06T09:47');
  assert.equal(parseReportTime('Fri, 04.12., 09:33', NOW), '2026-12-04T09:33');
  assert.equal(parseReportTime('28.12., 09:33', NOW), '2025-12-28T09:33', 'last year');
  assert.equal(parseReportTime('05.11.2025, 14:40', NOW), '2025-11-05T14:40');
  assert.equal(parseReportTime('12/18/2025, 08:00', NOW), '2025-12-18T08:00');
  assert.equal(parseReportTime('Today', NOW), null, 'no time, no date');
  // Late evening UTC is already tomorrow in Vienna.
  assert.equal(
    parseReportTime('Today, 00:30', new Date('2026-12-07T23:45:00Z')),
    '2026-12-08T00:30',
  );
});

test('the avalanche danger words map to the European scale', () => {
  assert.equal(avalancheLevelFrom('low'), 1);
  assert.equal(avalancheLevelFrom('moderate'), 2);
  assert.equal(avalancheLevelFrom('considerable'), 3);
  assert.equal(avalancheLevelFrom('high'), 4);
  assert.equal(avalancheLevelFrom('very high'), 5);
  assert.equal(avalancheLevelFrom('level 2'), 2);
  assert.equal(avalancheLevelFrom(null), null);
});

test('the report is fetched from the English resort page, with an honest client name', async () => {
  const fetchImpl = fakeFetch(() => ({ body: fixture('bergfex-resort.html') }));
  const report = await fetchBergfexReport('alpine', { fetchImpl, now: NOW });
  assert.equal(report.snowMountain, 85);
  assert.equal(fetchImpl.calls[0].url, bergfexUrl('alpine'));
  assert.equal(fetchImpl.calls[0].url, 'https://www.bergfex.com/alpine/schneebericht/');
  assert.equal(fetchImpl.calls[0].options.headers['User-Agent'], USER_AGENT);
});

test('the source errors are told apart', async () => {
  const cases = [
    [{ status: 403, body: '<title>Just a moment...</title>' }, ERROR_CODES.BLOCKED],
    [{ status: 429, body: '' }, ERROR_CODES.BLOCKED],
    [{ status: 404, body: '' }, ERROR_CODES.NOT_FOUND],
    [{ status: 503, body: '' }, ERROR_CODES.UNAVAILABLE],
  ];
  for (const [answer, code] of cases) {
    await assert.rejects(
      fetchBergfexReport('alpine', { fetchImpl: fakeFetch(() => answer) }),
      (err) => err.code === code,
      `HTTP ${answer.status} → ${code}`,
    );
  }
  await assert.rejects(
    fetchBergfexReport('alpine', {
      fetchImpl: fakeFetch(() => {
        throw new Error('getaddrinfo ENOTFOUND');
      }),
    }),
    (err) => err.code === ERROR_CODES.UNAVAILABLE,
  );
});
