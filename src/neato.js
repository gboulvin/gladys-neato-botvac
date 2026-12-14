// -----------------------------------------------------------------------------
// Neato cloud client (the same two services the official app and Home
// Assistant's `pybotvac` library talk to):
//   - Beehive (account): login, list of the robots with their serial and
//     secret key;
//   - Nucleo (robots): commands and state, each request signed with the
//     robot's secret key (HMAC-SHA256).
//
// Only `fetch` is used (Node 22), injectable for the tests, which never touch
// the network. The password is sent to Beehive only, never logged, never
// stored: the session token lives in memory and is renewed on a 401.
// -----------------------------------------------------------------------------

import { createHmac, randomBytes } from 'node:crypto';

const BEEHIVE_URL = 'https://beehive.neatocloud.com';
const NUCLEO_URL = 'https://nucleo.neatocloud.com';

export class NeatoAuthError extends Error {}
// The robot is switched off, out of Wi-Fi or unknown to the cloud.
export class NeatoOfflineError extends Error {}

/**
 * Robot state, flattened from the `getRobotState` answer.
 * `state`: 1 idle, 2 busy, 3 paused, 4 error. `action`: what a busy robot does.
 */
export function parseRobotState(raw) {
  const details = raw.details ?? {};
  const state = Number(raw.state);
  // Action 4 (docking) is "busy" but not a cleaning run.
  const cleaning = state === 2 && Number(raw.action) !== 4;
  return {
    state,
    action: Number(raw.action ?? 0),
    cleaning,
    docking: state === 2 && Number(raw.action) === 4,
    paused: state === 3,
    idle: state === 1,
    error: raw.error ?? null,
    alert: raw.alert ?? null,
    battery: Number.isFinite(Number(details.charge)) ? Number(details.charge) : null,
    charging: details.isCharging === true,
    docked: details.isDocked === true,
  };
}

export class NeatoClient {
  constructor({ fetchImpl = (...args) => globalThis.fetch(...args), now = () => new Date() } = {}) {
    this.fetch = fetchImpl;
    this.now = now;
    this.credentials = null;
    this.token = null;
    this.robots = new Map();
  }

  setCredentials(email, password) {
    this.credentials = { email, password };
    this.token = null;
    this.robots.clear();
  }

  async login() {
    if (!this.credentials?.email || !this.credentials?.password) {
      throw new NeatoAuthError('Neato account not configured');
    }
    const res = await this.fetch(`${BEEHIVE_URL}/sessions`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.neato.beehive.v1+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: this.credentials.email,
        password: this.credentials.password,
        platform: 'ios',
        token: randomBytes(32).toString('hex'),
      }),
    });
    if (res.status === 401 || res.status === 403 || res.status === 400) {
      throw new NeatoAuthError('Neato login refused: check the e-mail and the password');
    }
    if (!res.ok) {
      throw new Error(`Neato login failed (HTTP ${res.status})`);
    }
    const body = await res.json();
    if (!body.access_token) {
      throw new NeatoAuthError('Neato login returned no token');
    }
    this.token = body.access_token;
  }

  async beehive(path) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      if (!this.token) {
        await this.login();
      }
      const res = await this.fetch(`${BEEHIVE_URL}${path}`, {
        headers: {
          Accept: 'application/vnd.neato.beehive.v1+json',
          Authorization: `Token token=${this.token}`,
        },
      });
      if (res.status === 401 && attempt === 0) {
        this.token = null; // expired session: log in again once
        continue;
      }
      if (!res.ok) {
        throw new Error(`Neato account request failed (HTTP ${res.status})`);
      }
      return res.json();
    }
    throw new NeatoAuthError('Neato session refused');
  }

  /** The robots of the account: `[{ serial, name, model }]` (secret keys stay inside). */
  async listRobots() {
    const dashboard = await this.beehive('/dashboard');
    this.robots.clear();
    for (const robot of dashboard.robots ?? []) {
      this.robots.set(robot.serial, robot);
    }
    return [...this.robots.values()].map(({ serial, name, model }) => ({ serial, name, model }));
  }

  // Signed request to one robot. `cmd` is a Nucleo command name.
  async send(serial, cmd, params) {
    const robot = this.robots.get(serial);
    if (!robot) {
      throw new NeatoOfflineError(`Unknown robot ${serial}`);
    }
    const body = JSON.stringify({ reqId: '1', cmd, ...(params ? { params } : {}) });
    const date = this.now().toUTCString();
    const signature = createHmac('sha256', robot.secret_key)
      .update(`${serial.toLowerCase()}\n${date}\n${body}`)
      .digest('hex');
    const res = await this.fetch(`${NUCLEO_URL}/vendors/neato/robots/${serial}/messages`, {
      method: 'POST',
      headers: {
        Accept: 'application/vnd.neato.nucleo.v1',
        'Content-Type': 'application/json',
        Date: date,
        Authorization: `NEATOAPP ${signature}`,
      },
      body,
    });
    if (res.status === 404) {
      throw new NeatoOfflineError(`Robot ${serial} is unreachable`);
    }
    if (!res.ok) {
      throw new Error(`Neato robot request failed (HTTP ${res.status})`);
    }
    const answer = await res.json();
    if (answer.result && answer.result !== 'ok') {
      throw new Error(`Neato refused ${cmd}: ${answer.message ?? answer.result}`);
    }
    return answer;
  }

  async getState(serial) {
    return parseRobotState(await this.send(serial, 'getRobotState'));
  }

  // Mode: 1 eco, 2 turbo. Navigation: 1 normal, 2 extra care, 3 deep.
  startCleaning(serial, { mode = 2, navigationMode = 1 } = {}) {
    return this.send(serial, 'startCleaning', { category: 2, mode, navigationMode });
  }

  pauseCleaning(serial) {
    return this.send(serial, 'pauseCleaning');
  }

  resumeCleaning(serial) {
    return this.send(serial, 'resumeCleaning');
  }

  sendToBase(serial) {
    return this.send(serial, 'sendToBase');
  }
}
