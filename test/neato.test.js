import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { NeatoAuthError, NeatoClient, NeatoOfflineError, parseRobotState } from '../src/neato.js';
import { createFakeNeato } from './fixtures.js';

function clientFor(fake, password = 'good') {
  const client = new NeatoClient({
    fetchImpl: fake.fetch,
    now: () => new Date('2026-01-01T10:00:00Z'),
  });
  client.setCredentials('a@b.c', password);
  return client;
}

test('parseRobotState tells cleaning, docking, paused and error apart', () => {
  assert.equal(parseRobotState({ state: 2, action: 1 }).cleaning, true);
  const docking = parseRobotState({ state: 2, action: 4 });
  assert.equal(docking.cleaning, false);
  assert.equal(docking.docking, true);
  assert.equal(parseRobotState({ state: 3, action: 1 }).paused, true);
  assert.equal(parseRobotState({ state: 4, error: 'ui_error_stuck' }).error, 'ui_error_stuck');
  const idle = parseRobotState({
    state: 1,
    details: { charge: 55, isCharging: true, isDocked: true },
  });
  assert.deepEqual([idle.idle, idle.battery, idle.charging, idle.docked], [true, 55, true, true]);
});

test('listRobots logs in and never exposes the secret key', async () => {
  const fake = createFakeNeato();
  const robots = await clientFor(fake).listRobots();
  assert.deepEqual(robots, [{ serial: 'OPS12345', name: 'Rosie', model: 'BotVacD7' }]);
});

test('a wrong password is an authentication error', async () => {
  await assert.rejects(clientFor(createFakeNeato(), 'bad').listRobots(), NeatoAuthError);
});

test('an expired session logs in again once', async () => {
  const fake = createFakeNeato();
  fake.expireToken = true;
  const robots = await clientFor(fake).listRobots();
  assert.equal(robots.length, 1);
  assert.equal(fake.logins, 2);
});

test('robot requests are signed with the HMAC of the secret key', async () => {
  const fake = createFakeNeato();
  const client = clientFor(fake);
  await client.listRobots();
  await client.pauseCleaning('OPS12345');
  const { init } = fake.requests.at(-1);
  const expected = createHmac('sha256', 's3cret')
    .update(`ops12345\n${init.headers.Date}\n${init.body}`)
    .digest('hex');
  assert.equal(init.headers.Authorization, `NEATOAPP ${expected}`);
  assert.deepEqual(fake.calls.at(-1), { cmd: 'pauseCleaning', params: undefined });
});

test('startCleaning sends the house category with the mode', async () => {
  const fake = createFakeNeato();
  const client = clientFor(fake);
  await client.listRobots();
  await client.startCleaning('OPS12345', { mode: 1 });
  assert.deepEqual(fake.calls.at(-1).params, { category: 2, mode: 1, navigationMode: 1 });
});

test('an unreachable robot raises NeatoOfflineError', async () => {
  const fake = createFakeNeato();
  const client = clientFor(fake);
  await client.listRobots();
  fake.offline = true;
  await assert.rejects(client.getState('OPS12345'), NeatoOfflineError);
});
