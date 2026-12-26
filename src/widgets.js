// -----------------------------------------------------------------------------
// Dashboard widgets, declared in the manifest `widgets` (each with a `vacuum`
// setting: a select of the integration's devices), registered by index.js with
// `gladys.onWidgetGet` / `onWidgetAction`, the map images with
// `onWidgetGetImage`. The user picks the ones they want:
//   - robot       : state, battery, the map of the last cleaning, the cleaning
//                   settings, and four buttons that follow the state (start or
//                   resume, "Clean…" with its form, pause, stop, dock, locate);
//   - maintenance : ESTIMATED time left before the dust bin, the filter and the
//                   brush (gauges), the robot information (model, firmware,
//                   battery cycles), the sounds, the reminder intervals and the
//                   "maintenance done" form;
//   - history     : the last cleanings, each with its map and its details;
//   - quick_clean : four cleaning presets chosen in the widget settings, for a
//                   wall tablet.
// The D8 to D10 (Gen4) get the robot and quick_clean widgets without map; the
// two others say they are for the D3 to D7.
//
// Gladys renders at most 8 components (1 focal, 6 tiles, 2 texts, 1 status,
// 4 buttons) and drops a button whose action key another one uses: every
// button of a content has its own key. Button actions carry fixed `params`;
// what the user types comes in the `values` of a form, checked by the core.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE } from './devices/vacuum.js';
import { humanizeCode } from './devices/index.js';
import { PARTS } from './maintenance.js';
import { CLEANING_MODES, NAVIGATION_MODES, SPOT_DEFAULT_CM, spotSide } from './vacuula.js';
import {
  CHOICE_TEXT,
  LEFT_TEXT,
  MESSAGE,
  PART_TEXT,
  QUICK_TEXT,
  ROBOT_STATE_TEXT,
  RUN_DETAIL_TEXT,
  RUN_STATUS_TEXT,
  WIDGET_TEXT,
  formatDuration,
  formatMinutes,
  formatRunSummary,
  perLanguage,
  spotLabel,
} from './texts.js';

const logger = createLogger({ name: 'widgets' });

export const ROBOT_WIDGET = 'robot';
export const MAINTENANCE_WIDGET = 'maintenance';
export const HISTORY_WIDGET = 'history';
export const QUICK_CLEAN_WIDGET = 'quick_clean';

export const WIDGET_ACTIONS = {
  START: 'start',
  CLEAN: 'clean',
  PAUSE: 'pause',
  STOP: 'stop',
  DOCK: 'dock',
  LOCATE: 'locate',
  SOUNDS: 'sounds',
  INTERVALS: 'intervals',
  DONE: 'maintenance_done',
  REFRESH: 'refresh',
};

// Map setting of the robot widget.
export const MAP_CHOICES = ['last_run', 'none'];

// Spot sizes offered in the "Clean…" form, length × width in centimetres
// (100 to 400 per side, like the Vacuula web page). The size set in the
// widget settings and the one last used are offered too.
export const SPOT_PRESETS = [
  [100, 100],
  [150, 150],
  [200, 200],
  [300, 300],
  [400, 400],
  [200, 100],
  [300, 200],
  [400, 200],
];

// Value of the "Area" field: `house`, or `spot_<length>x<width>`.
const spotValue = (length, width) => `spot_${length}x${width}`;

/** `{ category, spotLength, spotWidth }` of an "Area" value, or null. */
export function parseZone(value) {
  if (value === 'house') {
    return { category: 'house' };
  }
  const match = /^spot_(\d{3})x(\d{3})$/.exec(String(value));
  if (!match) {
    return null;
  }
  return { category: 'spot', spotLength: spotSide(match[1]), spotWidth: spotSide(match[2]) };
}

/** The spot size of a widget's settings (length × width, centimetres). */
export function settingsSpot(settings = {}) {
  return [
    spotSide(settings.spot_length ?? SPOT_DEFAULT_CM),
    spotSide(settings.spot_width ?? SPOT_DEFAULT_CM),
  ];
}

// Waiting longer for a map would delay the whole widget (15 s ack): past
// this, the widget shows without it and the map shows at the next refresh.
const MAP_WAIT_MS = 6000;

