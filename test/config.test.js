import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeConfig, DEFAULT_CONFIG, isConfigured } from '../src/config.js';

test('normalizeConfig returns the defaults when called with no argument', () => {
  assert.deepEqual(normalizeConfig(), DEFAULT_CONFIG);
});

test('normalizeConfig cleans the server address and coerces the interval', () => {
  const config = normalizeConfig({ server_url: ' 192.168.1.20:8050/ ', poll_frequency: '600' });
  assert.equal(config.server_url, 'http://192.168.1.20:8050');
  assert.equal(config.poll_frequency, 600);
  assert.equal(normalizeConfig({ server_url: 'https://vac.lan' }).server_url, 'https://vac.lan');
});

test('isConfigured needs the server address', () => {
  assert.equal(isConfigured(normalizeConfig()), false);
  assert.equal(isConfigured(normalizeConfig({ server_url: '10.0.0.2:8050' })), true);
});
