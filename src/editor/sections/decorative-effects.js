import { christmasEndDate, isChristmasActive } from '../../seasonal/collections/christmas/calendar.js';
import { DEFAULT_SEASONAL_MODE, normalizeSeasonalMode } from '../../seasonal/modes.js';
import {
  deletePathValue,
  pruneEmptyObjectsInTarget,
  setPathValue,
} from '../shared/editor-config.js';
import { escapeAttribute } from '../shared/editor-controls.js';

const ADVANCED_CARD_MODES = new Set(['always', 'forced']);
const EXPLICIT_DATE_FORMATS = new Set(['DMY', 'MDY', 'YMD']);
const UNAVAILABLE_DIAGNOSTICS = new Set(['connection_unavailable', 'dashboard_unavailable']);
const CARD_MODE_LABELS = Object.freeze({
  never: 'Off',
  random: 'On',
  always: 'On (always)',
  forced: 'Forced',
});

function hasOwn(value, key) {
  return Boolean(value) && Object.prototype.hasOwnProperty.call(value, key);
}

function registryFor(context) {
  return context?.paintPresetRegistry ?? {};
}

function modeDescription(mode) {
  if (mode === 'never') return 'off';
  if (mode === 'random') return 'occasional decorations';
  if (mode === 'always') return 'always-on decorations (YAML)';
  if (mode === 'forced') return 'forced review decorations (YAML)';
  return 'occasional decorations';
}

function dashboardModeSentence(mode) {
  if (mode === 'never') return 'Decorative effects are off for this dashboard.';
  if (mode === 'random') return 'Occasional decorations are active for this dashboard.';
  if (mode === 'always') return 'Always-on decorations (YAML) are active for this dashboard.';
  if (mode === 'forced') return 'Forced review decorations (YAML) are active for this dashboard.';
  return 'Occasional decorations are active for this dashboard.';
}

function normalizeLanguage(locale) {
  return typeof locale?.language === 'string' && locale.language.trim()
    ? locale.language.trim()
    : undefined;
}

function normalizeDateFormat(locale) {
  return typeof locale?.date_format === 'string'
    ? locale.date_format.trim().toUpperCase()
    : '';
}

function fallbackDate(date) {
  try {
    return new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric' }).format(date);
  } catch {
    const day = date.getDate();
    const month = date.getMonth() + 1;
    return `${day}/${month}`;
  }
}

/**
 * Format a day/month without restating any seasonal rule. Home Assistant's
 * explicit DMY/MDY/YMD preferences are honoured; language/system fall back to
 * the locale's natural day/month order.
 */
export function formatSeasonalEndDate(date, locale = null) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
  const language = normalizeLanguage(locale);
  const rawDateFormat = typeof locale?.date_format === 'string' ? locale.date_format.trim().toLowerCase() : '';
  const dateFormat = rawDateFormat.toUpperCase();
  const localeString = rawDateFormat === 'system' ? undefined : language;
  try {
    if (!EXPLICIT_DATE_FORMATS.has(dateFormat)) {
      return new Intl.DateTimeFormat(localeString, { month: 'long', day: 'numeric' }).format(date);
    }
    const parts = new Intl.DateTimeFormat(localeString, {
      year: 'numeric', month: 'long', day: 'numeric',
    }).formatToParts(date);
    const day = parts.find(part => part.type === 'day')?.value ?? String(date.getDate());
    const month = parts.find(part => part.type === 'month')?.value ?? '';
    const literal = parts.find(part => part.type === 'literal')?.value ?? ' ';
    return dateFormat === 'DMY' ? `${day}${literal}${month}` : `${month}${literal}${day}`;
  } catch {
    return fallbackDate(date);
  }
}

