import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { JSDOM } from 'jsdom';
import generator from '../../tools/build-seasonal-assets.cjs';
import { CHRISTMAS_SVG } from '../../src/seasonal/collections/christmas/assets-data.js';

const { assetsDirectory, outputFile, generate } = generator;
const files = fs.readdirSync(assetsDirectory).filter(name => name.endsWith('.svg')).sort();
const readSource = file => fs.readFileSync(path.join(assetsDirectory, file), 'utf8');

function inspectArtwork(parser, svg, file) {
  const doc = parser.parseFromString(svg, 'image/svg+xml');
  const root = doc.documentElement;
  expect(root.localName, file).toBe('svg');
  expect(root.namespaceURI, file).toBe('http://www.w3.org/2000/svg');
  expect(svg, file).not.toMatch(/<(?:script|foreignObject|image|text|style)\b/i);
  expect(svg, file).not.toMatch(/\son[a-z]+\s*=/i);
  expect(svg, file).not.toMatch(/(?:href|src)\s*=\s*["'](?!#)|url\((?!#)/i);

  // The overlay uses separate image documents. IDs need only be unique locally.
  const ids = [...doc.querySelectorAll('[id]')].map(el => el.id);
  expect(new Set(ids).size, file).toBe(ids.length);
  for (const id of ids) expect(id, file).toMatch(/^sbcp/);
  const references = [];
  for (const [, id] of svg.matchAll(/(?:url\(#|href\s*=\s*["']#)([^)"']+)/g)) {
    const target = doc.getElementById(id);
    expect(target, file + ' #' + id).not.toBeNull();
    references.push(target.localName);
  }
  const metadata = { title: doc.querySelector('title')?.textContent };
  for (const key of ['viewBox', 'width', 'height', 'role', 'aria-label']) {
    metadata[key] = root.getAttribute(key);
  }
  for (const [key, value] of Object.entries(metadata)) expect(value, file + ' ' + key).toBeTruthy();
  return { metadata, references };
}

describe('generated Christmas artwork data', () => {
  it('reproduces the committed module without changing the approved SVG files', () => {
    const originals = files.map(readSource);
    const committed = fs.readFileSync(outputFile, 'utf8');
    const generated = generate();
    expect(generated).toBe(committed);
    expect(generate()).toBe(generated);
    expect(files.map(readSource)).toEqual(originals);
    expect(files).toHaveLength(21);
    expect(Object.keys(CHRISTMAS_SVG)).toEqual(files.map(file => path.basename(file, '.svg')));
    const approved = originals.map(svg => svg.trim()).join('');
    expect(Object.values(CHRISTMAS_SVG).join('').length).toBeLessThan(approved.length);
  });

  it('preserves SVG metadata and local references in safe, self-contained images', () => {
    const parser = new (new JSDOM()).window.DOMParser();
    for (const file of files) {
      const original = inspectArtwork(parser, readSource(file), file);
      const generated = CHRISTMAS_SVG[path.basename(file, '.svg')];
      expect(inspectArtwork(parser, generated, file), file).toEqual(original);
    }
  });
});
