import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateWidgetContent, validateWidgetImage } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { VacuulaClient, parseGeneralInfo, parsePreferences, parseRun } from '../src/vacuula.js';
import { RobotService, SCENE_TRIGGER } from '../src/devices/index.js';
import { RobotStore, estimateMaintenance } from '../src/maintenance.js';
import { renderRunMap } from '../src/map.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import {
  HISTORY_WIDGET,
  INTERVAL_CHOICES,
  MAINTENANCE_WIDGET,
  QUICK_CLEAN_WIDGET,
  ROBOT_WIDGET,
  WIDGETS,
  WIDGET_ACTIONS,
} from '../src/widgets.js';
import { ROBOT_STATE_TEXT } from '../src/texts.js';
import { GEN3_SERIAL, GEN4_SERIAL, createFakeVacuula } from './fixtures.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const DAY = 86_400_000;

async function setup({ now } = {}) {
  const neato = createFakeVacuula();
  const gladys = createFakeGladys();
  const dir = await mkdtemp(join(tmpdir(), 'neato-store-'));
  const store = new RobotStore(join(dir, 'store.json'), now ? { now } : undefined);
  const service = new RobotService(gladys, new VacuulaClient({ fetchImpl: neato.fetch }), store, {
    dockDelayMs: 0,
  });
  service.setServer('192.168.1.20:8050');
  const devices = await service.discover();
  return {
    neato,
    gladys,
    service,
    store,
    gen3: devices[0].external_id,
    gen4: devices[1].external_id,
  };
}

const get = (service, key, settings, language = 'fr') =>
  WIDGETS[key].get(null, { settings, language, units: 'metric', service });
const act = (service, key, actionKey, { params = {}, settings, values }) =>
  WIDGETS[key].action(null, { actionKey, params, settings, values, service });
const buttons = (content) => content.components.filter((c) => c.type === 'button');
const keysOf = (content) => buttons(content).map((b) => b.action.key);

// --- Parsing ---------------------------------------------------------------

test('parseRun flattens a Gen3 history row', () => {
  const neato = createFakeVacuula();
  const run = parseRun(neato.runs[0]);
  assert.equal(run.id, '2026-12-14T09:00:00Z');
  assert.equal(run.hasMap, true);
  assert.equal(run.durationSeconds, 18 * 60);
  assert.equal(run.area, 18.8);
  assert.equal(run.mode, 'turbo');
  assert.equal(run.navigation, 'normal');
  assert.equal(parseRun(neato.runs[1]).hasMap, false);
});

test('parsePreferences and parseGeneralInfo read the robot answers', () => {
  const neato = createFakeVacuula();
  assert.deepEqual(parsePreferences({ data: neato.preferences }), {
    robotSounds: true,
    binMinutes: 90,
    filterMinutes: 86400,
    brushMinutes: 259200,
  });
  const info = parseGeneralInfo('OPS21318-0123', { data: neato.info });
  assert.equal(info.batteryCycles, 412);
  assert.equal(info.manufactured, '2018-05-22');
});

// --- Maps ------------------------------------------------------------------

test('a run map renders to a PNG the core accepts', async () => {
  const { service } = await setup();
  const [run] = await service.getRuns(GEN3_SERIAL);
  const key = service.imageKeyOf(GEN3_SERIAL, run);
  assert.match(key, /^[a-z0-9][a-z0-9-]{0,63}$/);
  const base64 = await service.renderImage(key);
  assert.deepEqual(validateWidgetImage(base64), []);
  // Without a floor map, the path alone still renders.
  const neato = createFakeVacuula();
  assert.deepEqual(
    validateWidgetImage(renderRunMap({ floor: null, path: neato.path }).toString('base64')),
    [],
  );
});

test('an unknown image key is refused', async () => {
  const { service } = await setup();
  await assert.rejects(service.renderImage('run-unknown'));
});

// --- Maintenance -----------------------------------------------------------

test('the estimates count cleaning minutes for the bin, time for the rest', () => {
  const now = Date.parse('2026-12-15T00:00:00Z');
  const runs = createFakeVacuula().runs.map(parseRun);
  const resets = {
    bin: '2026-12-01T00:00:00Z',
    filter: '2026-11-15T00:00:00Z',
    brush: '2026-12-15T00:00:00Z',
  };
  const estimates = estimateMaintenance(
    parsePreferences({ data: createFakeVacuula().preferences }),
    runs,
    resets,
    now,
  );
  const bin = estimates.find((e) => e.part === 'bin');
  // 18 min + (40 - 5 paused - 2 in error) min = 51 min of 90.
  assert.equal(Math.round(bin.usedMinutes), 51);
  assert.equal(bin.percentLeft, 43);
  const filter = estimates.find((e) => e.part === 'filter');
  assert.equal(filter.percentLeft, 50);
  assert.equal(filter.due, false);
});

