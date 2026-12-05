// Build defines are also supplied by the source-mode development server.
const buildIdentity = typeof __SBCP_BUILD_ID__ === 'string' ? __SBCP_BUILD_ID__ : null;

const companions = new Map();

/**
 * Register one fixed-filename companion module.
 *
 * Companion definitions are intentionally declarative and small. This is a
 * loading mechanism, not a plugin framework: the core knows every companion it
 * may request, and each companion owns its own functionality.
 */
export function defineCompanion(id, {
  file,
  cacheKey = '',
  validate = () => {},
  messages = {},
}) {
  companions.set(id, {
    id,
    file,
    cacheKey,
    validate,
    messages: {
      sourceMode: `Use the Sensor Bar Card Plus development server for source ${id} companions, then refresh Home Assistant.`,
      updated: 'Sensor Bar Card Plus was updated. Refresh Home Assistant to load the matching companion.',
      unavailable: `Unable to load the Sensor Bar Card Plus ${id} companion. Check connectivity, then refresh Home Assistant.`,
      ...messages,
    },
    module: null,
    pending: null,
    attempts: 0,
    lastFailure: null,
  });
}

function companion(id) {
  const entry = companions.get(id);
  if (!entry) throw new Error(`Unknown Sensor Bar Card Plus companion: ${id}`);
  return entry;
}

/**
 * Load a registered companion once per page. Concurrent callers share the same
 * import promise. A failed attempt may be explicitly retried once with a new
 * module-cache identity; after that the cached failure is returned.
 */
export async function loadCompanion(id) {
  const entry = companion(id);
  if (entry.module) return entry.module;
  if (entry.pending) return entry.pending;
  if (entry.lastFailure && entry.attempts >= 2) throw entry.lastFailure;
  if (!buildIdentity) throw new Error(entry.messages.sourceMode);

  const attempt = entry.attempts + 1;
  entry.attempts = attempt;
  entry.pending = (async () => {
    const url = new URL(entry.file, import.meta.url);
    url.searchParams.set('sbcp_build', entry.cacheKey);
    // A failed import is cached by browsers, so the retry uses a new URL.
    if (attempt > 1) url.searchParams.set('sbcp_retry', '1');
    let loaded;
    try {
      loaded = await import(url.href);
    } catch (cause) {
      throw new Error(entry.messages.unavailable, { cause });
    }
    if (!loaded || loaded.buildIdentity !== buildIdentity) throw new Error(entry.messages.updated);
    await entry.validate(loaded);
    entry.module = loaded;
    return loaded;
  })();

  try {
    return await entry.pending;
  } catch (error) {
    entry.lastFailure = error;
    throw error;
  } finally {
    entry.pending = null;
  }
}

export function getCompanionLoadState(id) {
  const entry = companion(id);
  return {
    loaded: Boolean(entry.module),
    pending: Boolean(entry.pending),
    attempts: entry.attempts,
    failed: Boolean(entry.lastFailure),
  };
}

export function __resetCompanionLoaderForTests() {
  for (const entry of companions.values()) {
    entry.module = null;
    entry.pending = null;
    entry.attempts = 0;
    entry.lastFailure = null;
  }
}
