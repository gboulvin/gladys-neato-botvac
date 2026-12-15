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
  };
}

// Cleaning modes of the scene action, per generation.
const GEN3_MODES = { eco: 1, turbo: 2 };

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
    const res = await this.request(`/api/robot/${encodeURIComponent(serial)}/command`, {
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
    if (this.generationOf(serial) === GENERATION.GEN4) {
      const answer = await this.send(serial, { ability: 'state.show' });
      return parseGen4State(answer.body ?? {});
    }
    return parseGen3State(await this.send(serial, { cmd: 'getRobotState' }));
  }

  /** `mode`: 'eco' or 'turbo'. A whole-house cleaning, normal navigation. */
  startCleaning(serial, { mode = 'turbo' } = {}) {
    if (this.generationOf(serial) === GENERATION.GEN4) {
      return this.send(serial, {
        ability: 'cleaning.start',
        runs: [{ map: null, settings: { mode, navigation_mode: 'normal' } }],
      });
    }
    return this.send(serial, {
      cmd: 'startCleaning',
      // Category 2: house. Navigation 1: normal.
      params: { category: 2, mode: GEN3_MODES[mode] ?? GEN3_MODES.turbo, navigationMode: 1 },
    });
  }

  pauseCleaning(serial) {
    return this.generationOf(serial) === GENERATION.GEN4
      ? this.send(serial, { ability: 'cleaning.pause' })
      : this.send(serial, { cmd: 'pauseCleaning' });
  }

  resumeCleaning(serial) {
    return this.generationOf(serial) === GENERATION.GEN4
      ? this.send(serial, { ability: 'cleaning.resume' })
      : this.send(serial, { cmd: 'resumeCleaning' });
  }

  sendToBase(serial) {
    return this.generationOf(serial) === GENERATION.GEN4
      ? this.send(serial, { ability: 'navigation.return_to_base' })
      : this.send(serial, { cmd: 'sendToBase' });
  }
}
