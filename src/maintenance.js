// -----------------------------------------------------------------------------
// Maintenance ESTIMATES. A Neato robot only stores how often it should remind
// its owner (empty the dust bin every N minutes of cleaning, change the filter
// and the brush every N months) and never tells how much is left. The
// integration works it out itself:
//   - dust bin: the minutes of cleaning (pauses and charging left out) the
//     Vacuula history counts since the bin was last emptied;
//   - filter and brush: the time elapsed since they were last changed.
// "Last" is when the user said so from the widget ("Maintenance done"), or,
// before that, when the integration first saw the robot: the estimates are
// shown as such.
//
// The dates live in /data (the one writable volume), with the cleaning
// choices last made per robot (the defaults of the widget form).
// -----------------------------------------------------------------------------

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'store' });

export const PARTS = ['bin', 'filter', 'brush'];

// Preference holding the interval of each part, in minutes.
const INTERVAL_OF = { bin: 'binMinutes', filter: 'filterMinutes', brush: 'brushMinutes' };

/** Minutes of actual cleaning of a run (pauses, errors and charging left out). */
export function cleaningMinutes(run) {
  if (run.durationSeconds === null) {
    return 0;
  }
  const busy = run.durationSeconds - run.pauseSeconds - run.chargingSeconds - run.errorSeconds;
  return Math.max(0, busy) / 60;
}

/**
 * Estimate of each part: `{ part, intervalMinutes, usedMinutes, leftMinutes,
 * percentLeft, due }`, or an empty list without preferences.
 * @param {object|null} preferences parsePreferences() of the robot
 * @param {Array<object>} runs parseRun() of its cleanings
 * @param {Record<string, string>} resets ISO date of the last maintenance of each part
 * @param {number} now epoch milliseconds
 */
export function estimateMaintenance(preferences, runs, resets, now = Date.now()) {
  if (!preferences) {
    return [];
  }
  return PARTS.flatMap((part) => {
    const intervalMinutes = preferences[INTERVAL_OF[part]];
    const since = Date.parse(resets?.[part]);
    if (!intervalMinutes || !Number.isFinite(since)) {
      return [];
    }
    const usedMinutes =
      part === 'bin'
        ? runs
            .filter((run) => run.startedAt && Date.parse(run.startedAt) >= since)
            .reduce((total, run) => total + cleaningMinutes(run), 0)
        : Math.max(0, now - since) / 60_000;
    const leftMinutes = Math.max(0, intervalMinutes - usedMinutes);
    return [
      {
        part,
        intervalMinutes,
        usedMinutes,
        leftMinutes,
        percentLeft: Math.round((leftMinutes / intervalMinutes) * 100),
        due: leftMinutes <= 0,
      },
    ];
  });
}

/**
 * What the integration remembers per robot, in a JSON file:
 * `{ robots: { <serial>: { resets, notified, choice } } }`.
 */
export class RobotStore {
  constructor(
    file = join(process.env.DATA_DIR ?? '/data', 'neato-botvac.json'),
    { now = () => Date.now() } = {},
  ) {
    this.file = file;
    this.now = now;
    this.data = null;
    this.writing = Promise.resolve();
  }

  async load() {
    if (this.data) {
      return this.data;
    }
    try {
      this.data = JSON.parse(await readFile(this.file, 'utf8'));
    } catch {
      // First start, or a file that cannot be read: start afresh.
      this.data = {};
    }
    this.data.robots ??= {};
    return this.data;
  }

  async robot(serial) {
    const data = await this.load();
    const robot = (data.robots[serial] ??= {});
    robot.resets ??= {};
    robot.notified ??= {};
    // A robot seen for the first time: its parts count from now.
    const today = new Date(this.now()).toISOString();
    let changed = false;
    for (const part of PARTS) {
      if (!robot.resets[part]) {
        robot.resets[part] = today;
        changed = true;
      }
    }
    if (changed) {
      await this.save();
    }
    return robot;
  }

  /** The user did the maintenance of `part` now. */
  async markDone(serial, part) {
    const robot = await this.robot(serial);
    robot.resets[part] = new Date(this.now()).toISOString();
    robot.notified[part] = false;
    await this.save();
  }

  async setNotified(serial, part) {
    const robot = await this.robot(serial);
    robot.notified[part] = true;
    await this.save();
  }

  async setChoice(serial, choice) {
    const robot = await this.robot(serial);
    robot.choice = choice;
    await this.save();
  }

  // Written to a temporary file then renamed: a crash never leaves half a file.
  // Writes are queued; a failed one does not block the next, and only costs
  // the memory of the dates at the next restart: it is logged, not thrown.
  save() {
    const next = this.writing.then(async () => {
      await mkdir(dirname(this.file), { recursive: true });
      const temp = `${this.file}.tmp`;
      await writeFile(temp, JSON.stringify(this.data));
      await rename(temp, this.file);
    });
    this.writing = next.catch((err) => {
      logger.warn(`Saving ${this.file} failed: ${err.message}`);
    });
    return this.writing;
  }
}
