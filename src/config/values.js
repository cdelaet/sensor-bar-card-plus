// Leaf value helpers shared by the entity configuration normaliser and the
// stack configuration normaliser. Kept dependency-free so neither normaliser
// has to import the other.

export function looksLikeEntityId(value) {
  return typeof value === 'string' && /^[a-z0-9_]+\.[a-z0-9_]+$/i.test(value.trim());
}

export function parsePercentLiteral(value) {
  if (typeof value !== 'string') return null;
  const match = value.match(/^\s*([+-]?(?:\d+(?:\.\d+)?|\.\d+))\s*%\s*$/);
  if (!match) return null;
  const percent = parseFloat(match[1]);
  return Number.isFinite(percent) ? percent : null;
}

export function getFiniteNumber(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const num = Number(trimmed);
    return Number.isFinite(num) ? num : null;
  }
  return null;
}
