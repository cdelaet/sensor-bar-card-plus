/**
 * Move existing keyed rows into the requested order and remove stale rows.
 * Content updates, ownership and focus recovery stay with the caller.
 */
export function placeKeyedRows(list, orderedRows, { keyAttribute = 'itemKey' } = {}) {
  if (!list?.insertBefore || !list?.children) return false;
  const desired = [];
  const seen = new Set();
  for (const row of orderedRows) {
    const key = row?.dataset?.[keyAttribute];
    if (!key || seen.has(key)) continue;
    seen.add(key);
    desired.push(row);
  }

  let cursor = list.firstElementChild;
  for (const row of desired) {
    if (row === cursor) {
      cursor = cursor.nextElementSibling;
      continue;
    }
    list.insertBefore(row, cursor);
  }

  for (const child of Array.from(list.children)) {
    if (!seen.has(child.dataset?.[keyAttribute])) child.remove();
  }
  return true;
}

export function keyedRow(list, key, { keyAttribute = 'itemKey' } = {}) {
  if (!list?.children) return null;
  return Array.from(list.children).find(row => row.dataset?.[keyAttribute] === key) ?? null;
}
