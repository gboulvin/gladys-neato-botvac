// -----------------------------------------------------------------------------
// Scene actions: commands a scene author places in a scene. Declared in the
// manifest `scene_actions`, handled here by the same `key`, registered by
// index.js with `gladys.onSceneAction`. `fields` arrive resolved; the
// `device` field is the external_id of the chosen robot. Throwing fails this
// action only (the scene logs it and continues).
//
// Scene TRIGGERS are fired by the robot service (src/devices/index.js).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';

const logger = createLogger({ name: 'scenes' });

// Neato cleaning modes: 1 eco, 2 turbo.
export const CLEANING_MODES = { eco: 1, turbo: 2 };

export const SCENE_ACTIONS = {
  async start_cleaning({ fields, service }) {
    logger.info(`Scene action start_cleaning <- ${fields.device}`);
    await service.start(fields.device, {
      mode: CLEANING_MODES[fields.mode] ?? CLEANING_MODES.turbo,
    });
    return { done: true };
  },

  async pause_cleaning({ fields, service }) {
    logger.info(`Scene action pause_cleaning <- ${fields.device}`);
    await service.pause(fields.device);
    return { done: true };
  },

  async return_to_dock({ fields, service }) {
    logger.info(`Scene action return_to_dock <- ${fields.device}`);
    await service.returnToDock(fields.device);
    return { done: true };
  },
};