// Cleaning presets of the quick_clean widget: `<category>_<variant>`.
export const QUICK_PRESETS = {
  house_eco: { category: 'house', mode: 'eco', navigation: 'normal' },
  house_turbo: { category: 'house', mode: 'turbo', navigation: 'normal' },
  house_extra_care: { category: 'house', mode: 'turbo', navigation: 'extra_care' },
  house_deep: { category: 'house', mode: 'turbo', navigation: 'deep' },
  spot_eco: { category: 'spot', mode: 'eco', navigation: 'normal' },
  spot_turbo: { category: 'spot', mode: 'turbo', navigation: 'normal' },
};
export const QUICK_BUTTONS = ['button_1', 'button_2', 'button_3', 'button_4'];
// Defaults of the quick_clean settings (mirrored in the manifest).
export const QUICK_DEFAULTS = {
  button_1: 'house_turbo',
  button_2: 'house_eco',
  button_3: 'house_deep',
  button_4: 'spot_turbo',
};

// Reminder intervals the robots accept, in minutes (the choices of the
// Vacuula web page): dust bin in minutes of cleaning, filter and brush in
// months of 30 days.
const MONTH = 30 * 24 * 60;
export const INTERVAL_CHOICES = {
  bin: [30, 60, 90, 120, 150],
  filter: [1, 1.5, 2, 2.5, 3].map((months) => months * MONTH),
  brush: [4, 5, 6, 7, 8].map((months) => months * MONTH),
};
const PREFERENCE_OF = { bin: 'binMinutes', filter: 'filterMinutes', brush: 'brushMinutes' };

// --- Helpers -------------------------------------------------------------------

const textIn = (language) => (text) => text?.[language] ?? text?.en ?? '';
const fit = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

// One date formatter per language, built once and reused: each holds native
// memory the garbage collector does not see, so one per render grows the
// container's memory.
const dateFormats = new Map();
function dateFormat(language) {
  let format = dateFormats.get(language);
  if (!format) {
    format = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' });
    dateFormats.set(language, format);
  }
  return format;
}

/** Text and color of the state, from the last snapshot of the robot. */
export function describeState(snapshot, offline) {
  if (offline) {
    return { state: 'offline', value: ROBOT_STATE_TEXT.offline, color: WIDGET_COLORS.DANGER };
  }
  if (!snapshot) {
    return { state: 'idle', value: ROBOT_STATE_TEXT.idle, color: WIDGET_COLORS.NEUTRAL };
  }
  if (snapshot.error) {
    return { state: 'error', value: ROBOT_STATE_TEXT.error, color: WIDGET_COLORS.DANGER };
  }
  if (snapshot.cleaning) {
    return { state: 'cleaning', value: ROBOT_STATE_TEXT.cleaning, color: WIDGET_COLORS.INFO };
  }
  if (snapshot.docking) {
    return { state: 'docking', value: ROBOT_STATE_TEXT.docking, color: WIDGET_COLORS.INFO };
  }
  if (snapshot.paused) {
    return { state: 'paused', value: ROBOT_STATE_TEXT.paused, color: WIDGET_COLORS.WARNING };
  }
  if (snapshot.charging) {
    return { state: 'charging', value: ROBOT_STATE_TEXT.charging, color: WIDGET_COLORS.SUCCESS };
  }
  if (snapshot.docked) {
    return { state: 'docked', value: ROBOT_STATE_TEXT.docked, color: WIDGET_COLORS.SUCCESS };
  }
  return { state: 'idle', value: ROBOT_STATE_TEXT.idle, color: WIDGET_COLORS.NEUTRAL };
}

// Icon of the state tile.
const STATE_ICON = {
  offline: 'wifi-off',
  error: 'alert-triangle',
  cleaning: 'wind',
  docking: 'corner-down-left',
  paused: 'pause-circle',
  charging: 'battery-charging',
  docked: 'home',
  idle: 'moon',
};

// A tile holds 12 characters: shorter words where the state text is longer.
const STATE_TILE_TEXT = {
  docking: { en: 'Docking', fr: 'Retour base', de: 'Zur Station', es: 'A la base' },
  docked: { en: 'Docked', fr: 'Sur la base', de: 'In Station', es: 'En la base' },
};

