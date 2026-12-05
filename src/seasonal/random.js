/** Small, dependency-free helpers for deterministic seasonal randomness. */

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function randomSeed() {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.getRandomValues === 'function') {
    const buffer = new Uint32Array(1);
    cryptoApi.getRandomValues(buffer);
    return buffer[0];
  }
  return Math.floor(Math.random() * 0xFFFFFFFF);
}

export function createRandom(seed = randomSeed()) {
  const random = mulberry32(seed);
  random.seed = seed;
  return random;
}

export function randomBetween(random, min, max) {
  if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min) return min;
  return min + random() * (max - min);
}

export function randomInteger(random, min, max) {
  return Math.floor(randomBetween(random, min, max + 1));
}

export function randomChoice(random, values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  return values[Math.min(values.length - 1, Math.floor(random() * values.length))];
}

export function shuffle(values, random) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}
