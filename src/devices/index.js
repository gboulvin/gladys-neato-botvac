// -----------------------------------------------------------------------------
// Robot service: the glue between the Vacuula client, Gladys devices,
// scene triggers and widgets. It keeps the last known snapshot of each robot
// and publishes what changed.
//
// Scene triggers fired here (declared in the manifest `scene_triggers`):
//   - cleaning_finished: a busy robot went back to idle;
//   - robot_error: a new error or alert appeared.
// They are fired on a TRANSITION only, never on every poll.
// -----------------------------------------------------------------------------

import { createLogger, DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { RobotOfflineError } from '../vacuula.js';
import { FEATURE, buildDevice, DEVICE_TYPE } from './vacuum.js';

const logger = createLogger({ name: 'robots' });

export const SCENE_TRIGGER = {
  CLEANING_FINISHED: 'cleaning_finished',
  ROBOT_ERROR: 'robot_error',
};
export const SCENE_TRIGGER_KEYS = Object.values(SCENE_TRIGGER);

const STATE_HEARTBEAT_MS = 30 * 60 * 1000;

// "ui_error_dust_bin_full" -> "dust bin full": the raw code, readable.
export function humanizeCode(code) {
  return String(code)
    .replace(/^(ui_)?(error|alert)_/, '')
    .replaceAll('_', ' ');
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 120 s interval does not slip to 180 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

export class RobotService {
  constructor(gladys, client) {
    this.gladys = gladys;
    this.client = client;
    this.robots = [];
    // serial -> last parsed state (undefined while never read)
    this.snapshots = new Map();
    this.offline = new Set();
    this.lastReads = new Map();
    this.onChange = () => {};
  }

  setServer(url) {
    this.client.setServer(url);
    this.robots = [];
    this.snapshots.clear();
    this.offline.clear();
    this.lastReads.clear();
  }

  /** Fetch the robots known to the Vacuula server and build the discovery payload. */
  async discover() {
    this.robots = await this.client.listRobots();
    for (const robot of this.robots) {
      if (!robot.connected) {
        this.offline.add(robot.serial);
      }
    }
    return this.robots.map((robot) => buildDevice(this.gladys, robot));
  }

  deviceExternalId(serial) {
    return this.gladys.externalIds(DEVICE_TYPE, serial).device;
  }

  featureExternalId(serial, feature) {
    return this.gladys.externalIds(DEVICE_TYPE, serial).feature(feature);
  }

  /** Serial of the robot owning a Gladys device external_id, or undefined. */
  serialOf(externalId) {
    return this.robots.find((robot) => this.deviceExternalId(robot.serial) === externalId)?.serial;
  }

  requireSerial(externalId) {
    const serial = this.serialOf(externalId);
    if (!serial) {
      throw new Error(`Unknown robot ${externalId}`);
    }
    return serial;
  }

  /** Read one robot, publish its states, fire the transition triggers. */
  async refresh(serial) {
    let state;
    try {
      state = await this.client.getState(serial);
    } catch (err) {
      if (err instanceof RobotOfflineError) {
        logger.warn(`Robot ${serial} is offline`);
        this.offline.add(serial);
        this.onChange();
        return undefined;
      }
      throw err;
    }
    this.offline.delete(serial);
    const previous = this.snapshots.get(serial);
    this.snapshots.set(serial, state);

    const states = [
      {
        device_feature_external_id: this.featureExternalId(serial, FEATURE.CLEANING),
        state: state.cleaning ? 1 : 0,
      },
    ];
    if (state.battery !== null) {
      states.push({
        device_feature_external_id: this.featureExternalId(serial, FEATURE.BATTERY),
        state: state.battery,
      });
    }
    await this.gladys.publishChangedStates(states, { heartbeat: STATE_HEARTBEAT_MS });
    await this.fireTransitions(serial, previous, state);
    this.onChange();
    return state;
  }

  async fireTransitions(serial, previous, state) {
    const device = this.deviceExternalId(serial);
    const robot = this.robots.find((r) => r.serial === serial)?.name ?? serial;
    // The first read has no previous state: nothing "happened" yet.
    if (previous?.busy && state.idle) {
      await this.gladys.publishSceneEvent(SCENE_TRIGGER.CLEANING_FINISHED, { device, robot });
    }
    const code = state.error ?? state.alert;
    if (code && code !== (previous?.error ?? previous?.alert)) {
      await this.gladys.publishSceneEvent(SCENE_TRIGGER.ROBOT_ERROR, {
        device,
        robot,
        error: humanizeCode(code),
      });
    }
  }

  async refreshAll() {
    for (const { serial } of this.robots) {
      try {
        await this.refresh(serial);
      } catch (err) {
        logger.error(`Reading ${serial} failed`, err);
      }
    }
  }

  // --- Commands (shared by device features, scene actions and the widget) ---

  async start(externalId, options) {
    const serial = this.requireSerial(externalId);
    const state = this.snapshots.get(serial) ?? (await this.refresh(serial));
    if (state?.paused) {
      await this.client.resumeCleaning(serial);
    } else {
      await this.client.startCleaning(serial, options);
    }
    await this.refresh(serial);
  }

  async pause(externalId) {
    const serial = this.requireSerial(externalId);
    await this.client.pauseCleaning(serial);
    await this.refresh(serial);
  }

  async returnToDock(externalId) {
    const serial = this.requireSerial(externalId);
    // A cleaning robot only accepts "return to base" once paused.
    const state = this.snapshots.get(serial) ?? (await this.refresh(serial));
    if (state?.cleaning) {
      await this.client.pauseCleaning(serial);
    }
    await this.client.sendToBase(serial);
    await this.refresh(serial);
  }

  /** `onSetValue` of the Gladys features. */
  async setValue(device, feature, value) {
    if (feature.external_id.endsWith(`:${FEATURE.CLEANING}`)) {
      return value === 1 ? this.start(device.external_id) : this.pause(device.external_id);
    }
    if (feature.external_id.endsWith(`:${FEATURE.DOCK}`)) {
      return value === 1 ? this.returnToDock(device.external_id) : undefined;
    }
    throw new Error(`No command for ${feature.external_id}`);
  }

  /**
   * Poll dispatcher, at the refresh interval of the config (`poll_frequency`,
   * seconds). Resolves `true` when the robot was read, `false` when the poll
   * was skipped. A read that throws is retried at the next poll.
   */
  async poll(device, config) {
    const serial = this.serialOf(device.external_id);
    if (!serial) {
      return false;
    }
    const now = Date.now();
    const lastRead = this.lastReads.get(serial);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    await this.refresh(serial);
    this.lastReads.set(serial, now);
    return true;
  }
}
