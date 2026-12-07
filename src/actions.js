// -----------------------------------------------------------------------------
// Manifest actions: the buttons of the Configuration screen (manifest
// `actions`), registered by index.js with `gladys.onAction(key, ...)`. The
// resolved message is shown under the button.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { ERROR_MESSAGES } from './providers/http.js';
import { NO_RESORT_MESSAGE } from './snow.js';
import { nameFromId } from './resorts.js';

const logger = createLogger({ name: 'actions' });

const LANGUAGES = ['en', 'fr', 'de', 'es'];

const OK = { en: 'OK', fr: 'OK', de: 'OK', es: 'OK' };
const SUMMARY = {
  en: (ok, total) => `${ok} of ${total} resort(s) read.`,
  fr: (ok, total) => `${ok} station(s) sur ${total} lue(s).`,
  de: (ok, total) => `${ok} von ${total} Skigebiet(en) gelesen.`,
  es: (ok, total) => `${ok} de ${total} estación(es) leída(s).`,
};
const IGNORED = {
  en: 'Not understood:',
  fr: 'Non compris :',
  de: 'Nicht verstanden:',
  es: 'No reconocido:',
};

/**
 * One line per resort, in each language: "Serfaus - Fiss - Ladis: OK" or the
 * error, then the entries of the configuration that could not be read.
 */
export function checkMessage(results, invalid) {
  if (results.length === 0) {
    return NO_RESORT_MESSAGE;
  }
  const ok = results.filter((result) => !result.error).length;
  const message = {};
  for (const language of LANGUAGES) {
    const lines = results.map(({ resort, report, error }) => {
      const name = report?.name ?? nameFromId(resort.id);
      return `${name}: ${(error ? ERROR_MESSAGES[error] : OK)[language]}`;
    });
    if (invalid.length > 0) {
      lines.push(`${IGNORED[language]} ${invalid.join(', ')}`);
    }
    message[language] = [SUMMARY[language](ok, results.length), ...lines].join('\n');
  }
  return message;
}

export const ACTIONS = {
  // Read every followed resort now and say how it went.
  async check_resorts(service) {
    logger.info('Action check_resorts');
    const results = await service.refreshAll({ emitEvents: false });
    return checkMessage(results, service.invalid);
  },
};
