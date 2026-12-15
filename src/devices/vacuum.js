// -----------------------------------------------------------------------------
// Device type: NEATO ROBOT VACUUM. One Gladys device per robot known to the
// Vacuula server.
//
// External ids are built from the robot SERIAL, the id the robot gives itself
// (the one the Neato cloud used too); the name is a label the user can edit.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';

export const DEVICE_TYPE = 'vacuum';

// Feature keys: part of the external ids, never rename them.
export const FEATURE = {
  BATTERY: 'battery',
  CLEANING: 'cleaning',
  DOCK: 'dock',
};

export function buildDevice(gladys, robot) {
  const ids = gladys.externalIds(DEVICE_TYPE, robot.serial);
  return {
    name: robot.name || `Neato ${robot.serial}`,
    external_id: ids.device,
    // Polled once a minute at most; the refresh interval of the config is
    // applied by skipping polls (see RobotService.poll).
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Battery',
        external_id: ids.feature(FEATURE.BATTERY),
        category: DEVICE_FEATURE_CATEGORIES.BATTERY,
        type: DEVICE_FEATURE_TYPES.BATTERY.INTEGER,
        unit: DEVICE_FEATURE_UNITS.PERCENT,
        min: 0,
        max: 100,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        // On: start (or resume) a cleaning. Off: pause it.
        name: 'Cleaning',
        external_id: ids.feature(FEATURE.CLEANING),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Return to dock',
        external_id: ids.feature(FEATURE.DOCK),
        category: DEVICE_FEATURE_CATEGORIES.VACUUM_CLEANER,
        type: DEVICE_FEATURE_TYPES.VACUUM_CLEANER.DOCK,
        min: 0,
        max: 1,
        read_only: false,
        has_feedback: false,
        keep_history: false,
      },
    ],
  };
}
