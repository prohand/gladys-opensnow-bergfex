// -----------------------------------------------------------------------------
// The snow service: follows the configured resorts, refreshes their reports
// on a timer and publishes everything Gladys needs.
//
// Each refresh of a resort:
//   1. fetches its report from its source (src/providers/);
//   2. publishes the changed feature states (publishChangedStates);
//   3. fires the scene events of what changed since the last scheduled
//      refresh (src/events.js);
// then the dashboard widget is nudged and the connection status updated.
//
// The refresh is driven by our own timer rather than by Gladys polling: the
// user's interval is 15 minutes at least, and Gladys polls at most once a
// minute (see "Polling devices" in the SDK README).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { buildDiscoveredDevices, findResortByExternalId } from './devices/index.js';
import { resortIds, resortStates } from './devices/resort.js';
import { sceneEventsBetween } from './events.js';
import { fetchReport } from './providers/index.js';
import { ERROR_CODES, ERROR_MESSAGES } from './providers/http.js';
import { resortsFromConfig } from './resorts.js';
import { normalizeConfig } from './config.js';

const logger = createLogger({ name: 'snow' });

// Re-send an unchanged value this often, so a stable snow depth stays
// recently dated in Gladys.
const STATE_HEARTBEAT_MS = 6 * 60 * 60 * 1000;

export const NO_RESORT_MESSAGE = {
  en: 'No resort to follow: add one in the configuration.',
  fr: 'Aucune station à suivre : ajoutez-en une dans la configuration.',
  de: 'Kein Skigebiet zu verfolgen: fügen Sie eines in der Konfiguration hinzu.',
  es: 'Ninguna estación que seguir: añada una en la configuración.',
};

export class SnowService {
  /**
   * @param {object} gladys SDK client
   * @param {{ fetchImpl?: typeof fetch, now?: () => Date, onRefreshed?: () => void }} [options]
   */
  constructor(gladys, { fetchImpl, now = () => new Date(), onRefreshed = () => {} } = {}) {
    this.gladys = gladys;
    this.fetchImpl = fetchImpl;
    this.now = now;
    this.onRefreshed = onRefreshed;
    this.config = normalizeConfig();
    this.resorts = [];
    this.invalid = [];
    // Last outcome of every resort, by device external id: what the widget,
    // the scene actions and the next refresh read.
    this.outcomes = new Map();
    // Outcome of the last SCHEDULED refresh: the reference the scene events
    // are computed against (see refreshAll's `emitEvents`).
    this.baselines = new Map();
    this.timer = null;
    this.running = null;
  }

  /** Apply a (new) configuration: the resorts to follow, the interval. */
  setConfig(rawConfig) {
    this.config = normalizeConfig(rawConfig);
    ({ resorts: this.resorts, invalid: this.invalid } = resortsFromConfig(this.config));
    // Forget the resorts the user stopped following.
    const kept = new Set(this.resorts.map((resort) => this.deviceId(resort)));
    for (const map of [this.outcomes, this.baselines]) {
      for (const id of map.keys()) {
        if (!kept.has(id)) {
          map.delete(id);
        }
      }
    }
    if (this.invalid.length > 0) {
      logger.warn(`Ignored resort entries: ${this.invalid.join(', ')}`);
    }
  }

  deviceId(resort) {
    return resortIds(this.gladys, resort).device;
  }

  /** Last good report of every resort, by device external id. */
  reports() {
    const reports = new Map();
    for (const [id, outcome] of this.outcomes) {
      if (outcome.report) {
        reports.set(id, outcome.report);
      }
    }
    return reports;
  }

  findResort(deviceExternalId) {
    return findResortByExternalId(this.gladys, this.resorts, deviceExternalId);
  }

  outcomeOf(resort) {
    return this.outcomes.get(this.deviceId(resort));
  }

  /** Publish one device per followed resort to the Discovery screen. */
  async publishDevices() {
    await this.gladys.publishDiscoveredDevices(
      buildDiscoveredDevices(this.gladys, this.resorts, this.reports()),
    );
  }

