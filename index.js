// -----------------------------------------------------------------------------
// Entry point of the OpenSnow / Bergfex integration for Gladys Assistant.
//
// SDK wiring only: the work lives in src/ —
//   src/snow.js       the snow service (resorts, refresh loop, states, events)
//   src/providers/    the two sources, bergfex and OpenSnow
//   src/devices/      the resort device
//   src/actions.js    the Configuration screen button
//   src/scenes.js     the scene actions
//   src/widgets.js    the dashboard widget
//
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the container environment.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { SnowService } from './src/snow.js';
import { ACTIONS } from './src/actions.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Every refresh ends with a nudge: the widget content is computed from the
// last reports.
const service = new SnowService(gladys, { onRefreshed: () => refreshWidgets(gladys) });

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the followed resorts');
  await service.publishDevices();
});

// --- A resort device was added: publish its states without waiting ----------
gladys.onDeviceCreated(async (device) => {
  await service.republishDevice(device.external_id);
});

// --- Configuration screen buttons --------------------------------------------
for (const [key, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(key, (fields) => handler(service, { fields }));
}

// --- Scene actions -----------------------------------------------------------
for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(key, (fields) => handler(service, { fields }));
}

// --- Dashboard widgets -------------------------------------------------------
for (const [key, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, (request) => widget.get(service, request));
  gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
    widget.action(service, { actionKey, params, settings }),
  );
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (config) => {
  logger.info('onConfigUpdated -> new configuration received');
  service.setConfig(config);
  await service.publishDevices();
  // Restart the loop: the interval may have changed, new resorts are read now.
  await service.start();
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    service.setConfig(await gladys.getConfig());
    await service.publishDevices();
    await service.start();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, prüfen Sie die Logs der Integration.',
        es: 'La inicialización falló, revise los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.on('disconnected', () => {
  // Nothing can be published while Gladys is away: the loop restarts on the
  // next connection.
  service.stop();
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown(() => {
  service.stop();
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the OpenSnow / Bergfex integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
