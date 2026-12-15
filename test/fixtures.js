// Fake Vacuula server for the tests: a `fetch` replacement that never touches
// the network. One Gen3 robot (Nucleo commands, raw answers) and one Gen4 robot
// (abilities, { code, body } answers). `calls` records the commands received.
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
    },
    // Body of the `state.show` answer of the Gen4 robot.
    gen4State: {
      state: 'idle',
      action: 'invalid',
      errors: null,
      details: { charge: 90, is_charging: false, is_docked: true },
    },
    refuse: false,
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
      return reply(200, { result: 'ok' });
    }
    return reply(404, { error: 'Not Found' });
  };
  return fake;
}