export function getDecorativeEffectsContextKey(now = new Date(), locale = null) {
  const active = isChristmasActive(now);
  if (!active) {
    return `inactive:${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  }
  const end = christmasEndDate(now);
  const language = normalizeLanguage(locale) ?? '';
  const dateFormat = normalizeDateFormat(locale);
  const endKey = end
    ? `${end.getFullYear()}-${end.getMonth()}-${end.getDate()}`
    : 'unavailable';
  return `active:${endKey}:${language}:${dateFormat}`;
}

export function getDecorativeEffectsContext(now = new Date(), locale = null) {
  const key = getDecorativeEffectsContextKey(now, locale);
  if (!key.startsWith('active:')) return { key, message: '' };
  const end = christmasEndDate(now);
  return {
    key,
    message: `Christmas decorations automatically end after ${formatSeasonalEndDate(end ?? now, locale)}.`,
  };
}

export function getDecorativeEffectsState(context) {
  const registry = registryFor(context);
  const cardRaw = context.read({ type: 'card' }, ['easter_eggs']);
  const cardHasMode = cardRaw !== undefined;
  const cardMode = normalizeSeasonalMode(cardRaw);
  const cardInvalid = cardHasMode && !cardMode;

  const dashboardSettings = registry.dashboardSettings ?? {};
  const dashboardHasMode = hasOwn(dashboardSettings, 'easter_eggs');
  const dashboardRaw = dashboardHasMode ? dashboardSettings.easter_eggs : undefined;
  const dashboardMode = normalizeSeasonalMode(dashboardRaw);
  const dashboardInvalid = dashboardHasMode && !dashboardMode;
  const conflictCount = Number(registry.dashboardSettingConflicts?.easter_eggs);
  const dashboardConflict = Number.isInteger(conflictCount) && conflictCount > 1;

  const draftRaw = context.read({ type: 'card' }, ['dashboard_settings', 'easter_eggs']);
  const draftHasMode = draftRaw !== undefined;
  const draftMode = normalizeSeasonalMode(draftRaw);
  const draftInvalid = draftHasMode && !draftMode;

  const loading = (registry.status ?? 'loading') === 'loading';
  const unavailable = registry.status === 'error'
    || registry.status === 'unavailable'
    || UNAVAILABLE_DIAGNOSTICS.has(registry.diagnostic?.code);

  let effectiveMode = null;
  if (cardMode) effectiveMode = cardMode;
  else if (!loading) {
    effectiveMode = dashboardConflict || dashboardInvalid ? DEFAULT_SEASONAL_MODE
      : dashboardMode ?? DEFAULT_SEASONAL_MODE;
  }

  const dashboardDisplayMode = draftHasMode
    ? (draftMode ?? (draftInvalid ? 'invalid' : null))
    : (dashboardMode ?? (dashboardInvalid ? 'invalid' : null));
  const dashboardChecked = dashboardDisplayMode === 'never';
  const dashboardEditable = !loading && !unavailable
    && (draftHasMode || (!dashboardHasMode && !dashboardConflict));
  const showRemove = !loading && !unavailable && draftHasMode && draftMode !== 'never';
  const pendingSave = draftHasMode && (
    !dashboardHasMode || dashboardConflict || dashboardInvalid || draftMode !== dashboardMode
  );

  let summary;
  if (cardMode) summary = `${CARD_MODE_LABELS[cardMode]} · card override`;
  else if (cardInvalid) summary = 'Invalid · inherited';
  else if (loading) summary = 'Checking dashboard…';
  else if (dashboardConflict) summary = 'Conflict · built-in fallback';
  else if (draftHasMode && pendingSave) {
    summary = draftInvalid
      ? 'Invalid · pending dashboard save'
      : `${CARD_MODE_LABELS[draftMode]} · pending dashboard save`;
  } else if (dashboardMode) summary = `${CARD_MODE_LABELS[dashboardMode]} · inherited`;
  else if (dashboardInvalid) summary = 'Invalid dashboard · built-in fallback';
  else summary = `${CARD_MODE_LABELS[DEFAULT_SEASONAL_MODE]} · default`;

  let cardStatus;
  let warning = dashboardConflict || dashboardInvalid || cardInvalid;
  if (cardInvalid) {
    cardStatus = 'The YAML decorative-effects value is invalid. This card inherits the dashboard setting.';
  } else if (cardMode) {
    cardStatus = cardMode === 'always' || cardMode === 'forced'
      ? `This card uses the YAML-only ${JSON.stringify(cardMode)} mode.`
      : `This card overrides the dashboard: ${modeDescription(cardMode)}.`;
  } else if (loading) {
    cardStatus = 'Checking the saved dashboard setting…';
  } else if (dashboardConflict) {
    cardStatus = `The dashboard setting is defined by ${conflictCount} cards and is ignored. The built-in ${modeDescription(DEFAULT_SEASONAL_MODE)} apply.`;
  } else if (dashboardInvalid) {
    cardStatus = `The saved dashboard value is invalid and is ignored. The built-in ${modeDescription(DEFAULT_SEASONAL_MODE)} apply.`;
  } else if (unavailable) {
    cardStatus = `The saved dashboard setting is unavailable. The built-in ${modeDescription(DEFAULT_SEASONAL_MODE)} apply.`;
  } else if (dashboardMode) {
    cardStatus = `Inherited from the dashboard: ${modeDescription(dashboardMode)}.`;
  } else {
    cardStatus = `Using the built-in default: ${modeDescription(DEFAULT_SEASONAL_MODE)}.`;
  }

  let dashboardStatus;
  if (loading) {
    dashboardStatus = 'Checking the saved dashboard setting…';
  } else if (unavailable) {
    dashboardStatus = 'The saved dashboard setting is unavailable. Card-level settings still work.';
  } else if (dashboardConflict) {
    dashboardStatus = `${conflictCount} cards define this dashboard setting. It is ignored; cards use the built-in ${modeDescription(DEFAULT_SEASONAL_MODE)} unless they override it. Remove the duplicate definition or turn decorations off for this card.`;
  } else if (dashboardHasMode && !draftHasMode) {
    dashboardStatus = dashboardInvalid
      ? 'This dashboard stores an invalid decorative-effects value. Another card owns it; edit that card to repair it.'
      : `${dashboardModeSentence(dashboardMode)} Another card stores the setting. Edit that card to change it.`;
  } else if (draftHasMode) {
    if (draftInvalid) {
      dashboardStatus = 'This card stores an invalid dashboard value. It is ignored; remove it or choose Off.';
    } else {
      dashboardStatus = `${dashboardModeSentence(draftMode)} This card stores the setting.`;
    }
    if (pendingSave) dashboardStatus += ' Save the dashboard to apply this change to other cards.';
  } else {
    dashboardStatus = `No card on this dashboard sets a decorative effects value. Cards use the built-in ${modeDescription(DEFAULT_SEASONAL_MODE)}.`;
  }

  const cardOptions = [
    { value: 'inherit', label: 'Use dashboard setting' },
    { value: 'random', label: 'On' },
    { value: 'never', label: 'Off' },
  ];
  if (ADVANCED_CARD_MODES.has(cardMode)) {
    cardOptions.push({
      value: cardMode,
      label: cardMode === 'always' ? 'Always (YAML)' : 'Forced (review, YAML)',
    });
  }
  const cardSelectValue = cardInvalid ? '' : (cardMode ?? 'inherit');
  const cardPlaceholder = cardInvalid
    ? [{ value: '', label: 'Invalid YAML value', disabled: true }]
    : [];

  return {
    cardMode,
    cardInvalid,
    cardStatus,
    cardSelectValue,
    cardOptions,
    cardPlaceholder,
    dashboardConflict,
    dashboardEditable,
    dashboardChecked,
    dashboardInvalid,
    dashboardStatus,
    effectiveMode,
    pendingSave,
    showRemove,
    summary,
    warning,
  };
}

function renderOptions(state) {
  return [
    ...state.cardPlaceholder,
    ...state.cardOptions,
  ].map(option => `<option value="${escapeAttribute(option.value)}"${option.value === state.cardSelectValue ? ' selected' : ''}${option.disabled ? ' disabled' : ''}>${escapeAttribute(option.label)}</option>`).join('');
}

function renderStatus(id, text, warning) {
  return `<div id="${id}" class="section-note"${warning ? ' data-tone="warning"' : ''}>${escapeAttribute(text)}</div>`;
}

export function renderDecorativeEffectsSection(context, { renderGroup, now = new Date() } = {}) {
  const state = getDecorativeEffectsState(context);
  const contextual = getDecorativeEffectsContext(now, context?.hass?.locale);
  return `<div class="section decorative-effects-section">
    ${renderGroup({
      group: 'decorative-effects',
      title: 'Decorative Effects',
      summary: state.summary,
      content: `
        <div class="field-row">
          <label for="decorative-effects-card-mode">This card</label>
          <select id="decorative-effects-card-mode" data-field="decorative-effects-card-mode">${renderOptions(state)}</select>
          ${renderStatus('decorative-effects-card-status', state.cardStatus, state.warning)}
        </div>
        <div class="field-row">
          <div class="toggle">
            <input id="decorative-effects-dashboard-off" type="checkbox" data-kind="decorative-effects-dashboard-off"${state.dashboardChecked ? ' checked' : ''}${state.dashboardEditable ? '' : ' disabled'}>
            <label for="decorative-effects-dashboard-off">Disable decorative effects for this dashboard</label>
          </div>
          ${renderStatus('decorative-effects-dashboard-status', state.dashboardStatus, state.warning)}
          <div class="decorative-effects-dashboard-actions">
            <button type="button" data-action="remove-dashboard-decorative-effects"${state.showRemove ? '' : ' hidden'}>Remove dashboard setting</button>
          </div>
        </div>
        <div class="section-note">Dashboard-wide changes apply after saving the dashboard. No page reload is required.</div>
        <div class="section-note">Card changes apply immediately.</div>
      `,
    })}
    <div id="decorative-effects-context" class="section-note decorative-effects-context"${contextual.message ? '' : ' hidden'}>${escapeAttribute(contextual.message)}</div>
  </div>`;
}

function setElementText(root, id, text) {
  const element = root?.querySelector?.(`#${id}`);
  if (!element) return;
  if (element.textContent !== text) element.textContent = text;
}

function setWarningTone(root, id, warning) {
  const element = root?.querySelector?.(`#${id}`);
  if (!element) return;
  if (warning) element.dataset.tone = 'warning';
  else delete element.dataset.tone;
}

export function syncDecorativeEffectsControls(root, context) {
  if (!root) return;
  const state = getDecorativeEffectsState(context);
  const select = root.querySelector('#decorative-effects-card-mode');
  if (select && select.value !== state.cardSelectValue) select.value = state.cardSelectValue;
  const checkbox = root.querySelector('#decorative-effects-dashboard-off');
  if (checkbox) {
    checkbox.checked = state.dashboardChecked;
    checkbox.disabled = !state.dashboardEditable;
  }
  const remove = root.querySelector('[data-action="remove-dashboard-decorative-effects"]');
  if (remove) remove.hidden = !state.showRemove;
  setElementText(root, 'card-group-decorative-effects-summary', state.summary);
  setElementText(root, 'decorative-effects-card-status', state.cardStatus);
  setElementText(root, 'decorative-effects-dashboard-status', state.dashboardStatus);
  setWarningTone(root, 'decorative-effects-card-status', state.cardInvalid);
  setWarningTone(root, 'decorative-effects-dashboard-status', state.dashboardConflict || state.dashboardInvalid);
}

export function syncDecorativeEffectsContext(root, context, now = new Date()) {
  const contextual = getDecorativeEffectsContext(now, context?.hass?.locale);
  const element = root?.querySelector?.('#decorative-effects-context');
  if (!element) return contextual;
  if (element.textContent !== contextual.message) element.textContent = contextual.message;
  element.hidden = !contextual.message;
  return contextual;
}

export function handleDecorativeEffectsField(context, { field, kind, value }) {
  if (field === 'decorative-effects-card-mode') {
    if (!['inherit', 'random', 'never', 'always', 'forced'].includes(value)) return true;
    if (ADVANCED_CARD_MODES.has(value)) return true;
    context.mutate({ type: 'card' }, target => value === 'inherit'
      ? deletePathValue(target, ['easter_eggs'])
      : setPathValue(target, ['easter_eggs'], value), { rerender: true });
    return true;
  }
  if (kind === 'decorative-effects-dashboard-off') {
    const state = getDecorativeEffectsState(context);
    if (!state.dashboardEditable) return true;
    context.mutate({ type: 'card' }, target => {
      if (value) return setPathValue(target, ['dashboard_settings', 'easter_eggs'], 'never');
      return pruneEmptyObjectsInTarget(
        deletePathValue(target, ['dashboard_settings', 'easter_eggs']),
        ['dashboard_settings'],
      );
    });
    return true;
  }
  return false;
}

export function removeDashboardDecorativeEffects(context) {
  context.mutate({ type: 'card' }, target => pruneEmptyObjectsInTarget(
    deletePathValue(target, ['dashboard_settings', 'easter_eggs']),
    ['dashboard_settings'],
  ), { rerender: true });
}
