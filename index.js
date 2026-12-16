// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: SDK wiring only. The Neato
// logic lives in src/ (Vacuula client, robot service, scenes, widgets).
//
// The SDK reads GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN and
// GLADYS_INTEGRATION_SELECTOR from the environment: `new GladysIntegration()`
// is enough. Handlers are registered BEFORE connect().
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { isConfigured, normalizeConfig } from './src/config.js';
import { VacuulaClient } from './src/vacuula.js';
import { RobotService } from './src/devices/index.js';
import { connectionTest, MESSAGE } from './src/texts.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = new RobotService(gladys, new VacuulaClient());

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Every robot state change nudges the dashboard widget (rate-limited by the core).
service.onChange = () => refreshWidgets(gladys);

// (Re)connect to the Vacuula server of the config and publish the robots.
async function syncRobots() {
  service.setServer(config.server_url);
  if (!isConfigured(config)) {
    await gladys.setConnectionStatus(false, MESSAGE.notConfigured);
    return;
  }
  try {
    await gladys.publishDiscoveredDevices(await service.discover());
    await service.refreshAll();
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Vacuula synchronisation failed', err);
    await gladys.setConnectionStatus(false, MESSAGE.initFailed).catch(() => {});
  }
}

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing the robots');
  if (!isConfigured(config)) {
    return;
  }
  await gladys.publishDiscoveredDevices(await service.discover());
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  await service.setValue(device, feature, value);
});

// --- Polling: Gladys asks to refresh a device --------------------------------
gladys.onPoll(async (device) => {
  if (!(await service.poll(device, config))) {
    logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
  }
});

// --- Manifest action: "Test the connection" button ---------------------------
gladys.onAction('test_connection', async () => {
  if (!isConfigured(config)) {
    return MESSAGE.notConfigured;
  }
  service.setServer(config.server_url);
  const robots = await service.discover();
  return connectionTest(robots.length, robots.filter((robot) => robot.connected).length);
});

// --- Scene actions and dashboard widgets --------------------------------------
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler({ fields, service }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, service }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings, values }) =>
    widget.action(gladys, { actionKey, params, settings, values, service }),
  );
}

// Maps of the cleanings, shown by the robot and history widgets.
gladys.onWidgetGetImage((imageKey) => service.renderImage(imageKey));

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await syncRobots();
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await syncRobots();
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys.setConnectionStatus(false, MESSAGE.initFailed).catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the Neato Botvac (Vacuula) integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
