// Fake Neato cloud for the tests: a `fetch` replacement that never touches the
// network. `robot.state` is the raw `getRobotState` answer, `calls` records the
// Nucleo commands received.
export function createFakeNeato() {
  const fake = {
    logins: 0,
    calls: [],
    requests: [],
    expireToken: false,
    offline: false,
    robot: { serial: 'OPS12345', secret_key: 's3cret', name: 'Rosie', model: 'BotVacD7' },
    state: {
      state: 1,
      action: 0,
      details: { charge: 80, isCharging: true, isDocked: true },
    },
  };
  const json = (status, body) => ({
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
  });
  fake.fetch = async (url, init = {}) => {
    fake.requests.push({ url, init });
    if (url.endsWith('/sessions')) {
      fake.logins += 1;
      const { password } = JSON.parse(init.body);
      return password === 'good' ? json(201, { access_token: `tok${fake.logins}` }) : json(401, {});
    }
    if (url.endsWith('/dashboard')) {
      if (fake.expireToken) {
        fake.expireToken = false;
        return json(401, {});
      }
      return json(200, { robots: [fake.robot] });
    }
    if (url.includes('/messages')) {
      if (fake.offline) return json(404, {});
      const { cmd, params } = JSON.parse(init.body);
      fake.calls.push({ cmd, params });
      if (cmd === 'getRobotState') return json(200, { result: 'ok', ...fake.state });
      return json(200, { result: 'ok' });
    }
    return json(500, {});
  };
  return fake;
}
