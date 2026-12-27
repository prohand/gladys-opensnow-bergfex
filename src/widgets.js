// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`): the snow report of one resort.
//
// Its `resort` setting picks the resort (a device of the integration); left
// empty, the widget shows the first followed resort. The content is computed
// from the last report the snow service read — no network call while the
// dashboard waits — and the service nudges the widget after every refresh.
//
// Each entry of WIDGETS exposes get(service, { settings, language }) and
// action(service, { actionKey, params, settings }); index.js registers them
// with gladys.onWidgetGet / gladys.onWidgetAction.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { ERROR_CODES } from './providers/http.js';
import { resortPageUrl, sourceName } from './providers/index.js';
import { RESORT_STATUS } from './providers/report.js';
import { NO_RESORT_MESSAGE } from './snow.js';
import { nameFromId, SOURCES } from './resorts.js';
import { dateFormatter } from './dateFormatter.js';

const logger = createLogger({ name: 'widgets' });

export const SNOW_REPORT_WIDGET = 'snow_report';

const ACTIONS = { REFRESH: 'refresh' };

const STATUS_ROWS = {
  [RESORT_STATUS.OPEN]: {
    value: { en: 'Open', fr: 'Ouverte', de: 'Geöffnet', es: 'Abierta' },
    color: WIDGET_COLORS.SUCCESS,
  },
  [RESORT_STATUS.CLOSED]: {
    value: { en: 'Closed', fr: 'Fermée', de: 'Geschlossen', es: 'Cerrada' },
    color: WIDGET_COLORS.DANGER,
  },
  [RESORT_STATUS.UNKNOWN]: {
    value: { en: 'Unknown', fr: 'Inconnu', de: 'Unbekannt', es: 'Desconocido' },
    color: WIDGET_COLORS.NEUTRAL,
  },
};

// Avalanche danger, European scale: 1-2 green/yellow, 3 orange, 4-5 red.
const AVALANCHE_COLORS = [
  WIDGET_COLORS.SUCCESS,
  WIDGET_COLORS.WARNING,
  WIDGET_COLORS.WARNING,
  WIDGET_COLORS.DANGER,
  WIDGET_COLORS.DANGER,
];

const LABELS = {
  mountain: { en: 'Mountain', fr: 'Sommet', de: 'Berg', es: 'Cima' },
  valley: { en: 'Valley', fr: 'Vallée', de: 'Tal', es: 'Valle' },
  newSnow: { en: 'New snow', fr: 'Neige fraîche', de: 'Neuschnee', es: 'Nieve nueva' },
  lifts: { en: 'Open lifts', fr: 'Remontées', de: 'Offene Lifte', es: 'Remontes' },
  status: { en: 'Resort', fr: 'Station', de: 'Skigebiet', es: 'Estación' },
  condition: {
    en: 'Snow condition',
    fr: 'État de la neige',
    de: 'Schneezustand',
    es: 'Estado nieve',
  },
  avalanche: {
    en: 'Avalanche danger',
    fr: 'Risque avalanche',
    de: 'Lawinengefahr',
    es: 'Riesgo aludes',
  },
  slopes: { en: 'Open pistes', fr: 'Pistes ouvertes', de: 'Offene Pisten', es: 'Pistas abiertas' },
  updated: { en: 'Report', fr: 'Bulletin', de: 'Bericht', es: 'Parte' },
  source: { en: 'Source', fr: 'Source', de: 'Quelle', es: 'Fuente' },
  refresh: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
  open: { en: 'Open page', fr: 'Voir la page', de: 'Seite öffnen', es: 'Ver página' },
  noReport: {
    en: 'No snow report read yet for this resort.',
    fr: "Aucun bulletin d'enneigement lu pour cette station.",
    de: 'Für dieses Skigebiet wurde noch kein Schneebericht gelesen.',
    es: 'Aún no se ha leído ningún parte de nieve de esta estación.',
  },
};

// Status rows hold 40 characters: a short wording of each source error.
const ERROR_LABELS = {
  [ERROR_CODES.BLOCKED]: {
    en: 'Refused by the source',
    fr: 'Refusé par la source',
    de: 'Von der Quelle abgelehnt',
    es: 'Rechazado por la fuente',
  },
  [ERROR_CODES.NOT_FOUND]: {
    en: 'Resort not found',
    fr: 'Station introuvable',
    de: 'Skigebiet nicht gefunden',
    es: 'Estación no encontrada',
  },
  [ERROR_CODES.UNAUTHORIZED]: {
    en: 'API key refused',
    fr: "Clé d'API refusée",
    de: 'API-Schlüssel abgelehnt',
    es: 'Clave de API rechazada',
  },
  [ERROR_CODES.UNAVAILABLE]: {
    en: 'Source unreachable',
    fr: 'Source injoignable',
    de: 'Quelle nicht erreichbar',
    es: 'Fuente no disponible',
  },
  [ERROR_CODES.NO_REPORT]: {
    en: 'No report published',
    fr: 'Aucun bulletin publié',
    de: 'Kein Bericht veröffentlicht',
    es: 'Ningún parte publicado',
  },
};

const truncate = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

// A tile value: a number, or a dash when unknown.
const tileValue = (value) => (value === null || value === undefined ? '–' : value);

/** Report time in the viewer's language: "07/12/2026, 21:05". */
export function formatReportTime(updatedAt, language = 'en') {
  const date = new Date(updatedAt);
  if (Number.isNaN(date.getTime())) {
    return truncate(String(updatedAt), 40);
  }
  try {
    return dateFormatter(language, { dateStyle: 'short', timeStyle: 'short' }).format(date);
  } catch {
    return date.toISOString().slice(0, 16).replace('T', ' ');
  }
}

