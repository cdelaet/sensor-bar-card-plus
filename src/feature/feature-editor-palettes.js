import { cloneDeep, isObject } from '../editor/shared/editor-config.js';
import { BAR_PAINT } from '../view-model/paint-destinations.js';
import { isValidGroupedPaintProperty } from '../config/normalize.js';
import { createDestinationBindings } from '../editor/shared/paint-destination.js';

function displayBoundary(value) {
  if (!isObject(value)) return value;
  if (Number.isFinite(value.percent)) return `${value.percent}%`;
  return value.fixed ?? value.value;
}

export function createFeaturePaletteArray(context, kind, destination = BAR_PAINT) {
  let section;
  const rawRows = (scope, controller) => {
    const resolved = controller.readPaintProperty(scope, kind);
    if (Array.isArray(resolved)) return resolved;
    return kind === 'segments' ? controller._getFallbackSegments(scope) : controller._getDefaultGradientStops();
  };
  return {
    destination,
    patchOnly: true,
    autoEnds: kind === 'segments',
    rows(scope, controller) {
      section = controller;
      return rawRows(scope, controller);
    },
    displayRows(rows, controller) {
      // Display normalization is intentionally separate from persistence.
      return rows.map(row => kind === 'segments'
        ? { ...row, from: displayBoundary(row?.from), to: displayBoundary(row?.to) }
        : { ...row, pos: controller._normalizeGradientStopPosValue(row?.pos) ?? row?.pos });
    },
    write(scope, _displayRows, options, operation, editingRows, recordRows) {
      if (!operation) throw new Error('Feature palette writes require an explicit item operation');
      const paletteOptions = { ...options, paletteEdit: true,
        paletteAction: options?.paletteAction ?? operation.type !== 'edit' };
      const rows = [...(editingRows ?? rawRows(scope, section))];
      if (operation.type === 'edit') {
        if (operation.index < 0 || operation.index >= rows.length) return false;
        const row = { ...rows[operation.index], [operation.field]: operation.value };
        if (operation.value === undefined) delete row[operation.field];
        rows[operation.index] = row;
      } else if (operation.type === 'add') rows.splice(operation.index ?? rows.length, 0, cloneDeep(operation.item));
      else if (operation.type === 'remove') rows.splice(operation.index, 1);
      else throw new Error('Unsupported palette operation');
      // Released aliases can retain malformed rows beside usable ones. Keep
      // that source intact until the edited list is valid as grouped Paint.
      if (destination === BAR_PAINT && BAR_PAINT.aliases[kind].some(path => context.read(scope, path) !== undefined)
        && !isValidGroupedPaintProperty(kind, rows)) return false;
      recordRows(rows);
      const applied = createDestinationBindings(context, scope, destination).set(kind, rows, paletteOptions);
      if (applied !== false && operation.type !== 'edit') {
        if (kind === 'segments') section._clearSegmentScopeTextState(scope);
        else section._clearGradientStopScopeTextState(scope);
      }
      return applied;
    },
  };
}
