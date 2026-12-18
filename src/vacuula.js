// -----------------------------------------------------------------------------
// Vacuula client. The Neato cloud was shut down at the end of 2025: the robots
// now talk to Vacuula (https://github.com/vacuula/vacuula), a server the user
// runs at home that replaces it. Its HTTP API, on the local network:
//   - GET  /api/robots                 robots known to the server, keyed by
//                                      serial: { type, name, connected }
//   - POST /api/robot/<serial>/command relays one command to the robot and
//                                      answers with the robot's own reply
//                                      (the server waits for it up to 30 s)
//
// Two robot generations, two command languages:
//   - Gen3 (Botvac D3 to D7, type `neato.gen3`): the historical Neato
//     "Nucleo" commands ({ cmd: 'getRobotState' }...), answered as the cloud
//     answered them. The server signs them itself.
//   - Gen4 (D8, D9, D10, D800, type `neato.gen4`): "abilities"
//     ({ ability: 'state.show' }...), answered as { code, body }.
// The rest of the integration only sees the parsed state below.
//
// The API has no authentication. Only `fetch` is used (Node 22), injectable
// for the tests, which never touch the network.
// -----------------------------------------------------------------------------

export const GENERATION = { GEN3: 'neato.gen3', GEN4: 'neato.gen4' };

// The server waits up to 30 s for a robot: give it a little more.
const REQUEST_TIMEOUT_MS = 40_000;

// The robot is switched off, out of Wi-Fi, or not connected to the server.
export class RobotOfflineError extends Error {}
// The Vacuula server itself cannot be reached or answers garbage.
export class VacuulaUnreachableError extends Error {}

/**
 * Gen3 robot state, flattened from the `getRobotState` answer.
 * `state`: 1 idle, 2 busy, 3 paused, 4 error. `action`: what a busy robot does.
 */
export function parseGen3State(raw) {
  const details = raw.details ?? {};
  const state = Number(raw.state);
  // Action 4 (docking) is "busy" but not a cleaning run.
  const docking = state === 2 && Number(raw.action) === 4;
  return {
    busy: state === 2,
    cleaning: state === 2 && !docking,
    docking,
    paused: state === 3,
    idle: state === 1,
    error: raw.error || null,
    alert: raw.alert || null,
    battery: Number.isFinite(Number(details.charge)) ? Number(details.charge) : null,
    charging: details.isCharging === true,
    docked: details.isDocked === true,
    // Whether "return to base" can work now, as the Vacuula page decides it:
    // the robot accepts it, or a pause first makes it accept it. A robot
    // standing idle away from its dock refuses it (`command_rejected`).
    canDock: raw.availableCommands
      ? raw.availableCommands.goToBase === true || raw.availableCommands.pause === true
      : null,
  };
}

/** Gen4 robot state, flattened from the `state.show` answer body. */
export function parseGen4State(body) {
  const details = body.details ?? {};
  const busy = body.state === 'busy';
  const docking = busy && body.action === 'docking';
  return {
    busy,
    cleaning: busy && !docking,
    docking,
    paused: body.state === 'paused',
    idle: body.state === 'idle',
    error: body.errors?.[0]?.code ?? (body.state === 'error' ? 'error' : null),
    alert: null,
    battery: Number.isFinite(Number(details.charge)) ? Number(details.charge) : null,
    charging: details.is_charging === true,
    docked: details.is_docked === true,
    // Not read on the D8 to D10: the button stays and the robot decides.
    canDock: null,
  };
}

// Cleaning choices, as the scene actions and the widgets name them, and what
// each generation calls them. `turbo` is the "Normal" power of the Neato app.
export const CLEANING_MODES = ['eco', 'turbo'];
export const NAVIGATION_MODES = ['normal', 'extra_care', 'deep'];
export const CLEANING_CATEGORIES = ['house', 'spot'];

const GEN3_MODES = { eco: 1, turbo: 2 };
const GEN3_NAVIGATION = { normal: 1, extra_care: 2, deep: 3 };
const GEN3_CATEGORY = { house: 2, spot: 3 };
// A spot cleaning covers a rectangle, in centimetres: 100 to 400 per side, as
// the Vacuula web page offers, 2 × 2 m by default (the Neato app default).
export const SPOT_MIN_CM = 100;
export const SPOT_MAX_CM = 400;
export const SPOT_DEFAULT_CM = 200;