function percentColor(percent) {
  if (percent < 10) {
    return WIDGET_COLORS.DANGER;
  }
  return percent < 30 ? WIDGET_COLORS.WARNING : WIDGET_COLORS.SUCCESS;
}

/** The robot a widget shows: its serial, name, snapshot, generation. */
function robotView(service, device) {
  const serial = device ? service.serialOf(device) : undefined;
  if (!serial) {
    return null;
  }
  return {
    device,
    serial,
    name: service.robotOf(serial)?.name || `Neato ${serial}`,
    snapshot: service.snapshots.get(serial),
    offline: service.offline.has(serial),
    gen4: service.isGen4(serial),
  };
}

// Heading: "<name> · <state>" (≤ 40 characters).
function heading(view, L) {
  const { value } = describeState(view.snapshot, view.offline);
  const state = L(value);
  return {
    type: 'text',
    variant: 'heading',
    text: `${fit(view.name, 40 - state.length - 3)} · ${state}`,
  };
}

function message(text, L) {
  return { ttl_seconds: 120, components: [{ type: 'text', text: L(text) }] };
}

function selectField(key, label, values, labels, defaultValue) {
  return {
    key,
    type: 'select',
    label,
    required: true,
    default: String(defaultValue),
    options: values.map((value) => ({ value: String(value), label: labels[value] })),
  };
}

// Labels of the interval choices, per language: "90 min", "1.5 months"...
function intervalLabels(part) {
  return Object.fromEntries(
    INTERVAL_CHOICES[part].map((minutes) => [
      minutes,
      Object.fromEntries(['en', 'fr', 'de', 'es'].map((l) => [l, formatMinutes(minutes, l)])),
    ]),
  );
}

// The closest accepted interval to what the robot reports.
function closestChoice(part, minutes) {
  const choices = INTERVAL_CHOICES[part];
  if (!Number.isFinite(minutes)) {
    return choices[0];
  }
  return choices.reduce((best, value) =>
    Math.abs(value - minutes) < Math.abs(best - minutes) ? value : best,
  );
}

// --- Robot widget ------------------------------------------------------------

/** The "Area" field: whole house, or a spot of one of the offered sizes. */
function zoneField(choice, settings) {
  const sizes = [...SPOT_PRESETS, settingsSpot(settings), [choice.spotLength, choice.spotWidth]];
  const values = ['house', ...new Set(sizes.map(([length, width]) => spotValue(length, width)))];
  const labels = Object.fromEntries(
    values.map((value) => {
      const zone = parseZone(value);
      return [
        value,
        zone.category === 'house'
          ? CHOICE_TEXT.category.house
          : perLanguage((language) => spotLabel(zone.spotLength, zone.spotWidth, language)),
      ];
    }),
  );
  const current =
    choice.category === 'spot' ? spotValue(choice.spotLength, choice.spotWidth) : 'house';
  return selectField('zone', WIDGET_TEXT.category, values, labels, current);
}

/** The four buttons of the robot widget, following its state. */
function robotButtons(view, choice, settings) {
  const { snapshot } = view;
  const button = (key, label, icon, extra = {}) => ({
    type: 'button',
    label,
    icon,
    style: 'secondary',
    action: { key, params: {}, ...extra },
  });
  // "Base" only when it can work: not on the dock already, and not when the
  // robot says it would refuse (a D3 to D7 standing idle away from its dock).
  const canDock = !snapshot?.docked && (snapshot?.busy || snapshot?.canDock !== false);
  const tail = [
    ...(canDock ? [button(WIDGET_ACTIONS.DOCK, WIDGET_TEXT.dock, 'home')] : []),
    button(WIDGET_ACTIONS.LOCATE, WIDGET_TEXT.locate, 'bell'),
  ];
  if (snapshot?.busy) {
    return [
      button(WIDGET_ACTIONS.PAUSE, WIDGET_TEXT.pause, 'pause'),
      button(WIDGET_ACTIONS.STOP, WIDGET_TEXT.stop, 'square', { confirm: true }),
      ...tail,
    ];
  }
  if (snapshot?.paused) {
    return [
      { ...button(WIDGET_ACTIONS.START, WIDGET_TEXT.resume, 'play'), style: 'primary' },
      button(WIDGET_ACTIONS.STOP, WIDGET_TEXT.stop, 'square', { confirm: true }),
      ...tail,
    ];
  }
  const navigations = view.gen4 ? ['normal', 'extra_care'] : NAVIGATION_MODES;
  const fields = [
    ...(view.gen4 ? [] : [zoneField(choice, settings)]),
    selectField('mode', WIDGET_TEXT.mode, CLEANING_MODES, CHOICE_TEXT.mode, choice.mode),
    selectField(
      'navigation',
      WIDGET_TEXT.navigation,
      navigations,
      view.gen4 ? CHOICE_TEXT.gen4Navigation : CHOICE_TEXT.navigation,
      navigations.includes(choice.navigation) ? choice.navigation : 'normal',
    ),
  ];
  return [
    { ...button(WIDGET_ACTIONS.START, WIDGET_TEXT.start, 'play'), style: 'primary' },
    button(WIDGET_ACTIONS.CLEAN, WIDGET_TEXT.clean, 'sliders', { fields }),
    ...tail,
  ];
}