test('maintenance_due fires once per part, until it is marked done', async () => {
  let now = Date.parse('2026-01-01T00:00:00Z');
  const { gladys, service, gen3 } = await setup({ now: () => now });
  await service.checkMaintenance(GEN3_SERIAL);
  assert.equal(gladys.fake.sceneEvents.length, 0);
  now += 70 * DAY; // past the 2-month filter interval
  await service.checkMaintenance(GEN3_SERIAL);
  await service.checkMaintenance(GEN3_SERIAL);
  const due = gladys.fake.sceneEvents.filter((e) => e.key === SCENE_TRIGGER.MAINTENANCE_DUE);
  assert.equal(due.length, 1);
  assert.equal(due[0].key, 'maintenance_due');
  const declared = manifest.scene_triggers.find((t) => t.key === 'maintenance_due');
  // The variables are the declared ones; the part matches a filter option.
  assert.deepEqual(Object.keys(due[0].data).sort(), ['device', 'part', 'robot']);
  assert.deepEqual(
    declared.variables.map((v) => v.key),
    ['robot', 'part'],
  );
  assert.equal(due[0].data.part, 'filter');
  assert.ok(
    declared.fields.find((f) => f.key === 'part').options.some((o) => o.value === 'filter'),
  );
  await service.maintenanceDone(gen3, 'filter');
  await service.checkMaintenance(GEN3_SERIAL);
  assert.equal(gladys.fake.sceneEvents.filter((e) => e.key === 'maintenance_due').length, 1);
});

test('the store survives a restart', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'neato-store-'));
  const file = join(dir, 'store.json');
  const first = new RobotStore(file);
  await first.setChoice(GEN3_SERIAL, { mode: 'eco', navigation: 'deep', category: 'house' });
  await first.markDone(GEN3_SERIAL, 'bin');
  const second = new RobotStore(file);
  assert.equal((await second.robot(GEN3_SERIAL)).choice.mode, 'eco');
});

// --- Robot widget ----------------------------------------------------------

test('every widget content is rendered as sent, in every state', async () => {
  const { neato, service, gen3, gen4 } = await setup();
  for (const state of [1, 2, 3]) {
    neato.state = { result: 'ok', state, action: 1, details: { charge: 50 } };
    await service.refresh(GEN3_SERIAL);
    for (const key of Object.keys(WIDGETS)) {
      for (const language of ['en', 'fr', 'de', 'es']) {
        for (const vacuum of [gen3, gen4, undefined]) {
          const content = await get(service, key, { vacuum }, language);
          assert.deepEqual(
            validateWidgetContent(content),
            [],
            `${key} ${state} ${language} ${vacuum}`,
          );
        }
      }
    }
  }
});

test('the robot widget follows the state of the robot', async () => {
  const { neato, service, gen3 } = await setup();
  await service.refresh(GEN3_SERIAL);
  // On its dock: no "Base" button.
  let content = await get(service, ROBOT_WIDGET, { vacuum: gen3 });
  assert.deepEqual(keysOf(content), ['start', 'clean', 'locate']);
  assert.ok(content.components.some((c) => c.type === 'image'));
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(status.items.some((item) => item.value === '18 min · 18,8 m² · 14 %'));

  neato.state = { result: 'ok', state: 2, action: 1, details: { charge: 50 } };
  await service.refresh(GEN3_SERIAL);
  content = await get(service, ROBOT_WIDGET, { vacuum: gen3 });
  assert.deepEqual(keysOf(content), ['pause', 'stop', 'dock', 'locate']);

  neato.state = { result: 'ok', state: 3, action: 1, details: { charge: 50 } };
  await service.refresh(GEN3_SERIAL);
  content = await get(service, ROBOT_WIDGET, { vacuum: gen3, map: 'none' });
  assert.deepEqual(keysOf(content), ['start', 'stop', 'dock', 'locate']);
  assert.ok(!content.components.some((c) => c.type === 'image'));
});

