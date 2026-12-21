(function () {
  'use strict';

  const root = (typeof window !== 'undefined') ? window : globalThis;
  root.Tentacle = root.Tentacle || {};

  // Browser storage holds exactly two things: the port override and the last
  // good /config response. Buttons and color live in tentacle_config.json on
  // the host and reach the extension through the service worker's fetch.
  const STORAGE_VERSION = 2;
  const CONFIG_VERSION = 2;
  // The skeleton VERSION the extension was built against. Kept separate from
  // CONFIG_VERSION because the two diverge: skeleton 3 added Firefox's
  // moz-extension:// origins to the CORS check without touching the config
  // shape.
  // The options page warns when a served skeleton_version differs.
  const EXPECTED_SKELETON_VERSION = '3';
  const DEFAULT_PORT = 42817;
  const KEYS = {
    version: 'tentacle.storageVersion',
    port: 'tentacle.port',
    cache: 'tentacle.cache',
  };
  const LEGACY_SYNC_KEYS = ['tentacle.config'];

  /**
   * Drop browser-stored state from older extension versions. The pre-rework
   * options page kept emoji and label overrides in chrome.storage.sync; those
   * settings now live in the host config file, so the blob is discarded
   * rather than migrated. Idempotent; runs on install and update.
   */
  async function ensureStorageVersion() {
    const stored = await chrome.storage.local.get(KEYS.version);
    if (stored[KEYS.version] === STORAGE_VERSION) return;
    const legacy = await chrome.storage.sync.get(LEGACY_SYNC_KEYS);
    const found = Object.keys(legacy);
    if (found.length > 0) {
      await chrome.storage.sync.remove(found);
      console.log(`[tentacle] discarded browser-stored config from an older version (${found.join(', ')}); buttons and color now live in tentacle_config.json`);
    }
    await chrome.storage.local.set({ [KEYS.version]: STORAGE_VERSION });
  }

  /** Port the config server is expected on: the user's override or the default. */
  async function getPort() {
    const stored = await chrome.storage.local.get(KEYS.port);
    const port = stored[KEYS.port];
    return Number.isInteger(port) && port > 0 && port < 65536 ? port : DEFAULT_PORT;
  }

  /** Persist a port override, or clear it when `port` is not a valid port number. */
  async function setPort(port) {
    if (Number.isInteger(port) && port > 0 && port < 65536 && port !== DEFAULT_PORT) {
      await chrome.storage.local.set({ [KEYS.port]: port });
    } else {
      await chrome.storage.local.remove(KEYS.port);
    }
  }

  /** Last good /config response as `{ response, fetchedAt }`, or null if none was ever cached. */
  async function readCache() {
    const stored = await chrome.storage.local.get(KEYS.cache);
    const cache = stored[KEYS.cache];
    return cache && cache.response ? cache : null;
  }

  /** Replace the cached /config response. */
  async function writeCache(response, fetchedAt) {
    await chrome.storage.local.set({ [KEYS.cache]: { response, fetchedAt } });
  }

  Object.assign(root.Tentacle, {
    STORAGE_VERSION,
    CONFIG_VERSION,
    EXPECTED_SKELETON_VERSION,
    DEFAULT_PORT,
    ensureStorageVersion,
    getPort,
    setPort,
    readCache,
    writeCache,
  });
})();