function liftsValue(report) {
  if (report.liftsOpen === null) {
    return '–';
  }
  return report.liftsTotal === null ? report.liftsOpen : `${report.liftsOpen}/${report.liftsTotal}`;
}

// Open pistes (bergfex, km) or open runs (OpenSnow, count).
function slopesValue(resort, report) {
  if (resort.source === SOURCES.OPENSNOW) {
    if (report.runsOpen === null) {
      return null;
    }
    return report.runsTotal === null ? report.runsOpen : `${report.runsOpen}/${report.runsTotal}`;
  }
  if (report.slopesOpenKm === null) {
    return null;
  }
  return report.slopesTotalKm === null
    ? `${report.slopesOpenKm} km`
    : `${report.slopesOpenKm}/${report.slopesTotalKm} km`;
}

function statusItems(resort, report, error, language) {
  const items = [];
  if (report) {
    items.push({ label: LABELS.status, icon: 'flag', ...STATUS_ROWS[report.status] });
    if (report.snowCondition) {
      items.push({
        label: LABELS.condition,
        icon: 'cloud-snow',
        value: truncate(report.snowCondition, 40),
        color: WIDGET_COLORS.INFO,
      });
    }
    const slopes = slopesValue(resort, report);
    if (slopes !== null) {
      items.push({ label: LABELS.slopes, icon: 'map', value: slopes, color: WIDGET_COLORS.INFO });
    }
    if (report.avalancheLevel) {
      items.push({
        label: LABELS.avalanche,
        icon: 'alert-triangle',
        value: `${report.avalancheLevel}/5`,
        color: AVALANCHE_COLORS[report.avalancheLevel - 1],
      });
    }
    if (report.updatedAt) {
      items.push({
        label: LABELS.updated,
        icon: 'clock',
        value: formatReportTime(report.updatedAt, language),
        color: WIDGET_COLORS.NEUTRAL,
      });
    }
  }
  items.push({
    label: LABELS.source,
    icon: error ? 'alert-circle' : 'globe',
    value: error ? ERROR_LABELS[error] : sourceName(resort.source),
    color: error ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
  });
  return items;
}

function buttons(resort) {
  return [
    {
      type: 'button',
      label: LABELS.refresh,
      icon: 'refresh-cw',
      style: 'primary',
      action: { key: ACTIONS.REFRESH },
    },
    {
      type: 'button',
      label: LABELS.open,
      icon: 'external-link',
      style: 'secondary',
      link: { url: resortPageUrl(resort) },
    },
  ];
}

/** Widget content for the resort chosen in the settings (or the first one). */
export function snowReportContent(service, { settings = {}, language = 'en' } = {}) {
  const resort =
    (settings.resort && service.findResort(settings.resort)) ?? service.resorts[0] ?? null;
  if (!resort) {
    return {
      ttl_seconds: 600,
      components: [{ type: 'text', text: NO_RESORT_MESSAGE, variant: 'body' }],
    };
  }
  const outcome = service.outcomeOf(resort);
  const report = outcome?.report ?? null;
  const error = outcome?.error ?? null;
  const name = report?.name ?? nameFromId(resort.id);
  const components = [{ type: 'text', text: truncate(name, 40), variant: 'heading' }];

  if (report) {
    components.push(
      {
        type: 'value',
        label: LABELS.mountain,
        icon: 'triangle',
        value: tileValue(report.snowMountain),
        unit: 'cm',
      },
      {
        type: 'value',
        label: LABELS.valley,
        icon: 'home',
        value: tileValue(report.snowValley),
        unit: 'cm',
      },
      {
        type: 'value',
        label: LABELS.newSnow,
        icon: 'cloud-snow',
        value: tileValue(report.newSnow),
        unit: 'cm',
        color: report.newSnow > 0 ? WIDGET_COLORS.PRIMARY : WIDGET_COLORS.NEUTRAL,
      },
      {
        type: 'value',
        label: LABELS.lifts,
        icon: 'trending-up',
        value: liftsValue(report),
      },
    );
  } else {
    components.push({ type: 'text', text: LABELS.noReport, variant: 'caption' });
  }

  components.push({ type: 'status', items: statusItems(resort, report, error, language) });
  components.push(...buttons(resort));
  // The service nudges the widget after each refresh: the TTL is a safety net.
  return { ttl_seconds: 900, components };
}

export const WIDGETS = {
  [SNOW_REPORT_WIDGET]: {
    async get(service, request) {
      logger.debug(`onWidgetGet <- ${SNOW_REPORT_WIDGET}`);
      return snowReportContent(service, request);
    },

    async action(service, { actionKey }) {
      logger.info(`onWidgetAction <- ${SNOW_REPORT_WIDGET}.${actionKey}`);
      if (actionKey !== ACTIONS.REFRESH) {
        throw new Error(`Unknown widget action: ${actionKey}`);
      }
      const results = await service.refreshAll({ emitEvents: false });
      const read = results.filter((result) => !result.error).length;
      const total = results.length;
      return {
        en: `Snow reports refreshed: ${read}/${total}.`,
        fr: `Bulletins actualisés : ${read}/${total}.`,
        de: `Schneeberichte aktualisiert: ${read}/${total}.`,
        es: `Partes de nieve actualizados: ${read}/${total}.`,
      };
    },
  },
};

/** Freshness nudge: ask the core to re-pull every widget now. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
