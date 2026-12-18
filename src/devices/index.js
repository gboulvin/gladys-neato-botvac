// -----------------------------------------------------------------------------
// Robot service: the glue between the Vacuula client, Gladys devices,
// scene triggers and widgets. It keeps the last known snapshot of each robot
// and publishes what changed.
//
// Scene triggers fired here (declared in the manifest `scene_triggers`):
//   - cleaning_finished: a busy robot went back to idle;
//   - robot_error: a new error or alert appeared;
//   - maintenance_due: the estimate of a part reached its interval.
// They are fired on a TRANSITION only, never on every poll.
//
// The widgets read the robot information, preferences and cleaning history
// through this service too, cached: they are not polled, only re-read when a
// widget asks and the copy is old. The D8 to D10 (Gen4) get a partial support:
// commands and state, without maps, history or maintenance.
// -----------------------------------------------------------------------------

import { createHash } from 'node:crypto';
import {
  createLogger,
  DEVICE_POLL_FREQUENCIES,
  validateWidgetImage,
} from '@gladysassistant/integration-sdk';
import { RobotOfflineError, cleaningOptions } from '../vacuula.js';
import { renderRunMap } from '../map.js';
import { RobotStore, estimateMaintenance } from '../maintenance.js';
import { FEATURE, buildDevice, DEVICE_TYPE } from './vacuum.js';

const logger = createLogger({ name: 'robots' });

export const SCENE_TRIGGER = {
  CLEANING_FINISHED: 'cleaning_finished',
  ROBOT_ERROR: 'robot_error',
  MAINTENANCE_DUE: 'maintenance_due',
};

// Scene variable `part` of maintenance_due.
const PART_NAME = { bin: 'dust bin', filter: 'filter', brush: 'brush' };

// How long the widgets reuse what they read from the robot and Vacuula.
const DETAILS_TTL_MS = 10 * 60 * 1000;
const HISTORY_TTL_MS = 5 * 60 * 1000;
// Rendered map images kept in memory (the core caches them one hour too).
const IMAGE_CACHE_SIZE = 20;
const IMAGE_KEYS_KEPT = 200;
// A map Vacuula could not serve is asked again after this.
const IMAGE_RETRY_MS = 10 * 60 * 1000;
export const SCENE_TRIGGER_KEYS = Object.values(SCENE_TRIGGER);

