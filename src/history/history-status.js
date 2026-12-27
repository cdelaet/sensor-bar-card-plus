const ATTRIBUTE = 'Entity attributes do not support historical statistics';
const METADATA = 'Long-term statistics are unavailable for this entity';
const MIN_MAX = 'Required minimum and maximum statistics are unavailable';
const UNITS = 'Statistics and Recorder units are incompatible';
const BOUNDARIES = 'Historical window boundaries are unsupported';
const INTERVALS = 'Required history intervals are missing';
const STALE = 'Cached history is stale; refresh failed';

const STRUCTURAL_FIXES = new Map([
  [ATTRIBUTE, 'Choose a shorter window or record the value as an entity.'],
  [METADATA, 'Check statistics for this entity or use a shorter window.'],
  [MIN_MAX, 'Use a shorter window or a source with minimum and maximum statistics.'],
  [UNITS, 'Check the entity and statistics units.'],
  [BOUNDARIES, 'Choose a different history window.'],
]);

// Translate only known conditions. Provider errors may contain transport details.
export function historyReason(result) {
  const status = result?.status;
  if (status === 'pending') return 'Historical data is still loading';
  if (status === 'invalid') return 'Historical window is invalid or unsupported';
  const coverage = result?.provenance?.coverage;
  const reason = coverage?.reason ?? coverage?.statistics?.reason ?? '';
  const error = result?.provenance?.error;
  const windowError = typeof error?.message === 'string' && /boundaries|whole UTC-hour|whole hours/.test(error.message);
  if (/attributes/.test(reason)) return ATTRIBUTE;
  if (/metadata/.test(reason)) return METADATA;
  if (/min\/max/.test(reason)) return MIN_MAX;
  if (/units are incompatible/.test(reason)) return UNITS;
  if (/missing|malformed/.test(reason)) return INTERVALS;
  if (windowError) return BOUNDARIES;
  if (status === 'stale') return STALE;
  if (status === 'partial') return 'History is incomplete';
  if (status === 'unavailable') return 'History is temporarily unavailable';
  return null;
}

function historyMessage(name, item, window, reason, fix) {
  if (item.status === 'invalid') return `Cannot show ${name}. Check the history window “${window}”.`;
  if (item.visible) return item.status === 'partial'
    ? `${reason}. The displayed ${name} may miss the true ${name === 'Peak' ? 'high' : 'low'}.`
    : `${reason}. The displayed ${name} may be out of date.`;
  const action = fix ?? (reason === INTERVALS ? 'Check history coverage for this period.'
    : 'Check Recorder and this entity’s history.');
  return `${reason}. Cannot show ${name}. ${action}`;
}

export function configuredWindowLabel(value) {
  if (value === null || value === undefined || value === '') return 'unspecified';
  if (typeof value === 'string') return value;
  try { return JSON.stringify(value); } catch { return String(value); }
}

export function historyDiagnostics(entity, peak, floor) {
  return [...historyMarkerDiagnostics(entity, 'peak', peak), ...historyMarkerDiagnostics(entity, 'floor', floor)];
}

export function historyMarkerDiagnostics(entity, key, item, path = `history.${key}`) {
  const name = key === 'peak' ? 'Peak' : 'Floor';
  if (!item?.enabled) return [];
  const diagnostics = [];
  if (item.windowHelperIssue) {
    const issue = item.windowHelperIssue;
    const fallback = configuredWindowLabel(issue.fallback);
    const cause = issue.reason === 'unavailable'
      ? `Window helper ${issue.helper} is unavailable.`
      : `Window helper ${issue.helper} selected “${issue.option}”, which is unsupported.`;
    const message = item.status === 'invalid' ? cause : `${cause} Falling back to “${fallback}”.`;
    diagnostics.push({ code: `history.window_helper.${issue.reason}`, severity: 'warning',
      path: `${path}.window_entity`, entity,
      area: `${name} marker · Window helper: ${issue.helper}`, reason: issue.reason, window: fallback, message });
  }
  if (!['invalid', 'unavailable', 'partial', 'stale'].includes(item.status)) return diagnostics;
  const fix = STRUCTURAL_FIXES.get(item.reason);
  const severity = item.status === 'invalid' || (!item.visible && fix) ? 'error' : 'warning';
  const window = configuredWindowLabel(item.window);
  const reason = item.reason === STALE ? 'History has not been refreshed' : item.reason ?? 'History is unavailable';
  diagnostics.push({
    code: `history.marker.${item.status}`,
    severity,
    path,
    entity,
    area: `${name} marker · Configured window: ${window}`,
    window,
    reason,
    message: historyMessage(name, item, window, reason, fix),
  });
  return diagnostics;
}