async function robotContent(service, { settings = {}, language }) {
  const L = textIn(language);
  const view = robotView(service, settings.vacuum);
  if (!view) {
    return message(WIDGET_TEXT.noRobot, L);
  }
  const choice = await service.choiceOf(view.serial);
  const { state, value, color } = describeState(view.snapshot, view.offline);
  const components = [
    // State tile, colored by the state, labelled with the robot name: no
    // heading (2 tiles, the map, the status and 4 buttons fill the budget of
    // 8). index.js nudges the widget on every change. Two tiles share one
    // row: the battery takes half of it.
    {
      type: 'value',
      label: fit(view.name, 24),
      icon: STATE_ICON[state],
      value: STATE_TILE_TEXT[state] ?? value,
      color,
    },
    // Live tile, bound to the feature: follows the published states.
    {
      type: 'value',
      label: WIDGET_TEXT.battery,
      icon: view.snapshot?.charging ? 'battery-charging' : 'battery',
      device_feature: `${view.device}:${FEATURE.BATTERY}`,
    },
  ];

  const runs = await service.getRuns(view.serial);
  const [last] = runs;
  if (last?.hasMap && (settings.map ?? 'last_run') === 'last_run') {
    // Only a map already rendered is declared: a map Vacuula cannot serve
    // leaves no empty frame, and its reason is logged.
    const key = await service.prepareImage(view.serial, last, MAP_WAIT_MS);
    if (key) {
      components.push({ type: 'image', key, alt: WIDGET_TEXT.map, fit: 'contain' });
    }
  }

  const navigationText = view.gen4 ? CHOICE_TEXT.gen4Navigation : CHOICE_TEXT.navigation;
  const items = [
    // One row per setting: a bare "Normal · Normale" says too little.
    ...(view.gen4
      ? []
      : [
          {
            label: L(WIDGET_TEXT.category),
            value:
              choice.category === 'spot'
                ? spotLabel(choice.spotLength, choice.spotWidth, language)
                : L(CHOICE_TEXT.category.house),
            icon: choice.category === 'spot' ? 'target' : 'home',
          },
        ]),
    { label: L(WIDGET_TEXT.mode), value: L(CHOICE_TEXT.mode[choice.mode]), icon: 'zap' },
    {
      label: L(WIDGET_TEXT.navigation),
      value: L(navigationText[choice.navigation] ?? navigationText.normal),
      icon: 'navigation',
    },
  ];
  if (last) {
    items.push({
      label: L(WIDGET_TEXT.lastCleaning),
      value: formatRunSummary(last, language) || '–',
      icon: 'clock',
    });
  }
  const code = view.snapshot?.error ?? view.snapshot?.alert;
  if (code) {
    items.push({
      label: L(WIDGET_TEXT.alert),
      value: fit(humanizeCode(code), 40),
      icon: 'alert-triangle',
      color: view.snapshot.error ? WIDGET_COLORS.DANGER : WIDGET_COLORS.WARNING,
    });
  }
  components.push({ type: 'status', items });
  components.push(...robotButtons(view, choice, settings));
  return {
    // index.js nudges the widget on every state change: the TTL is a safety net.
    ttl_seconds: 120,
    components,
  };
}

