'use strict';

// Background script: the only part of the extension that talks to the host. A
// content script cannot fetch localhost itself because the request would
// carry the third-party page's origin, which the skeleton refuses; requests
// from here carry the extension origin the skeleton allows.

// Chrome runs this file as a service worker and needs importScripts. Firefox
// runs it as an event page, which has no importScripts; there the manifest's
// background.scripts list loads lib/storage.js first instead.
if (typeof importScripts === 'function') importScripts('lib/storage.js');

const { CONFIG_VERSION, getPort, readCache, writeCache, ensureStorageVersion } = globalThis.Tentacle;

const FETCH_TIMEOUT_MS = 1500;
const BADGE_COLOR = '#D1242F';

/**
 * Light shape check on the served document. Returns a problem description or
 * null when the response is usable. Full validation happens on the host; this
 * only guards against talking to something that is not the skeleton.
 */
function shapeProblem(body) {
  if (!body || typeof body !== 'object') return 'response is not a JSON object';
  const config = body.config;
  if (!config || typeof config !== 'object') return 'response has no config object';
  if (config.version !== CONFIG_VERSION) return `config version ${config.version} (extension expects ${CONFIG_VERSION})`;
  if (!config.surfaces || typeof config.surfaces !== 'object') return 'config.surfaces is not an object';
  return null;
}

/** Show or clear the toolbar badge that says the last fetch failed. */
async function setBadge(error, port) {
  if (error) {
    await chrome.action.setBadgeText({ text: '!' });
    await chrome.action.setBadgeBackgroundColor({ color: BADGE_COLOR });
    await chrome.action.setTitle({ title: `Tentacle: can't reach Hammerspoon on 127.0.0.1:${port} (${error})` });
  } else {
    await chrome.action.setBadgeText({ text: '' });
    await chrome.action.setTitle({ title: 'Tentacle' });
  }
}

/**
 * Fetch /config from the host with a short timeout. Resolves to one of:
 *   { source: 'live',  response, fetchedAt, port }
 *   { source: 'cache', response, fetchedAt, port, error }
 *   { source: 'none',  port, error }
 * A live response replaces the cache; any failure falls back to it.
 */
async function fetchConfig() {
  const port = await getPort();
  const url = `http://127.0.0.1:${port}/config`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const body = await res.json();
    const problem = shapeProblem(body);
    if (problem) throw new Error(problem);
    const fetchedAt = Date.now();
    await writeCache(body, fetchedAt);
    await setBadge(null, port);
    return { source: 'live', response: body, fetchedAt, port };
  } catch (e) {
    const error = e.name === 'AbortError' ? `timed out after ${FETCH_TIMEOUT_MS}ms` : String(e.message || e);
    await setBadge(error, port);
    const cached = await readCache();
    if (cached) {
      return { source: 'cache', response: cached.response, fetchedAt: cached.fetchedAt, port, error };
    }
    return { source: 'none', port, error };
  } finally {
    clearTimeout(timer);
  }
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  switch (message && message.type) {
    case 'tentacle:fetch-config':
      fetchConfig().then(sendResponse, (e) => sendResponse({ source: 'none', error: String(e) }));
      return true;
    case 'tentacle:open-options':
      chrome.runtime.openOptionsPage();
      return false;
    default:
      return false;
  }
});

chrome.action.onClicked.addListener(() => {
  chrome.runtime.openOptionsPage();
});

chrome.runtime.onInstalled.addListener(() => {
  ensureStorageVersion();
});
