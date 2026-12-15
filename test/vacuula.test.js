import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  RobotOfflineError,
  VacuulaClient,
  VacuulaUnreachableError,
  normalizeServerUrl,
  parseGen3State,
  parseGen4State,
} from '../src/vacuula.js';
import { GEN3_SERIAL, GEN4_SERIAL, createFakeVacuula } from './fixtures.js';

async function clientFor(fake, url = '192.168.1.20:8050') {
  const client = new VacuulaClient({ fetchImpl: fake.fetch });
  client.setServer(url);
  await client.listRobots();
  return client;
}

test('normalizeServerUrl adds the scheme and drops the trailing slash', () => {
  assert.equal(normalizeServerUrl(' 10.0.0.2:8050/ '), 'http://10.0.0.2:8050');
  assert.equal(normalizeServerUrl('HTTPS://vac.lan//'), 'HTTPS://vac.lan');
  assert.equal(normalizeServerUrl(''), '');
  assert.equal(normalizeServerUrl(undefined), '');
});

test('parseGen3State tells cleaning, docking, paused and error apart', () => {
  assert.equal(parseGen3State({ state: 2, action: 1 }).cleaning, true);
  const docking = parseGen3State({ state: 2, action: 4 });
  assert.deepEqual([docking.cleaning, docking.docking, docking.busy], [false, true, true]);
  assert.equal(parseGen3State({ state: 3, action: 1 }).paused, true);
  assert.equal(parseGen3State({ state: 4, error: 'ui_error_stuck' }).error, 'ui_error_stuck');
  assert.equal(parseGen3State({ state: 1, error: '' }).error, null);
  const idle = parseGen3State({
    state: 1,
    details: { charge: 55, isCharging: true, isDocked: true },
  });
  assert.deepEqual([idle.idle, idle.battery, idle.charging, idle.docked], [true, 55, true, true]);
});

test('parseGen4State reads the textual states of the D8 to D10', () => {
  const cleaning = parseGen4State({ state: 'busy', action: 'cleaning', details: { charge: 70 } });
  assert.deepEqual([cleaning.cleaning, cleaning.busy, cleaning.battery], [true, true, 70]);
  assert.equal(parseGen4State({ state: 'busy', action: 'docking' }).docking, true);
  assert.equal(parseGen4State({ state: 'paused' }).paused, true);
  const error = parseGen4State({ state: 'error', errors: [{ code: 'lw_hanging' }] });
  assert.equal(error.error, 'lw_hanging');
  assert.equal(parseGen4State({ state: 'error', errors: null }).error, 'error');
  const idle = parseGen4State({
    state: 'idle',
    details: { charge: 99, is_charging: true, is_docked: true },
  });
  assert.deepEqual([idle.idle, idle.charging, idle.docked, idle.battery], [true, true, true, 99]);
  assert.equal(parseGen4State({}).battery, null);
});

test('listRobots reads the robots of the server with their generation', async () => {
  const fake = createFakeVacuula();
  fake.robots[GEN4_SERIAL].connected = false;
  const client = new VacuulaClient({ fetchImpl: fake.fetch });
  client.setServer('http://vacuula.lan:8050/');
  const robots = await client.listRobots();
  assert.equal(fake.requests[0].url, 'http://vacuula.lan:8050/api/robots');
  assert.deepEqual(robots, [
    { serial: GEN3_SERIAL, name: 'Rosie', generation: 'neato.gen3', connected: true },
    { serial: GEN4_SERIAL, name: null, generation: 'neato.gen4', connected: false },
  ]);
});

test('an unreachable or unconfigured server is a VacuulaUnreachableError', async () => {
  const fake = createFakeVacuula();
  fake.down = true;
  const client = new VacuulaClient({ fetchImpl: fake.fetch });
  await assert.rejects(client.listRobots(), VacuulaUnreachableError);
  client.setServer('10.0.0.2:8050');
  await assert.rejects(client.listRobots(), VacuulaUnreachableError);
});

test('Gen3 robots get the Nucleo commands', async () => {
  const fake = createFakeVacuula();
  const client = await clientFor(fake);
  const state = await client.getState(GEN3_SERIAL);
  assert.deepEqual([state.idle, state.battery, state.docked], [true, 80, true]);
  await client.startCleaning(GEN3_SERIAL, { mode: 'eco' });
  await client.pauseCleaning(GEN3_SERIAL);
  await client.resumeCleaning(GEN3_SERIAL);
  await client.sendToBase(GEN3_SERIAL);
  assert.deepEqual(
    fake.calls.map(({ cmd }) => cmd),
    ['getRobotState', 'startCleaning', 'pauseCleaning', 'resumeCleaning', 'sendToBase'],
  );
  assert.deepEqual(fake.calls[1].params, { category: 2, mode: 1, navigationMode: 1 });
  const { url, init } = fake.requests.at(-1);
  assert.equal(url, `http://192.168.1.20:8050/api/robot/${GEN3_SERIAL}/command`);
  assert.equal(init.method, 'POST');
});

test('Gen4 robots get the abilities', async () => {
  const fake = createFakeVacuula();
  const client = await clientFor(fake);
  const state = await client.getState(GEN4_SERIAL);
  assert.deepEqual([state.idle, state.battery], [true, 90]);
  await client.startCleaning(GEN4_SERIAL, { mode: 'eco' });
  await client.pauseCleaning(GEN4_SERIAL);
  await client.resumeCleaning(GEN4_SERIAL);
  await client.sendToBase(GEN4_SERIAL);
  assert.deepEqual(
    fake.calls.map(({ ability }) => ability),
    [
      'state.show',
      'cleaning.start',
      'cleaning.pause',
      'cleaning.resume',
      'navigation.return_to_base',
    ],
  );
  assert.deepEqual(fake.calls[1].runs, [
    { map: null, settings: { mode: 'eco', navigation_mode: 'normal' } },
  ]);
});

test('a disconnected or unknown robot raises RobotOfflineError', async () => {
  const fake = createFakeVacuula();
  const client = await clientFor(fake);
  fake.robots[GEN3_SERIAL].connected = false;
  await assert.rejects(client.getState(GEN3_SERIAL), RobotOfflineError);
  await assert.rejects(client.getState('NOPE'), RobotOfflineError);
});

test('a command the robot refuses is an error, not an offline robot', async () => {
  const fake = createFakeVacuula();
  const client = await clientFor(fake);
  fake.refuse = true;
  await assert.rejects(client.sendToBase(GEN3_SERIAL), (err) => {
    assert.ok(!(err instanceof RobotOfflineError));
    assert.match(err.message, /not_on_charge_base/);
    return true;
  });
  await assert.rejects(client.sendToBase(GEN4_SERIAL), /HTTP 409/);
});