/** A spot side in centimetres, rounded and kept within the robot range. */
export function spotSide(value) {
  const cm = Math.round(Number(value));
  if (!Number.isFinite(cm)) {
    return SPOT_DEFAULT_CM;
  }
  return Math.min(SPOT_MAX_CM, Math.max(SPOT_MIN_CM, cm));
}
// Gen4 robots only know a normal and a gentle navigation.
const GEN4_NAVIGATION = { normal: 'normal', extra_care: 'gentle', deep: 'normal' };

/** Cleaning options, completed with the defaults and checked. */
export function cleaningOptions({ mode, navigation, category, spotLength, spotWidth } = {}) {
  return {
    mode: CLEANING_MODES.includes(mode) ? mode : 'turbo',
    navigation: NAVIGATION_MODES.includes(navigation) ? navigation : 'normal',
    category: CLEANING_CATEGORIES.includes(category) ? category : 'house',
    // Length runs along the robot's heading when it starts (`spotHeight`).
    spotLength: spotSide(spotLength ?? SPOT_DEFAULT_CM),
    spotWidth: spotSide(spotWidth ?? SPOT_DEFAULT_CM),
  };
}

/**
 * Robot information of a Gen3 robot, from the `getGeneralInfo` answer:
 * model, firmware, battery charge cycles, manufacturing date (read from the
 * serial, like the Vacuula web page does).
 */
export function parseGeneralInfo(serial, raw) {
  const data = raw?.data ?? {};
  const cycles = Number(data.battery?.totalCharges);
  return {
    model: data.model || null,
    firmware: data.firmware || null,
    batteryCycles: Number.isFinite(cycles) ? cycles : null,
    manufactured: manufacturingDate(serial),
  };
}

/**
 * Manufacturing date encoded in a Neato serial (`OPS12345-…`): week, day of
 * the week (1 = Sunday) and year. Returns an ISO date, or null.
 */
export function manufacturingDate(serial) {
  const match = String(serial ?? '').match(/^[A-Z]{3}(\d{2})(\d)(\d{2})/);
  if (!match) {
    return null;
  }
  const [week, day, year] = match.slice(1).map(Number);
  if (week < 1 || week > 53 || day < 1 || day > 7) {
    return null;
  }
  const jan1 = new Date(Date.UTC(2000 + year, 0, 1));
  const firstSunday = Date.UTC(2000 + year, 0, 1 - jan1.getUTCDay());
  return new Date(firstSunday + ((week - 1) * 7 + day - 1) * 86_400_000).toISOString().slice(0, 10);
}

/** Robot preferences of a Gen3 robot (sounds and maintenance reminders, minutes). */
export function parsePreferences(raw) {
  const data = raw?.data ?? {};
  const minutes = (value) => (Number.isFinite(Number(value)) ? Number(value) : null);
  return {
    robotSounds: data.robotSounds === true,
    binMinutes: minutes(data.dirtbinAlertReminderInterval),
    filterMinutes: minutes(data.filterChangeReminderInterval),
    brushMinutes: minutes(data.brushChangeReminderInterval),
  };
}

/**
 * One cleaning of the Vacuula history, flattened. Gen3 rows carry the run the
 * robot reported (`run`); Gen4 rows are read for the date only (the partial
 * support of the D8 to D10).
 */
