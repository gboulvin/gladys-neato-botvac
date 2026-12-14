import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { NeatoClient } from '../src/neato.js';
import { RobotService, SCENE_TRIGGER, humanizeCode } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { ROBOT_WIDGET, WIDGETS, describeState } from '../src/widgets.js';
import { normalizeConfig } from '../src/config.js';
import { createFakeNeato } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);

async function setup() {
  const neato = createFakeNeato();
  const gladys = createFakeGladys();
  const client = new NeatoClient({ fetchImpl: neato.fetch });
  const service = new RobotService(gladys, client);
  service.setCredentials('a@b.c', 'good');
  const devices = await service.discover();
  return { neato, gladys, service, devices, id: devices[0].external_id };
}

test('discovery publishes one valid device per robot, keyed by serial', async () => {
  const { gladys, devices, id } = await setup();
  assert.equal(devices.length, 1);
  assert.equal(id, gladys.externalIds('vacuum', 'OPS12345').device);
  await gladys.publishDiscoveredDevices(devices); // the fake refuses a feature without min/max...
  for (const feature of devices[0].features) {
    assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), feature.name);
    assert.equal(typeof feature.read_only, 'boolean');
    assert.equal(typeof feature.has_feedback, 'boolean');
  }
});

test('refresh publishes the battery and the cleaning state', async () => {
  const { neato, gladys, service, id } = await setup();
  neato.state = { state: 2, action: 1, details: { charge: 61 } };
  await service.refresh('OPS12345');
  assert.equal(gladys.fake.lastState(`${id}:battery`), 61);
  assert.equal(gladys.fake.lastState(`${id}:cleaning`), 1);
});

test('triggers fire on transitions only, and carry declared keys', async () => {
  const { neato, gladys, service } = await setup();
  neato.state = { state: 2, action: 1, details: { charge: 70 } };
  await service.refresh('OPS12345');
  assert.equal(gladys.fake.sceneEvents.length, 0, 'first read, nothing finished');
  neato.state = { state: 1, action: 0, details: { charge: 60 } };
  await service.refresh('OPS12345');
  await service.refresh('OPS12345');
  assert.equal(gladys.fake.sceneEvents.length, 1);
  assert.equal(gladys.fake.sceneEvents[0].key, SCENE_TRIGGER.CLEANING_FINISHED);

  neato.state = { state: 4, error: 'ui_error_dust_bin_full', details: {} };
  await service.refresh('OPS12345');
  await service.refresh('OPS12345');
  const errors = gladys.fake.sceneEvents.filter((e) => e.key === SCENE_TRIGGER.ROBOT_ERROR);
  assert.equal(errors.length, 1, 'one event per new error');
  assert.equal(errors[0].data.error, 'dust bin full');

  for (const { key, data } of gladys.fake.sceneEvents) {
    const trigger = declarationOf('scene_triggers', key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    for (const k of Object.keys(data)) assert.ok(declared.includes(k), `${key}.${k} undeclared`);
  }
});

test('feature commands start, resume, pause and dock the robot', async () => {
  const { neato, service, id } = await setup();
  const device = { external_id: id };
  await service.setValue(device, { external_id: `${id}:cleaning` }, 1);
  assert.ok(neato.calls.some((c) => c.cmd === 'startCleaning'));
  neato.state = { state: 3, action: 1, details: {} };
  await service.refresh('OPS12345');
  await service.setValue(device, { external_id: `${id}:cleaning` }, 1);
  assert.ok(neato.calls.some((c) => c.cmd === 'resumeCleaning'));
  await service.setValue(device, { external_id: `${id}:cleaning` }, 0);
  assert.ok(neato.calls.some((c) => c.cmd === 'pauseCleaning'));
  await service.setValue(device, { external_id: `${id}:dock` }, 1);
  assert.ok(neato.calls.some((c) => c.cmd === 'sendToBase'));
  await assert.rejects(service.setValue(device, { external_id: `${id}:nope` }, 1));
});

test('an offline robot is flagged and does not throw', async () => {
  const { neato, service } = await setup();
  neato.offline = true;
  assert.equal(await service.refresh('OPS12345'), undefined);
  assert.ok(service.offline.has('OPS12345'));
});

test('the poller reads at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  const { service, id } = await setup();
  const config = normalizeConfig({ poll_frequency: 120 });
  assert.equal(await service.poll({ external_id: id }, config), true);
  t.mock.timers.tick(60_000);
  assert.equal(await service.poll({ external_id: id }, config), false);
  t.mock.timers.tick(60_000);
  assert.equal(await service.poll({ external_id: id }, config), true);
  assert.equal(await service.poll({ external_id: 'unknown' }, config), false);
});

test('scene actions run the commands and return declared outputs', async () => {
  const { neato, service, id } = await setup();
  const outputs = await SCENE_ACTIONS.start_cleaning({
    fields: { device: id, mode: 'eco' },
    service,
  });
  assert.equal(neato.calls.find((c) => c.cmd === 'startCleaning').params.mode, 1);
  await SCENE_ACTIONS.pause_cleaning({ fields: { device: id }, service });
  await SCENE_ACTIONS.return_to_dock({ fields: { device: id }, service });
  assert.ok(['pauseCleaning', 'sendToBase'].every((cmd) => neato.calls.some((c) => c.cmd === cmd)));
  for (const key of keysOf(manifest.scene_actions)) {
    const declared = keysOf(declarationOf('scene_actions', key).outputs);
    assert.ok(declared.includes('done'), key);
  }
  assert.deepEqual(outputs, { done: true });
});

test('the widget content is valid, live and its buttons work', async () => {
  const { neato, gladys, service, devices, id } = await setup();
  await service.refresh('OPS12345');
  const widget = WIDGETS[ROBOT_WIDGET];
  const content = await widget.get(gladys, { settings: { vacuum: id }, service });
  assert.deepEqual(validateWidgetContent(content), []);
  const featureIds = devices[0].features.map((f) => f.external_id);
  for (const tile of content.components.filter((c) => c.device_feature)) {
    assert.ok(featureIds.includes(tile.device_feature));
  }
  const toast = await widget.action(gladys, {
    actionKey: 'dock',
    settings: { vacuum: id },
    service,
  });
  assert.ok(toast.en);
  assert.ok(neato.calls.some((c) => c.cmd === 'sendToBase'));
  await assert.rejects(
    widget.action(gladys, { actionKey: 'x', settings: { vacuum: id }, service }),
  );
});

test('describeState covers every state', () => {
  assert.equal(describeState(undefined, true).color, 'danger');
  assert.equal(describeState({ error: 'e' }, false).color, 'danger');
  assert.equal(describeState({ cleaning: true }, false).color, 'info');
  assert.equal(describeState({ paused: true }, false).color, 'warning');
  assert.equal(describeState({ docked: true }, false).color, 'success');
});

test('humanizeCode strips the prefix', () => {
  assert.equal(humanizeCode('ui_alert_dust_bin_full'), 'dust bin full');
});