test('a robot idle away from its dock gets no "Base" button, and says why', async () => {
  const { neato, service, gen3 } = await setup();
  // What a D5 reports after a cleaning stopped away from its dock.
  neato.state = {
    result: 'ok',
    state: 1,
    action: 0,
    details: { charge: 35, isDocked: false },
    availableCommands: { start: true, pause: false, goToBase: false },
  };
  await service.refresh(GEN3_SERIAL);
  const content = await get(service, ROBOT_WIDGET, { vacuum: gen3 });
  assert.deepEqual(keysOf(content), ['start', 'clean', 'locate']);
  neato.calls.length = 0;
  await assert.rejects(
    act(service, ROBOT_WIDGET, WIDGET_ACTIONS.DOCK, { settings: { vacuum: gen3 } }),
    /only returns to its dock/,
  );
  assert.ok(!neato.calls.some((c) => c.cmd === 'sendToBase'));
});

test('run ids keep their colons in the Vacuula paths', async () => {
  const { neato, service } = await setup();
  const [run] = await service.getRuns(GEN3_SERIAL);
  await service.renderImage(service.imageKeyOf(GEN3_SERIAL, run));
  const paths = neato.requests.map((r) => new URL(r.url).pathname);
  assert.ok(paths.includes(`/api/robot/${GEN3_SERIAL}/run/2026-12-14T09:00:00Z`));
  assert.ok(paths.includes(`/api/robot/${GEN3_SERIAL}/maps/2026-12-14T09:00:00Z`));
});

test('the "Clean…" form starts with its values, and they become the defaults', async () => {
  const { neato, service, gen3 } = await setup();
  await service.refresh(GEN3_SERIAL);
  neato.calls.length = 0;
  await act(service, ROBOT_WIDGET, WIDGET_ACTIONS.CLEAN, {
    settings: { vacuum: gen3 },
    values: { zone: 'spot_300x150', mode: 'eco', navigation: 'deep' },
  });
  const start = neato.calls.find((c) => c.cmd === 'startCleaning');
  assert.deepEqual(start.params, {
    category: 3,
    mode: 1,
    navigationMode: 3,
    spotWidth: 150,
    spotHeight: 300,
  });
  neato.state = { result: 'ok', state: 1, action: 0, details: {} };
  await service.refresh(GEN3_SERIAL);
  const content = await get(service, ROBOT_WIDGET, { vacuum: gen3 });
  const form = buttons(content).find((b) => b.action.key === 'clean').action.fields;
  assert.deepEqual(
    form.map((f) => f.default),
    ['spot_300x150', 'eco', 'deep'],
  );
  // The size last used is offered next to the presets.
  const zone = form.find((f) => f.key === 'zone');
  assert.ok(
    zone.options.some((o) => o.value === 'spot_300x150' && o.label.fr === 'Ciblé 3 × 1,5 m'),
  );
  // One status row per setting.
  const rows = content.components.find((c) => c.type === 'status').items;
  assert.deepEqual(
    rows.slice(0, 3).map((row) => [row.label, row.value]),
    [
      ['Zone', 'Ciblé 3 × 1,5 m'],
      ['Puissance', 'Éco'],
      ['Navigation', 'Profonde'],
    ],
  );
  // An older core relays the tap without the form: refused.
  await assert.rejects(
    act(service, ROBOT_WIDGET, WIDGET_ACTIONS.CLEAN, { settings: { vacuum: gen3 } }),
  );
});

test('the form of 1.4.0, still open on a dashboard, still works', async () => {
  const { neato, service, gen3 } = await setup();
  await service.refresh(GEN3_SERIAL);
  await act(service, ROBOT_WIDGET, WIDGET_ACTIONS.CLEAN, {
    settings: { vacuum: gen3 },
    values: { category: 'house', mode: 'turbo', navigation: 'normal' },
  });
  assert.equal(neato.calls.find((c) => c.cmd === 'startCleaning').params.category, 2);
});

test('the spot size of the widget settings is offered, and kept within 1 to 4 m', async () => {
  const { service, gen3 } = await setup();
  await service.refresh(GEN3_SERIAL);
  const content = await get(service, ROBOT_WIDGET, {
    vacuum: gen3,
    spot_length: 250,
    spot_width: 900,
  });
  const zone = buttons(content)
    .find((b) => b.action.key === 'clean')
    .action.fields.find((f) => f.key === 'zone');
  assert.ok(zone.options.some((o) => o.value === 'spot_250x400'));
});

