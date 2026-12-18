// Fake Vacuula server for the tests: a `fetch` replacement that never touches
// the network. One Gen3 robot (Nucleo commands, raw answers) and one Gen4 robot
// (abilities, { code, body } answers). `calls` records the commands received.
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// The robot store writes under DATA_DIR (/data in the container): the tests
// get a temporary directory, never /data.
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'neato-botvac-'));

export const GEN3_SERIAL = 'OPS12345-0123456789ab';
export const GEN4_SERIAL = 'GPC9876543';

export function createFakeVacuula() {
  const fake = {
    calls: [],
    requests: [],
    down: false,
    robots: {
      [GEN3_SERIAL]: { type: 'neato.gen3', name: 'Rosie', connected: true },
      [GEN4_SERIAL]: { type: 'neato.gen4', name: null, connected: true },
    },
    // Raw `getRobotState` answer of the Gen3 robot.
    state: {
      result: 'ok',
      state: 1,
      action: 0,
      details: { charge: 80, isCharging: true, isDocked: true },
      availableCommands: { start: true, stop: false, pause: false, resume: false, goToBase: false },
    },
    // Body of the `state.show` answer of the Gen4 robot.
    gen4State: {
      state: 'idle',
      action: 'invalid',
      errors: null,
      details: { charge: 90, is_charging: false, is_docked: true },
    },
    refuse: false,
    // `getGeneralInfo` and `getPreferences` data of the Gen3 robot.
    info: {
      productNumber: '945-0225',
      serial: GEN3_SERIAL,
      model: 'BotVacD7Connected',
      firmware: '4.5.3-189',
      battery: { totalCharges: 412, manufacturingDate: '2018-05-01' },
    },
    preferences: {
      robotSounds: true,
      dirtbinAlertReminderInterval: 90,
      filterChangeReminderInterval: 2 * 43200,
      brushChangeReminderInterval: 6 * 43200,
    },
    // Vacuula history rows of the Gen3 robot, and the grids of their maps.
    runs: [
      {
        id: '2026-12-14T09:00:00Z',
        robot: GEN3_SERIAL,
        persistent_map: '2026-12-14T09:00:00Z',
        run: {
          status: 'complete',
          launched_from: 'button',
          error: '',
          category: 2,
          mode: 2,
          navigation_mode: 1,
          start_at: '2026-12-14T09:00:00Z',
          end_at: '2026-12-14T09:18:00Z',
          run_charge_at_start: 94,
          run_charge_at_end: 80,
          time_in_pause: 0,
          time_in_error: 0,
          time_in_suspended_cleaning: 0,
          cleaned_area: 18.8,
          picked_up_count: 0,
        },
      },
      {
        id: '2026-12-12T09:00:00Z',
        robot: GEN3_SERIAL,
        persistent_map: null,
        run: {
          status: 'error',
          launched_from: 'app',
          error: 'ui_error_brush_stuck',
          category: 2,
          mode: 1,
          navigation_mode: 2,
          start_at: '2026-12-12T09:00:00Z',
          end_at: '2026-12-12T09:40:00Z',
          run_charge_at_start: 100,
          run_charge_at_end: 70,
          time_in_pause: 300,
          time_in_error: 120,
          time_in_suspended_cleaning: 0,
          cleaned_area: 25,
          picked_up_count: 1,
        },
      },
    ],
    // 8 x 6 grids: a room with walls (2), free cells (1), a path and the dock.
    floor: {
      width: 8,
      height: 6,
      downsample: 1,
      map_type: 'floor',
      rle: [
        [2, 9],
        [1, 6],
        [2, 2],
        [1, 6],
        [2, 2],
        [1, 6],
        [2, 2],
        [1, 6],
        [2, 9],
      ],
    },
    path: {
      width: 8,
      height: 6,
      downsample: 1,
      map_type: 'run',
      rle: [
        [128, 9],
        [50, 4],
        [128, 4],
        [50, 1],
        [128, 5],
        [100, 1],
        [128, 24],
      ],
    },
  };
  const reply = (status, body) => ({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  });
  fake.fetch = async (url, init = {}) => {
    fake.requests.push({ url, init });
    if (fake.down) {
      throw new TypeError('fetch failed');
    }
    const { pathname } = new URL(url);
    if (pathname === '/api/robots') {
      return reply(200, fake.robots);
    }
    const match = pathname.match(/^\/api\/robot\/(.+)\/command$/);
    if (match && init.method === 'POST') {
      const serial = decodeURIComponent(match[1]);
      const robot = fake.robots[serial];
      if (!robot) return reply(404, { error: 'Robot not found' });
      if (!robot.connected) return reply(400, { error: 'Robot not connected' });
      const command = JSON.parse(init.body);
      fake.calls.push({ serial, ...command });
      if (robot.type === 'neato.gen4') {
        if (fake.refuse) return reply(409, { type: 'response', code: 409, body: {} });
        const body = command.ability === 'state.show' ? fake.gen4State : {};
        return reply(200, { type: 'response', id: 'x', code: 200, body });
      }
      if (fake.refuse) return reply(400, { result: 'not_on_charge_base' });
      if (command.cmd === 'getRobotState') return reply(200, fake.state);
      if (command.cmd === 'getGeneralInfo') return reply(200, { result: 'ok', data: fake.info });
      if (command.cmd === 'getPreferences') {
        return reply(200, { result: 'ok', data: fake.preferences });
      }
      if (command.cmd === 'setPreferences') {
        fake.preferences = { ...fake.preferences, ...command.params };
      }
      return reply(200, { result: 'ok' });
    }
    const history = pathname.match(/^\/api\/robot\/([^/]+)\/(runs|run|maps)(?:\/([^/]+))?$/);
    if (history) {
      const [, serial, kind, id] = history;
      const robot = fake.robots[decodeURIComponent(serial)];
      if (!robot) return reply(404, { error: 'Robot not found' });
      if (kind === 'runs') {
        return reply(200, robot.type === 'neato.gen3' ? fake.runs : []);
      }
      // Like Vacuula, the raw path is matched, never decoded: an id sent as
      // `2026-12-14T09%3A00%3A00Z` is not found.
      const run = fake.runs.find((row) => String(row.id) === id);
      if (!run) return reply(404, { error: 'Not Found' });
      if (kind === 'maps') return fake.floor ? reply(200, fake.floor) : reply(404, {});
      return fake.path ? reply(200, fake.path) : reply(404, { error: 'Map not found' });
    }
    return reply(404, { error: 'Not Found' });
  };
  return fake;
}