  /**
   * Refresh ONE resort: fetch, publish its states, record the outcome.
   * Never throws: a failure is recorded in the outcome (`error` code).
   * @returns {Promise<{ resort, report, error, events }>}
   */
  async refreshResort(resort, { emitEvents = true } = {}) {
    const device = this.deviceId(resort);
    const previous = this.outcomes.get(device);
    let outcome;
    try {
      const report = await fetchReport(resort, this.config, {
        fetchImpl: this.fetchImpl,
        now: this.now(),
      });
      outcome = { report, error: null, checkedAt: this.now().toISOString() };
    } catch (err) {
      const code = err.code ?? ERROR_CODES.UNAVAILABLE;
      logger.warn(`Snow report of ${resort.source}/${resort.id} failed: ${err.message}`);
      // Keep the last good report: the widget and the actions still show it.
      outcome = {
        report: previous?.report ?? null,
        error: code,
        checkedAt: this.now().toISOString(),
      };
    }
    this.outcomes.set(device, outcome);

    if (!outcome.error) {
      await this.publishStates(resort, outcome.report);
    }

    let events = [];
    if (emitEvents) {
      events = sceneEventsBetween(device, this.baselines.get(device), outcome);
      this.baselines.set(device, outcome);
      for (const event of events) {
        try {
          await this.gladys.publishSceneEvent(event.key, event.data);
        } catch (err) {
          logger.error(`Scene event ${event.key} not published`, err);
        }
      }
    }
    return { resort, report: outcome.report, error: outcome.error, events };
  }

  async publishStates(resort, report) {
    const states = resortStates(this.gladys, resort, report);
    if (states.length === 0) {
      return;
    }
    try {
      await this.gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
    } catch (err) {
      // Retried by the next refresh: publishChangedStates remembers only
      // what Gladys accepted.
      logger.error(`States of ${resort.source}/${resort.id} not published`, err);
    }
  }

  /** Re-publish the cached states of a device the user just created. */
  async republishDevice(deviceExternalId) {
    const resort = this.findResort(deviceExternalId);
    const report = resort && this.outcomeOf(resort)?.report;
    if (report) {
      await this.publishStates(resort, report);
    }
  }

  /**
   * Refresh every followed resort, one after the other (polite to the
   * sources). `emitEvents: false` is for the refreshes a user or a scene
   * asks for: they publish the states but fire no scene event — a scene
   * action must never fire a trigger (it could loop) — and leave the event
   * reference untouched, so the next scheduled refresh still fires them.
   * @returns {Promise<Array<{ resort, report, error, events }>>}
   */
  refreshAll({ emitEvents = true } = {}) {
    if (!this.running) {
      this.running = this.runRefreshAll(emitEvents).finally(() => {
        this.running = null;
      });
    }
    return this.running;
  }

  async runRefreshAll(emitEvents) {
    const namesBefore = this.reports();
    const results = [];
    for (const resort of this.resorts) {
      results.push(await this.refreshResort(resort, { emitEvents }));
    }
    // A resort read for the first time brings its real name: re-publish the
    // discovery list so the Discovery screen shows it.
    const learnedName = results.some(
      ({ resort, report }) =>
        report && namesBefore.get(this.deviceId(resort))?.name !== report.name,
    );
    if (learnedName) {
      await this.publishDevices().catch((err) => logger.error('Device publication failed', err));
    }
    await this.reportConnectionStatus(results);
    this.onRefreshed();
    return results;
  }

  async reportConnectionStatus(results) {
    try {
      if (this.resorts.length === 0) {
        await this.gladys.setConnectionStatus(false, NO_RESORT_MESSAGE);
      } else if (results.length > 0 && results.every((result) => result.error)) {
        await this.gladys.setConnectionStatus(false, ERROR_MESSAGES[results[0].error]);
      } else {
        await this.gladys.setConnectionStatus(true);
      }
    } catch (err) {
      logger.error('Connection status not published', err);
    }
  }

  /** Start the refresh loop: a refresh now, then every `update_interval`. */
  async start() {
    this.stop();
    this.timer = setInterval(() => {
      this.refreshAll().catch((err) => logger.error('Scheduled refresh failed', err));
    }, this.config.update_interval * 60_000);
    await this.refreshAll();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