async function robotAction(service, { actionKey, settings, values }) {
  const device = settings.vacuum;
  switch (actionKey) {
    case WIDGET_ACTIONS.START:
      await service.start(device);
      return MESSAGE.started;
    case WIDGET_ACTIONS.CLEAN:
      // An older core drops the form and relays the tap alone: refuse it
      // rather than clean with settings the user did not see.
      if (!values) {
        throw new Error(WIDGET_TEXT.needsNewerGladys.en);
      }
      await service.start(device, {
        // `category` came from the form of 1.4.0, still open on a dashboard.
        ...(parseZone(values.zone) ?? parseZone(values.category) ?? {}),
        mode: values.mode,
        navigation: values.navigation,
      });
      return MESSAGE.started;
    case WIDGET_ACTIONS.PAUSE:
      await service.pause(device);
      return MESSAGE.paused;
    case WIDGET_ACTIONS.STOP:
      await service.stop(device);
      return MESSAGE.stopped;
    case WIDGET_ACTIONS.DOCK:
      await service.returnToDock(device);
      return MESSAGE.docking;
    case WIDGET_ACTIONS.LOCATE:
      await service.locate(device);
      return MESSAGE.locating;
    default:
      throw new Error(`Unknown widget action: ${actionKey}`);
  }
}

// --- Maintenance widget ------------------------------------------------------

async function maintenanceContent(service, { settings = {}, language }) {
  const L = textIn(language);
  const view = robotView(service, settings.vacuum);
  if (!view) {
    return message(WIDGET_TEXT.noRobot, L);
  }
  if (view.gen4) {
    return {
      ttl_seconds: 3600,
      components: [heading(view, L), { type: 'text', text: L(WIDGET_TEXT.gen4Only) }],
    };
  }
  const details = await service.getDetails(view.serial);
  if (!details) {
    return {
      ttl_seconds: 300,
      components: [
        heading(view, L),
        { type: 'text', text: L(WIDGET_TEXT.unavailable) },
        {
          type: 'button',
          label: WIDGET_TEXT.refresh,
          icon: 'refresh-cw',
          style: 'secondary',
          action: { key: WIDGET_ACTIONS.REFRESH, params: {} },
        },
      ],
    };
  }
  const estimates = await service.getMaintenance(view.serial);
  // Heading in the caption: 2 texts, 3 gauges, the status and 3 buttons make
  // the 8 components of the budget.
  const components = [
    {
      type: 'text',
      variant: 'caption',
      text: fit(`${view.name} · ${L(WIDGET_TEXT.estimated)}`, 80),
    },
  ];
  for (const estimate of estimates) {
    components.push({
      type: 'gauge',
      value: estimate.percentLeft,
      min: 0,
      max: 100,
      unit: '%',
      label: PART_TEXT[estimate.part],
      color: percentColor(estimate.percentLeft),
    });
  }

  const { info, preferences } = details;
  const items = estimates.map((estimate) => ({
    label: L(PART_TEXT[estimate.part]),
    value: fit(
      `${formatMinutes(estimate.leftMinutes, language)} ${L(LEFT_TEXT)} ${formatMinutes(estimate.intervalMinutes, language)}`,
      40,
    ),
    color: percentColor(estimate.percentLeft),
  }));
  if (info.model) {
    items.push({ label: L(WIDGET_TEXT.model), value: fit(info.model, 40), icon: 'cpu' });
  }
  if (info.batteryCycles !== null) {
    items.push({
      label: L(WIDGET_TEXT.cycles),
      value: info.batteryCycles,
      icon: 'battery-charging',
    });
  }
  if (info.firmware) {
    items.push({ label: L(WIDGET_TEXT.firmware), value: fit(info.firmware, 40), icon: 'package' });
  }
  if (info.manufactured) {
    items.push({
      label: L(WIDGET_TEXT.manufactured),
      value: dateFormat(language).format(new Date(info.manufactured)),
      icon: 'calendar',
    });
  }
  components.push({ type: 'status', items });

  const intervalFields = PARTS.map((part) =>
    selectField(
      part,
      PART_TEXT[part],
      INTERVAL_CHOICES[part],
      intervalLabels(part),
      closestChoice(part, preferences[PREFERENCE_OF[part]]),
    ),
  );
  components.push(
    {
      type: 'button',
      label: preferences.robotSounds ? WIDGET_TEXT.soundsOn : WIDGET_TEXT.soundsOff,
      icon: preferences.robotSounds ? 'volume-2' : 'volume-x',
      style: 'secondary',
      action: { key: WIDGET_ACTIONS.SOUNDS, params: { on: !preferences.robotSounds } },
    },
    {
      type: 'button',
      label: WIDGET_TEXT.intervals,
      icon: 'clock',
      style: 'secondary',
      action: { key: WIDGET_ACTIONS.INTERVALS, params: {}, fields: intervalFields },
    },
    {
      type: 'button',
      label: WIDGET_TEXT.done,
      icon: 'check-circle',
      style: 'secondary',
      action: {
        key: WIDGET_ACTIONS.DONE,
        params: {},
        fields: [selectField('part', WIDGET_TEXT.part, PARTS, PART_TEXT, 'bin')],
      },
    },
  );
  return { ttl_seconds: 600, components };
}