// Between the pause and "return to base", the robot needs a moment before it
// accepts the second command: the Vacuula page waits this long too.
const DOCK_DELAY_MS = 3500;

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
  constructor(gladys, client, store = new RobotStore(), { dockDelayMs = DOCK_DELAY_MS } = {}) {
    this.gladys = gladys;
    this.dockDelayMs = dockDelayMs;
    this.client = client;
    this.store = store;
    this.robots = [];
    // serial -> { at, info, preferences } (Gen3 only)
    this.details = new Map();
    // serial -> { at, runs }
    this.history = new Map();
    // image key -> { serial, runId }, and key -> rendered base64
    this.imageKeys = new Map();
    this.images = new Map();
    // image key -> when rendering it last failed
    this.imageFailures = new Map();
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
    this.details.clear();
    this.history.clear();
  }

  robotOf(serial) {
    return this.robots.find((robot) => robot.serial === serial);
  }

  isGen4(serial) {
    return this.robotOf(serial)?.generation === 'neato.gen4';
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
      // A new run is in the Vacuula history.
      this.history.delete(serial);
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

  /** The cleaning choices last made for a robot (the defaults otherwise). */
  async choiceOf(serial) {
    return cleaningOptions((await this.store.robot(serial)).choice);
  }

  /**
   * Start a cleaning, or resume a paused one. Without options, the robot
   * cleans with the choices last made; options given become the new ones.
   */
  async start(externalId, options) {
    const serial = this.requireSerial(externalId);
    const state = this.snapshots.get(serial) ?? (await this.refresh(serial));
    if (state?.paused) {
      await this.client.resumeCleaning(serial);
    } else {
      let choice = await this.choiceOf(serial);
      if (options) {
        choice = cleaningOptions({ ...choice, ...options });
        await this.store.setChoice(serial, choice);
      }
      await this.client.startCleaning(serial, choice);
    }
    await this.refresh(serial);
  }

  async stop(externalId) {
    const serial = this.requireSerial(externalId);
    await this.client.stopCleaning(serial);
    await this.refresh(serial);
  }

  async locate(externalId) {
    await this.client.findMe(this.requireSerial(externalId));
  }

  // --- Robot details, history, maps and maintenance (the widgets) ---------

  /** `{ info, preferences }` of a Gen3 robot, null for a Gen4 one or on failure. */
  async getDetails(serial, { force = false } = {}) {
    if (this.isGen4(serial)) {
      return null;
    }
    const cached = this.details.get(serial);
    if (!force && cached && Date.now() - cached.at < DETAILS_TTL_MS) {
      return cached;
    }
    try {
      const info = await this.client.getGeneralInfo(serial);
      const preferences = await this.client.getPreferences(serial);
      const details = { at: Date.now(), info, preferences };
      this.details.set(serial, details);
      return details;
    } catch (err) {
      logger.warn(`Reading the details of ${serial} failed: ${err.message}`);
      return cached ?? null;
    }
  }

  /** The cleanings of a Gen3 robot, the most recent first (none for a Gen4 one). */
  async getRuns(serial) {
    if (this.isGen4(serial)) {
      return [];
    }
    const cached = this.history.get(serial);
    if (cached && Date.now() - cached.at < HISTORY_TTL_MS) {
      return cached.runs;
    }
    try {
      const runs = await this.client.listRuns(serial);
      this.history.set(serial, { at: Date.now(), runs });
      return runs;
    } catch (err) {
      logger.warn(`Reading the history of ${serial} failed: ${err.message}`);
      return cached?.runs ?? [];
    }
  }

  /** Maintenance estimates of a Gen3 robot (see src/maintenance.js). */
  async getMaintenance(serial) {
    const details = await this.getDetails(serial);
    if (!details) {
      return [];
    }
    const { resets } = await this.store.robot(serial);
    // The store clock: the same one that dated the last maintenance.
    return estimateMaintenance(
      details.preferences,
      await this.getRuns(serial),
      resets,
      this.store.now(),
    );
  }

  async setPreferences(externalId, changes) {
    const serial = this.requireSerial(externalId);
    const preferences = await this.client.setPreferences(serial, changes);
    const cached = this.details.get(serial);
    if (cached) {
      cached.preferences = preferences;
    }
    return preferences;
  }

  async maintenanceDone(externalId, part) {
    await this.store.markDone(this.requireSerial(externalId), part);
  }

  /** Fire maintenance_due once per part, until the user says it is done. */
  async checkMaintenance(serial) {
    if (this.isGen4(serial)) {
      return;
    }
    const estimates = await this.getMaintenance(serial);
    const { notified } = await this.store.robot(serial);
    for (const estimate of estimates) {
      if (estimate.due && !notified[estimate.part]) {
        await this.gladys.publishSceneEvent(SCENE_TRIGGER.MAINTENANCE_DUE, {
          device: this.deviceExternalId(serial),
          robot: this.robotOf(serial)?.name ?? serial,
          part: PART_NAME[estimate.part],
        });
        await this.store.setNotified(serial, estimate.part);
      }
    }
  }

  /**
   * Image key of the map of a run (`run-<hash>`). The hash covers what
   * changes while Vacuula receives the maps of a run under way, so a new map
   * gets a new key (the core caches an image one hour by key).
   */
  imageKeyOf(serial, run) {
    const key = `run-${createHash('sha1')
      .update([serial, run.id, run.status, run.endedAt, run.area].join('|'))
      .digest('hex')
      .slice(0, 24)}`;
    this.imageKeys.delete(key);
    this.imageKeys.set(key, { serial, runId: run.id });
    while (this.imageKeys.size > IMAGE_KEYS_KEPT) {
      this.imageKeys.delete(this.imageKeys.keys().next().value);
    }
    return key;
  }

  /**
   * Render the map of a run before a widget declares it: resolves its image
   * key, or null when the map could not be rendered within `waitMs`. A slow
   * render goes on and lands in the cache for the next refresh; a failed one
   * is logged with its reason and not retried for a while.
   */
  async prepareImage(serial, run, waitMs) {
    const key = this.imageKeyOf(serial, run);
    if (this.images.has(key)) {
      return key;
    }
    const failedAt = this.imageFailures.get(key);
    if (failedAt !== undefined && Date.now() - failedAt < IMAGE_RETRY_MS) {
      return null;
    }
    const render = this.renderImage(key).then(
      () => key,
      () => {
        this.imageFailures.set(key, Date.now());
        while (this.imageFailures.size > IMAGE_KEYS_KEPT) {
          this.imageFailures.delete(this.imageFailures.keys().next().value);
        }
        return null;
      },
    );
    let timer;
    const timeout = new Promise((resolve) => {
      timer = setTimeout(() => resolve(null), waitMs);
    });
    try {
      return await Promise.race([render, timeout]);
    } finally {
      clearTimeout(timer);
    }
  }

  /** `onWidgetGetImage`: the base64 PNG of a run map. */
  async renderImage(key) {
    if (this.images.has(key)) {
      return this.images.get(key);
    }
    const source = this.imageKeys.get(key);
    if (!source) {
      throw new Error(`Unknown image ${key}`);
    }
    let base64;
    try {
      base64 = renderRunMap(await this.client.getRunMaps(source.serial, source.runId)).toString(
        'base64',
      );
      // The core refuses an image silently: say why here, in our logs.
      const issues = validateWidgetImage(base64);
      if (issues.length > 0) {
        throw new Error(issues.join('; '));
      }
    } catch (err) {
      logger.warn(`Map of run ${source.runId} of ${source.serial} unavailable: ${err.message}`);
      throw err;
    }
    this.images.set(key, base64);
    while (this.images.size > IMAGE_CACHE_SIZE) {
      this.images.delete(this.images.keys().next().value);
    }
    return base64;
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
    // Already there: nothing to do (a scene may send it whatever the state).
    if (state?.docked) {
      return;
    }
    if (state?.canDock === false) {
      throw new Error(
        'The robot only returns to its dock during or after a cleaning (paused), not when it stands idle away from it.',
      );
    }
    if (state?.cleaning) {
      await this.client.pauseCleaning(serial);
      await new Promise((resolve) => setTimeout(resolve, this.dockDelayMs));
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
    try {
      await this.checkMaintenance(serial);
    } catch (err) {
      logger.warn(`Maintenance check of ${serial} failed: ${err.message}`);
    }
    return true;
  }
}