test('the state tile fits and follows the state', async () => {
  const { neato, service, gen3 } = await setup();
  const cases = [
    [{ state: 2, action: 1 }, 'info', 'wind'],
    [{ state: 2, action: 4 }, 'info', 'corner-down-left'],
    [{ state: 3, action: 1 }, 'warning', 'pause-circle'],
    [{ state: 4, action: 0, error: 'ui_error_brush_stuck' }, 'danger', 'alert-triangle'],
    [{ state: 1, action: 0, details: { isDocked: true } }, 'success', 'home'],
  ];
  for (const [state, color, icon] of cases) {
    neato.state = { result: 'ok', details: {}, ...state };
    await service.refresh(GEN3_SERIAL);
    for (const language of ['en', 'fr', 'de', 'es']) {
      const content = await get(service, ROBOT_WIDGET, { vacuum: gen3 }, language);
      const tile = content.components.find((c) => c.type === 'value');
      assert.equal(tile.color, color);
      assert.equal(tile.icon, icon);
      const text = typeof tile.value === 'string' ? tile.value : tile.value[language];
      assert.ok(text.length <= 12, `${language}: ${text}`);
    }
  }
});

test('a charging robot says so', async () => {
  const { neato, service, gen3 } = await setup();
  neato.state = {
    result: 'ok',
    state: 1,
    action: 0,
    details: { charge: 39, isCharging: true, isDocked: true },
  };
  await service.refresh(GEN3_SERIAL);
  const content = await get(service, ROBOT_WIDGET, { vacuum: gen3 });
  const [state, battery] = content.components.filter((c) => c.type === 'value');
  assert.equal(state.label, 'Rosie');
  assert.equal(state.value, ROBOT_STATE_TEXT.charging);
  assert.equal(state.color, 'success');
  assert.equal(battery.icon, 'battery-charging');
});

test('a map Vacuula cannot serve leaves no empty frame', async () => {
  const { neato, service, gen3 } = await setup();
  await service.refresh(GEN3_SERIAL);
  neato.path = null; // runmap.json missing: Vacuula answers 404
  neato.floor = null;
  const robot = await get(service, ROBOT_WIDGET, { vacuum: gen3 });
  assert.ok(!robot.components.some((c) => c.type === 'image'));
  const history = await get(service, HISTORY_WIDGET, { vacuum: gen3 });
  assert.ok(history.components.find((c) => c.type === 'card-list').items.every((i) => !i.image));
});

test('stop and locate reach the robot', async () => {
  const { neato, service, gen3, gen4 } = await setup();
  await act(service, ROBOT_WIDGET, WIDGET_ACTIONS.STOP, { settings: { vacuum: gen3 } });
  await act(service, ROBOT_WIDGET, WIDGET_ACTIONS.LOCATE, { settings: { vacuum: gen4 } });
  assert.ok(neato.calls.some((c) => c.cmd === 'stopCleaning'));
  assert.ok(neato.calls.some((c) => c.ability === 'utilities.find_me'));
});

test('a D8 to D10 gets the robot widget without map, and a note elsewhere', async () => {
  const { service, gen4 } = await setup();
  await service.refresh(GEN4_SERIAL);
  const robot = await get(service, ROBOT_WIDGET, { vacuum: gen4 });
  assert.ok(!robot.components.some((c) => c.type === 'image'));
  const form = buttons(robot).find((b) => b.action.key === 'clean').action.fields;
  assert.deepEqual(
    form.map((f) => f.key),
    ['mode', 'navigation'],
  );
  for (const key of [MAINTENANCE_WIDGET, HISTORY_WIDGET]) {
    const content = await get(service, key, { vacuum: gen4 }, 'fr');
    assert.ok(content.components.some((c) => c.type === 'text' && /D3 à D7/.test(c.text)));
  }
});

// --- Maintenance widget ----------------------------------------------------

test('the maintenance widget shows three estimated gauges and the robot', async () => {
  const { service, gen3 } = await setup();
  const content = await get(service, MAINTENANCE_WIDGET, { vacuum: gen3 }, 'fr');
  assert.equal(content.components.filter((c) => c.type === 'gauge').length, 3);
  assert.ok(content.components.length <= 8);
  assert.match(content.components.find((c) => c.type === 'text').text, /Estimations/);
  const status = content.components.find((c) => c.type === 'status');
  assert.ok(status.items.some((item) => item.value === 'BotVacD7Connected'));
  assert.deepEqual(keysOf(content), ['sounds', 'intervals', 'maintenance_done']);
});