async function maintenanceAction(service, { actionKey, params, settings, values }) {
  const device = settings.vacuum;
  const serial = service.requireSerial(device);
  switch (actionKey) {
    case WIDGET_ACTIONS.SOUNDS:
      await service.setPreferences(device, { robotSounds: params.on === true });
      return MESSAGE.saved;
    case WIDGET_ACTIONS.INTERVALS: {
      if (!values) {
        throw new Error(WIDGET_TEXT.needsNewerGladys.en);
      }
      const changes = {};
      for (const part of PARTS) {
        const minutes = Number(values[part]);
        // Only the values the robot accepts.
        if (INTERVAL_CHOICES[part].includes(minutes)) {
          changes[PREFERENCE_OF[part]] = minutes;
        }
      }
      await service.setPreferences(device, changes);
      return MESSAGE.saved;
    }
    case WIDGET_ACTIONS.DONE: {
      if (!values || !PARTS.includes(values.part)) {
        throw new Error(WIDGET_TEXT.needsNewerGladys.en);
      }
      await service.maintenanceDone(device, values.part);
      return MESSAGE.saved;
    }
    case WIDGET_ACTIONS.REFRESH:
      await service.getDetails(serial, { force: true });
      return undefined;
    default:
      throw new Error(`Unknown widget action: ${actionKey}`);
  }
}

// --- History widget ----------------------------------------------------------

const RUN_BADGE = {
  done: WIDGET_COLORS.SUCCESS,
  complete: WIDGET_COLORS.SUCCESS,
  error: WIDGET_COLORS.DANGER,
  canceled: WIDGET_COLORS.WARNING,
  in_progress: WIDGET_COLORS.INFO,
};

