import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHRISTMAS_SVG } from '../../src/seasonal/collections/christmas/assets-data.js';

const root = fileURLToPath(new URL('../../', import.meta.url));
const assetsDirectory = path.join(root, 'src', 'seasonal', 'collections', 'christmas', 'assets');

describe('generated Christmas artwork data', () => {
  it('matches the committed approved SVG files exactly', () => {
    const files = fs.readdirSync(assetsDirectory).filter(name => name.endsWith('.svg')).sort();
    const ids = files.map(name => name.replace(/\.svg$/, '')).sort();
    expect(files).toHaveLength(21);
    expect(Object.keys(CHRISTMAS_SVG).sort()).toEqual(ids);
    for (const file of files) {
      const id = file.replace(/\.svg$/, '');
      const svg = fs.readFileSync(path.join(assetsDirectory, file), 'utf8').trim();
      expect(CHRISTMAS_SVG[id], file).toBe(svg);
    }
  });

  it('keeps the artwork self-contained, script-free and transparent', () => {
    for (const [id, svg] of Object.entries(CHRISTMAS_SVG)) {
      expect(svg, id).toContain('<svg');
      expect(svg, id).toContain('viewBox=');
      expect(svg, id).not.toMatch(/<script\b/i);
      expect(svg, id).not.toMatch(/\son[a-z]+\s*=/i);
      expect(svg, id).not.toMatch(/<foreignObject\b/i);
      expect(svg, id).not.toMatch(/<image\b/i);
      expect(svg, id).not.toMatch(/<text\b/i);
      expect(svg, id).not.toMatch(/(?:href|src)\s*=\s*["']https?:/i);
      expect(svg, id).not.toMatch(/url\(\s*['"]?(?:https?:|\/\/|data:)/i);
      expect(svg, id).toMatch(/<title\b/i);
      expect(svg, id).toContain('width="');
      expect(svg, id).toContain('height="');
      // Internal identifiers are scoped to the sbcp namespace; the runtime uses
      // ordinary <img> elements, so repeated instances cannot collide.
      for (const match of svg.matchAll(/\sid="([^"]+)"/g)) expect(match[1], id).toMatch(/^sbcp/);
    }
  });
});
