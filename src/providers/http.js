// -----------------------------------------------------------------------------
// HTTP access to the snow report sources, and the errors they end in.
//
// One error type for both sources, with a short `code` the rest of the code
// branches on (connection status, scene trigger, widget) and a message for
// the user in the four languages of the integration. Never put the API key in
// a message or a log line: URLs are logged without their query string.
// -----------------------------------------------------------------------------

export const REQUEST_TIMEOUT_MS = 20_000;

// An honest client name: bergfex sits behind Cloudflare and may refuse
// automated clients; this integration never tries to look like a browser.
export const USER_AGENT =
  'GladysAssistant-OpenSnow-Bergfex (+https://github.com/prohand/gladys-opensnow-bergfex)';

export const ERROR_CODES = {
  BLOCKED: 'blocked',
  NOT_FOUND: 'not_found',
  UNAUTHORIZED: 'unauthorized',
  UNAVAILABLE: 'unavailable',
  NO_REPORT: 'no_report',
};

export const ERROR_MESSAGES = {
  [ERROR_CODES.BLOCKED]: {
    en: 'The source refused the request (anti-bot protection or rate limit).',
    fr: 'La source a refusé la requête (protection anti-robots ou limite de débit).',
    de: 'Die Quelle hat die Anfrage abgelehnt (Bot-Schutz oder Ratenlimit).',
    es: 'La fuente rechazó la petición (protección anti-bots o límite de peticiones).',
  },
  [ERROR_CODES.NOT_FOUND]: {
    en: 'Resort not found: check its identifier.',
    fr: 'Station introuvable : vérifiez son identifiant.',
    de: 'Skigebiet nicht gefunden: Kennung prüfen.',
    es: 'Estación no encontrada: compruebe su identificador.',
  },
  [ERROR_CODES.UNAUTHORIZED]: {
    en: 'OpenSnow refused the API key.',
    fr: "OpenSnow a refusé la clé d'API.",
    de: 'OpenSnow hat den API-Schlüssel abgelehnt.',
    es: 'OpenSnow rechazó la clave de API.',
  },
  [ERROR_CODES.UNAVAILABLE]: {
    en: 'The source cannot be reached right now.',
    fr: 'La source est injoignable pour le moment.',
    de: 'Die Quelle ist derzeit nicht erreichbar.',
    es: 'La fuente no está disponible en este momento.',
  },
  [ERROR_CODES.NO_REPORT]: {
    en: 'No snow report published for this resort right now.',
    fr: "Aucun bulletin d'enneigement publié pour cette station en ce moment.",
    de: 'Für dieses Skigebiet gibt es derzeit keinen Schneebericht.',
    es: 'No hay parte de nieve publicado para esta estación ahora mismo.',
  },
};

export class SnowSourceError extends Error {
  /**
   * @param {string} code one of ERROR_CODES
   * @param {string} detail technical detail for the logs (no secret in it)
   */
  constructor(code, detail) {
    super(`${code}: ${detail}`);
    this.name = 'SnowSourceError';
    this.code = code;
  }
}

/** URL without its query string, for the logs (the API key travels there). */
export function redact(url) {
  const parsed = new URL(url);
  return `${parsed.origin}${parsed.pathname}`;
}

/**
 * GET a URL and resolve the response (status 200 only), or throw a
 * SnowSourceError. `statusCode(status, body)` maps the other statuses.
 */
export async function httpGet(url, { fetchImpl = globalThis.fetch, accept, statusCode }) {
  let response;
  try {
    response = await fetchImpl(url, {
      headers: { 'User-Agent': USER_AGENT, Accept: accept },
      redirect: 'follow',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    throw new SnowSourceError(ERROR_CODES.UNAVAILABLE, `${redact(url)}: ${err.message}`);
  }
  if (response.status !== 200) {
    const body = await response.text().catch(() => '');
    throw new SnowSourceError(
      statusCode(response.status, body),
      `HTTP ${response.status} for ${redact(url)}`,
    );
  }
  return response;
}