test('the maintenance buttons write the preferences and the dates', async () => {
  const { neato, service, store, gen3 } = await setup();
  await act(service, MAINTENANCE_WIDGET, WIDGET_ACTIONS.SOUNDS, {
    params: { on: false },
    settings: { vacuum: gen3 },
  });
  assert.equal(neato.preferences.robotSounds, false);
  await act(service, MAINTENANCE_WIDGET, WIDGET_ACTIONS.INTERVALS, {
    settings: { vacuum: gen3 },
    values: { bin: '120', filter: String(INTERVAL_CHOICES.filter[4]), brush: '12345' },
  });
  assert.equal(neato.preferences.dirtbinAlertReminderInterval, 120);
  assert.equal(neato.preferences.filterChangeReminderInterval, 3 * 43200);
  assert.equal(neato.preferences.brushChangeReminderInterval, 6 * 43200, 'refused value kept');
  const before = (await store.robot(GEN3_SERIAL)).resets.brush;
  await new Promise((resolve) => setTimeout(resolve, 5));
  await act(service, MAINTENANCE_WIDGET, WIDGET_ACTIONS.DONE, {
    settings: { vacuum: gen3 },
    values: { part: 'brush' },
  });
  assert.notEqual((await store.robot(GEN3_SERIAL)).resets.brush, before);
});

// --- History and quick clean -----------------------------------------------

test('the history lists the runs with their maps and details', async () => {
  const { service, gen3 } = await setup();
  const content = await get(service, HISTORY_WIDGET, { vacuum: gen3 }, 'fr');
  const list = content.components.find((c) => c.type === 'card-list');
  assert.equal(list.items.length, 2);
  assert.match(list.items[0].image, /^run-/);
  assert.equal(list.items[1].image, undefined);
  assert.equal(list.items[1].badge.text, 'Erreur');
  assert.match(list.items[1].description, /brush stuck/);
});

test('the quick clean buttons start their presets', async () => {
  const { neato, service, gen3 } = await setup();
  await service.refresh(GEN3_SERIAL);
  const settings = { vacuum: gen3, button_1: 'house_eco', button_4: 'none' };
  const content = await get(service, QUICK_CLEAN_WIDGET, settings);
  assert.deepEqual(keysOf(content), ['quick_1', 'quick_2', 'quick_3']);
  const first = buttons(content)[0].action;
  neato.calls.length = 0;
  await act(service, QUICK_CLEAN_WIDGET, first.key, { params: first.params, settings });
  assert.deepEqual(neato.calls.find((c) => c.cmd === 'startCleaning').params, {
    category: 2,
    mode: 1,
    navigationMode: 1,
  });
});

test('the quick clean spot uses the size of the widget settings', async () => {
  const { neato, service, gen3 } = await setup();
  await service.refresh(GEN3_SERIAL);
  const settings = { vacuum: gen3, spot_length: 150, spot_width: 100 };
  const content = await get(service, QUICK_CLEAN_WIDGET, settings);
  const spot = buttons(content).find((b) => b.action.params.preset === 'spot_turbo');
  assert.equal(spot.label.fr, 'Ciblé 1,5 × 1 m');
  neato.calls.length = 0;
  await act(service, QUICK_CLEAN_WIDGET, spot.action.key, { params: spot.action.params, settings });
  const start = neato.calls.find((c) => c.cmd === 'startCleaning').params;
  assert.equal(start.spotHeight, 150);
  assert.equal(start.spotWidth, 100);
});

test('the quick clean defaults match the manifest', () => {
  const widget = manifest.widgets.find((w) => w.key === QUICK_CLEAN_WIDGET);
  for (const setting of widget.settings.filter((s) => s.key.startsWith('button_'))) {
    assert.ok(setting.options.some((o) => o.value === setting.default));
  }
});

// --- Scene actions ---------------------------------------------------------

test('the start_cleaning scene action takes the spot size', async () => {
  const { neato, service, gen3 } = await setup();
  await service.refresh(GEN3_SERIAL);
  neato.calls.length = 0;
  await SCENE_ACTIONS.start_cleaning({
    fields: { device: gen3, category: 'spot', spot_length: 400, spot_width: 120 },
    service,
  });
  const start = neato.calls.find((c) => c.cmd === 'startCleaning').params;
  assert.equal(start.category, 3);
  assert.equal(start.spotHeight, 400);
  assert.equal(start.spotWidth, 120);
});

test('the start_cleaning scene action passes navigation and area', async () => {
  const { neato, service, gen3 } = await setup();
  await service.refresh(GEN3_SERIAL);
  neato.calls.length = 0;
  await SCENE_ACTIONS.start_cleaning({
    fields: { device: gen3, mode: 'eco', navigation: 'extra_care', category: 'house' },
    service,
  });
  assert.deepEqual(neato.calls.find((c) => c.cmd === 'startCleaning').params, {
    category: 2,
    mode: 1,
    navigationMode: 2,
  });
  assert.deepEqual(await SCENE_ACTIONS.stop_cleaning({ fields: { device: gen3 }, service }), {
    done: true,
  });
  assert.deepEqual(await SCENE_ACTIONS.locate_robot({ fields: { device: gen3 }, service }), {
    done: true,
  });
});
