// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest (fetched with `gladys.getConfig()`, pushed on
// every change through `gladys.onConfigUpdated()`).
// -----------------------------------------------------------------------------

import { normalizeServerUrl } from './vacuula.js';

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Address of the Vacuula server, e.g. http://192.168.1.20:8050.
  server_url: '',
  // Seconds between two reads of the robots. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see poll() in
  // src/devices/index.js).
  poll_frequency: 120,
};

/**
 * Merge the user config with the defaults, so the rest of the code never has
 * to deal with `undefined`.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    server_url: normalizeServerUrl(raw.server_url ?? DEFAULT_CONFIG.server_url),
    // Config may arrive as strings from a form.
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}

export function isConfigured(config) {
  return config.server_url !== '';
}
