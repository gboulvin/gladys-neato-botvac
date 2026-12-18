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
import { cleaningOptions } from './vacuula.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  async start_cleaning({ fields, service }) {
    logger.info(`Scene action start_cleaning <- ${fields.device}`);
    // Unknown or absent values fall back to the defaults; the client
    // translates them per robot generation.
    await service.start(
      fields.device,
      cleaningOptions({
        mode: fields.mode,
        navigation: fields.navigation,
        category: fields.category,
        spotLength: fields.spot_length,
        spotWidth: fields.spot_width,
      }),
    );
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

  async stop_cleaning({ fields, service }) {
    logger.info(`Scene action stop_cleaning <- ${fields.device}`);
    await service.stop(fields.device);
    return { done: true };
  },

  async locate_robot({ fields, service }) {
    logger.info(`Scene action locate_robot <- ${fields.device}`);
    await service.locate(fields.device);
    return { done: true };
  },
};
