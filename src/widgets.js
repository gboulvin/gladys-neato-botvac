// -----------------------------------------------------------------------------
// Dashboard widget `robot`: battery (live tile), state of the chosen robot and
// the three shortcuts start / pause / dock. Declared in the manifest `widgets`
// (with a `vacuum` setting: a select of the integration's devices), registered
// by index.js with `gladys.onWidgetGet` / `onWidgetAction`.
//
// Button actions carry fixed `params`: the handler never trusts user input.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE } from './devices/vacuum.js';
import { MESSAGE, ROBOT_STATE_TEXT } from './texts.js';

const logger = createLogger({ name: 'widgets' });

export const ROBOT_WIDGET = 'robot';

export const WIDGET_ACTIONS = { START: 'start', PAUSE: 'pause', DOCK: 'dock' };

const LABEL = {
  battery: { en: 'Battery', fr: 'Batterie', de: 'Akku', es: 'Batería' },
  state: { en: 'State', fr: 'État', de: 'Status', es: 'Estado' },
  start: { en: 'Start', fr: 'Démarrer', de: 'Starten', es: 'Iniciar' },
  pause: { en: 'Pause', fr: 'Pause', de: 'Pause', es: 'Pausa' },
  dock: { en: 'Dock', fr: 'Base', de: 'Station', es: 'Base' },
};

/** Text and color of the state row, from the last snapshot of the robot. */
export function describeState(snapshot, offline) {
  if (offline) {
    return { value: ROBOT_STATE_TEXT.offline, color: WIDGET_COLORS.DANGER };
  }
  if (!snapshot) {
    return { value: ROBOT_STATE_TEXT.idle, color: WIDGET_COLORS.NEUTRAL };
  }
  if (snapshot.error) {
    return { value: ROBOT_STATE_TEXT.error, color: WIDGET_COLORS.DANGER };
  }
  if (snapshot.cleaning) {
    return { value: ROBOT_STATE_TEXT.cleaning, color: WIDGET_COLORS.INFO };
  }
  if (snapshot.docking) {
    return { value: ROBOT_STATE_TEXT.docking, color: WIDGET_COLORS.INFO };
  }
  if (snapshot.paused) {
    return { value: ROBOT_STATE_TEXT.paused, color: WIDGET_COLORS.WARNING };
  }
  if (snapshot.docked) {
    return { value: ROBOT_STATE_TEXT.docked, color: WIDGET_COLORS.SUCCESS };
  }
  return { value: ROBOT_STATE_TEXT.idle, color: WIDGET_COLORS.NEUTRAL };
}

export const WIDGETS = {
  [ROBOT_WIDGET]: {
    async get(gladys, { settings, service }) {
      logger.debug(`onWidgetGet <- ${ROBOT_WIDGET}`);
      const device = settings.vacuum;
      const serial = service.serialOf(device);
      const snapshot = serial ? service.snapshots.get(serial) : undefined;
      const { value, color } = describeState(
        snapshot,
        serial ? service.offline.has(serial) : false,
      );
      return {
        // index.js nudges the widget on every state change: the TTL is only
        // a safety net.
        ttl_seconds: 120,
        components: [
          // Live tile, bound to the feature: follows the published states.
          {
            type: 'value',
            label: LABEL.battery,
            icon: 'battery',
            device_feature: `${device}:${FEATURE.BATTERY}`,
          },
          { type: 'status', items: [{ label: LABEL.state, icon: 'activity', value, color }] },
          {
            type: 'button',
            label: LABEL.start,
            icon: 'play',
            style: 'primary',
            action: { key: WIDGET_ACTIONS.START, params: {} },
          },
          {
            type: 'button',
            label: LABEL.pause,
            icon: 'pause',
            style: 'secondary',
            action: { key: WIDGET_ACTIONS.PAUSE, params: {} },
          },
          {
            type: 'button',
            label: LABEL.dock,
            icon: 'home',
            style: 'secondary',
            action: { key: WIDGET_ACTIONS.DOCK, params: {} },
          },
        ],
      };
    },

    async action(gladys, { actionKey, settings, service }) {
      logger.info(`onWidgetAction <- ${ROBOT_WIDGET}.${actionKey}`);
      const device = settings.vacuum;
      switch (actionKey) {
        case WIDGET_ACTIONS.START:
          await service.start(device);
          return MESSAGE.started;
        case WIDGET_ACTIONS.PAUSE:
          await service.pause(device);
          return MESSAGE.paused;
        case WIDGET_ACTIONS.DOCK:
          await service.returnToDock(device);
          return MESSAGE.docking;
        default:
          throw new Error(`Unknown widget action: ${actionKey}`);
      }
    },
  },
};

/** Ask the core to re-pull the widgets now (rate-limited core-side). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