function runDetails(run, L) {
  const charge =
    run.chargeStart !== null && run.chargeEnd !== null
      ? `${run.chargeStart} % → ${run.chargeEnd} %`
      : '–';
  return [
    `${L(RUN_DETAIL_TEXT.battery)} : ${charge}`,
    `${L(RUN_DETAIL_TEXT.paused)} ${formatDuration(run.pauseSeconds)} · ${L(RUN_DETAIL_TEXT.inError)} ${formatDuration(run.errorSeconds)} · ${L(RUN_DETAIL_TEXT.charging)} ${formatDuration(run.chargingSeconds)}`,
    `${L(RUN_DETAIL_TEXT.pickedUp)} : ${run.pickedUp}`,
    run.launchedFrom ? `${L(RUN_DETAIL_TEXT.from)} : ${run.launchedFrom}` : null,
    run.error ? `${L(RUN_DETAIL_TEXT.error)} : ${humanizeCode(run.error)}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

async function historyContent(service, { settings = {}, language }) {
  const L = textIn(language);
  const view = robotView(service, settings.vacuum);
  if (!view) {
    return message(WIDGET_TEXT.noRobot, L);
  }
  if (view.gen4) {
    return {
      ttl_seconds: 3600,
      components: [heading(view, L), { type: 'text', text: L(WIDGET_TEXT.gen4Only) }],
    };
  }
  const runs = (await service.getRuns(view.serial)).slice(0, 8);
  if (runs.length === 0) {
    return {
      ttl_seconds: 600,
      components: [heading(view, L), { type: 'text', text: L(WIDGET_TEXT.noHistory) }],
    };
  }
  // Maps rendered in parallel, within the wait: a missing one only loses
  // its thumbnail.
  const images = await Promise.all(
    runs.map((run) => (run.hasMap ? service.prepareImage(view.serial, run, MAP_WAIT_MS) : null)),
  );
  const items = runs.map((run, index) => {
    const status =
      RUN_STATUS_TEXT[run.status] ?? (run.status === 'complete' ? RUN_STATUS_TEXT.done : null);
    const settingsText =
      run.mode && run.navigation
        ? `${L(CHOICE_TEXT.mode[run.mode])} · ${L(CHOICE_TEXT.navigation[run.navigation])}`
        : null;
    return {
      title: fit(formatRunSummary(run, language) || L(WIDGET_TEXT.history), 60),
      ...(settingsText ? { subtitle: fit(settingsText, 60) } : {}),
      ...(run.startedAt ? { date: run.startedAt } : {}),
      ...(images[index] ? { image: images[index] } : {}),
      ...(status
        ? { badge: { text: L(status), color: RUN_BADGE[run.status] ?? WIDGET_COLORS.NEUTRAL } }
        : {}),
      description: runDetails(run, L),
    };
  });
  return {
    ttl_seconds: 600,
    components: [
      {
        type: 'text',
        variant: 'heading',
        text: fit(`${L(WIDGET_TEXT.history)} · ${view.name}`, 40),
      },
      { type: 'card-list', display: 'list', items },
    ],
  };
}

// --- Quick clean widget ------------------------------------------------------

async function quickCleanContent(service, { settings = {}, language }) {
  const L = textIn(language);
  const view = robotView(service, settings.vacuum);
  if (!view) {
    return message(WIDGET_TEXT.noRobot, L);
  }
  const components = [heading(view, L)];
  const [spotLength, spotWidth] = settingsSpot(settings);
  QUICK_BUTTONS.forEach((button, index) => {
    const preset = QUICK_PRESETS[settings[button]] ? settings[button] : QUICK_DEFAULTS[button];
    if (settings[button] === 'none') {
      return;
    }
    components.push({
      type: 'button',
      label: preset.startsWith('spot')
        ? perLanguage((language) => {
            const spot = spotLabel(spotLength, spotWidth, language);
            return preset === 'spot_eco' ? `${spot} · ${CHOICE_TEXT.mode.eco[language]}` : spot;
          })
        : QUICK_TEXT[preset],
      icon: preset.startsWith('spot') ? 'target' : 'home',
      style: index === 0 ? 'primary' : 'secondary',
      action: { key: `quick_${index + 1}`, params: { preset } },
    });
  });
  return { ttl_seconds: 300, components };
}

async function quickCleanAction(service, { params, settings }) {
  const options = QUICK_PRESETS[params.preset];
  if (!options) {
    throw new Error(`Unknown preset ${params.preset}`);
  }
  const [spotLength, spotWidth] = settingsSpot(settings);
  await service.start(settings.vacuum, { ...options, spotLength, spotWidth });
  return MESSAGE.started;
}

// --- Registry ------------------------------------------------------------------

function guarded(name, build) {
  return async (gladys, request) => {
    logger.debug(`onWidgetGet <- ${name}`);
    return build(request.service, request);
  };
}

export const WIDGETS = {
  [ROBOT_WIDGET]: {
    get: guarded(ROBOT_WIDGET, robotContent),
    action: (gladys, request) => robotAction(request.service, request),
  },
  [MAINTENANCE_WIDGET]: {
    get: guarded(MAINTENANCE_WIDGET, maintenanceContent),
    action: (gladys, request) => maintenanceAction(request.service, request),
  },
  [HISTORY_WIDGET]: {
    get: guarded(HISTORY_WIDGET, historyContent),
    // The history has no button.
    action: async (gladys, { actionKey }) => {
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
  [QUICK_CLEAN_WIDGET]: {
    get: guarded(QUICK_CLEAN_WIDGET, quickCleanContent),
    action: (gladys, request) => quickCleanAction(request.service, request),
  },
};

/** Ask the core to re-pull the widgets now (rate-limited core-side). */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