export function parseRun(row) {
  const run = row.run ?? {};
  const seconds = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0);
  const startedAt = run.start_at ?? row.timing?.start ?? null;
  const endedAt = run.end_at ?? row.timing?.end ?? null;
  const start = Date.parse(startedAt);
  const end = Date.parse(endedAt);
  return {
    id: String(row.id),
    // The map of a Gen3 run is stored under the run id.
    hasMap: Boolean(row.persistent_map),
    status: run.status ?? (row.cleaning_complete ? 'done' : null),
    error: run.error || null,
    launchedFrom: run.launched_from ?? row.started_by ?? null,
    startedAt: Number.isFinite(start) ? new Date(start).toISOString() : null,
    endedAt: Number.isFinite(end) ? new Date(end).toISOString() : null,
    durationSeconds:
      Number.isFinite(start) && Number.isFinite(end) && end > start ? (end - start) / 1000 : null,
    area: Number.isFinite(Number(run.cleaned_area)) ? Number(run.cleaned_area) : null,
    chargeStart: Number.isFinite(Number(run.run_charge_at_start))
      ? Number(run.run_charge_at_start)
      : null,
    chargeEnd: Number.isFinite(Number(run.run_charge_at_end))
      ? Number(run.run_charge_at_end)
      : null,
    batteryUsed: Number.isFinite(Number(row.battery_consumed))
      ? Number(row.battery_consumed)
      : null,
    mode: Object.keys(GEN3_MODES).find((key) => GEN3_MODES[key] === Number(run.mode)) ?? null,
    navigation:
      Object.keys(GEN3_NAVIGATION).find(
        (key) => GEN3_NAVIGATION[key] === Number(run.navigation_mode),
      ) ?? null,
    pauseSeconds: seconds(run.time_in_pause),
    errorSeconds: seconds(run.time_in_error),
    chargingSeconds: seconds(run.time_in_suspended_cleaning),
    pickedUp: seconds(run.picked_up_count),
  };
}

/**
 * Server address as the user typed it -> base URL: `192.168.1.20:8050` and
 * `http://192.168.1.20:8050/` both give `http://192.168.1.20:8050`.
 */
export function normalizeServerUrl(value) {
  const text = String(value ?? '').trim();
  if (text === '') {
    return '';
  }
  const withScheme = /^https?:\/\//i.test(text) ? text : `http://${text}`;
  return withScheme.replace(/\/+$/, '');
}

/**
 * A path segment for Vacuula. The server matches the raw path and never
 * decodes it: a run id such as `2026-12-16T19:25:18Z` must keep its colons
 * (`%3A` would name a folder that does not exist). Colons are allowed as is
 * in a path segment (RFC 3986 `pchar`); everything else is still escaped.
 */
export function pathSegment(value) {
  return encodeURIComponent(String(value)).replace(/%3A/gi, ':');
}

export class VacuulaClient {
  constructor({ fetchImpl = (...args) => globalThis.fetch(...args) } = {}) {
    this.fetch = fetchImpl;
    this.baseUrl = '';
    // serial -> { serial, name, generation, connected }
    this.robots = new Map();
  }

  setServer(url) {
    this.baseUrl = normalizeServerUrl(url);
    this.robots.clear();
  }

