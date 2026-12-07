// Shared test helpers: fixtures and a fetch stand-in. Tests never touch the
// network: every source answer comes from test/fixtures/.

import { readFileSync } from 'node:fs';

export const fixture = (name) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8');

/**
 * A fetch stand-in answering from a table: `routes(url)` returns
 * `{ status?, body }` (a string, or an object sent as JSON), or throws to
 * simulate a network error. Every requested URL is recorded in `calls`.
 */
export function fakeFetch(routes) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    calls.push({ url: String(url), options });
    const { status = 200, body = '' } = await routes(String(url));
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    return new Response(text, { status });
  };
  fetchImpl.calls = calls;
  return fetchImpl;
}

// A fixed instant: 2026-12-07 10:00 in Vienna.
export const NOW = new Date('2026-12-07T09:00:00Z');
