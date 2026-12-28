// Deterministic PRNG (Mulberry32) and smooth 1D value noise.
// Pure JS, works identically in Node.js and Electron renderer.

export function createRng(seed = 1337) {
  let a = (seed >>> 0) || 1;
  return {
    next() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(min, max) {
      return min + (max - min) * this.next();
    },
    int(min, max) {
      return Math.floor(this.range(min, max + 1));
    },
    chance(p) {
      return this.next() < p;
    },
    sign() {
      return this.next() < 0.5 ? -1 : 1;
    },
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length)];
    },
    // Gaussian-ish value via CLT (centered at 0, ~[-1, 1])
    bell() {
      return (this.next() + this.next() + this.next()) / 1.5 - 1;
    },
  };
}

export function hashSeed(...vals) {
  let h = 2166136261 >>> 0;
  for (const v of vals) {
    const n = Math.floor(v * 1000) | 0;
    h ^= n & 0xff;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= (n >>> 8) & 0xff;
    h = Math.imul(h, 16777619) >>> 0;
    h ^= (n >>> 16) & 0xff;
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

export function valueNoise1D(x, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const u = f * f * (3 - 2 * f);
  const a = (hashSeed(i, seed) % 10000) / 10000;
  const b = (hashSeed(i + 1, seed) % 10000) / 10000;
  return (a + (b - a) * u) * 2 - 1; // [-1, 1]
}