  async request(path, init = {}) {
    if (!this.baseUrl) {
      throw new VacuulaUnreachableError('Vacuula server address not configured');
    }
    try {
      return await this.fetch(`${this.baseUrl}${path}`, {
        ...init,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (err) {
      throw new VacuulaUnreachableError(`Vacuula server unreachable: ${err.message}`);
    }
  }

  /** The robots known to the server: `[{ serial, name, generation, connected }]`. */
  async listRobots() {
    const res = await this.request('/api/robots');
    if (!res.ok) {
      throw new VacuulaUnreachableError(`Vacuula robot list failed (HTTP ${res.status})`);
    }
    let body;
    try {
      body = await res.json();
    } catch {
      throw new VacuulaUnreachableError('Vacuula answered something that is not JSON');
    }
    this.robots.clear();
    for (const [serial, robot] of Object.entries(body ?? {})) {
      this.robots.set(serial, {
        serial,
        name: robot.name || null,
        generation: robot.type,
        connected: robot.connected === true,
      });
    }
    return [...this.robots.values()];
  }

  generationOf(serial) {
    const robot = this.robots.get(serial);
    if (!robot) {
      throw new RobotOfflineError(`Robot ${serial} is unknown to the Vacuula server`);
    }
    return robot.generation;
  }

  /** Relay one command to a robot, return the robot's answer. */
  async send(serial, command) {
    const res = await this.request(`/api/robot/${pathSegment(serial)}/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
    });
    let answer = {};
    try {
      answer = await res.json();
    } catch {
      // Empty or non-JSON body: the status says enough.
    }
    // Errors of the server itself come as { error: "..." }.
    if (res.status === 404 || res.status === 504 || answer?.error === 'Robot not connected') {
      throw new RobotOfflineError(`Robot ${serial} is not connected to Vacuula`);
    }
    if (!res.ok) {
      const reason = answer?.error ?? answer?.result ?? answer?.body?.message ?? '';
      throw new Error(`Robot ${serial} refused the command (HTTP ${res.status}) ${reason}`.trim());
    }
    return answer;
  }

  async getState(serial) {
    if (this.isGen4(serial)) {
      const answer = await this.send(serial, { ability: 'state.show' });
      return parseGen4State(answer.body ?? {});
    }
    return parseGen3State(await this.send(serial, { cmd: 'getRobotState' }));
  }

  isGen4(serial) {
    return this.generationOf(serial) === GENERATION.GEN4;
  }

  /** Start a cleaning, see cleaningOptions() for the options. */
  startCleaning(serial, options) {
    const { mode, navigation, category, spotLength, spotWidth } = cleaningOptions(options);
    if (this.isGen4(serial)) {
      // No spot cleaning on the D8 to D10 through Vacuula: a whole run.
      return this.send(serial, {
        ability: 'cleaning.start',
        runs: [{ map: null, settings: { mode, navigation_mode: GEN4_NAVIGATION[navigation] } }],
      });
    }
    const params = {
      category: GEN3_CATEGORY[category],
      mode: GEN3_MODES[mode],
      navigationMode: GEN3_NAVIGATION[navigation],
    };
    if (category === 'spot') {
      params.spotWidth = spotWidth;
      params.spotHeight = spotLength;
    }
    return this.send(serial, { cmd: 'startCleaning', params });
  }

  stopCleaning(serial) {
    return this.isGen4(serial)
      ? this.send(serial, { ability: 'cleaning.cancel' })
      : this.send(serial, { cmd: 'stopCleaning' });
  }

  /** The robot plays a sound to be found. */
  findMe(serial) {
    return this.isGen4(serial)
      ? this.send(serial, { ability: 'utilities.find_me' })
      : this.send(serial, { cmd: 'findMe' });
  }

  // --- Gen3 only (the D8 to D10 get a partial support) ---------------------

  async getGeneralInfo(serial) {
    return parseGeneralInfo(serial, await this.send(serial, { cmd: 'getGeneralInfo' }));
  }

  async getPreferences(serial) {
    return parsePreferences(await this.send(serial, { cmd: 'getPreferences' }));
  }

  /** Write the robot preferences; `changes` uses the parsePreferences() names. */
  async setPreferences(serial, changes) {
    const current = await this.getPreferences(serial);
    const next = { ...current, ...changes };
    await this.send(serial, {
      cmd: 'setPreferences',
      params: {
        robotSounds: next.robotSounds,
        dirtbinAlertReminderInterval: next.binMinutes,
        filterChangeReminderInterval: next.filterMinutes,
        brushChangeReminderInterval: next.brushMinutes,
      },
    });
    return next;
  }

  /** The cleanings Vacuula recorded for a robot, the most recent first. */
  async listRuns(serial) {
    const rows = await this.getJson(`/api/robot/${pathSegment(serial)}/runs`);
    return (Array.isArray(rows) ? rows : [])
      .map(parseRun)
      .sort((a, b) => String(b.startedAt ?? '').localeCompare(String(a.startedAt ?? '')));
  }

  /**
   * The two grids of a Gen3 run: the floor (walls, free space) and the path,
   * aligned cell for cell. The floor is null when Vacuula has none.
   */
  async getRunMaps(serial, runId) {
    const base = `/api/robot/${pathSegment(serial)}`;
    const path = await this.getJson(`${base}/run/${pathSegment(runId)}`);
    let floor = null;
    try {
      floor = await this.getJson(`${base}/maps/${pathSegment(runId)}`);
    } catch {
      // A run without a floor map still has its path.
    }
    return { floor, path };
  }

  async getJson(path) {
    const res = await this.request(path);
    if (!res.ok) {
      throw new Error(`Vacuula request ${path} failed (HTTP ${res.status})`);
    }
    return res.json();
  }

  pauseCleaning(serial) {
    return this.isGen4(serial)
      ? this.send(serial, { ability: 'cleaning.pause' })
      : this.send(serial, { cmd: 'pauseCleaning' });
  }

  resumeCleaning(serial) {
    return this.isGen4(serial)
      ? this.send(serial, { ability: 'cleaning.resume' })
      : this.send(serial, { cmd: 'resumeCleaning' });
  }

  sendToBase(serial) {
    return this.isGen4(serial)
      ? this.send(serial, { ability: 'navigation.return_to_base' })
      : this.send(serial, { cmd: 'sendToBase' });
  }
}
