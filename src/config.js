// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest (fetched with `gladys.getConfig()`, pushed on
// every change through `gladys.onConfigUpdated()`).
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  email: '',
  password: '',
  // Seconds between two reads of the robots. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see createPoller
  // in src/devices/index.js).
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
    email: String(raw.email ?? DEFAULT_CONFIG.email).trim(),
    password: String(raw.password ?? DEFAULT_CONFIG.password),
    // Config may arrive as strings from a form.
    poll_frequency: Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency),
  };
}

export function hasCredentials(config) {
  return config.email !== '' && config.password !== '';
}
