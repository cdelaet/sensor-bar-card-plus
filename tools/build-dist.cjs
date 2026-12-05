const fs = require('fs');
const path = require('path');
const { createHash } = require('crypto');
const { buildSync, version: esbuildVersion } = require('esbuild');

const root = path.resolve(__dirname, '..');
const distDirectory = path.join(root, 'dist');
const artifactNames = [
  'sensor-bar-card-plus.js',
  'sensor-bar-card-plus-editor.js',
  'sensor-bar-card-plus-seasonal.js',
];
const [coreName, editorName, seasonalName] = artifactNames;
const buildOptions = {
  bundle: true,
  minify: true,
  format: 'esm',
  platform: 'browser',
  target: ['es2018'],
  supported: { 'dynamic-import': true, 'import-meta': true },
  logLevel: 'info',
};

function sourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const filename = path.join(directory, entry.name);
    return entry.isDirectory() ? sourceFiles(filename) : entry.name.endsWith('.js') ? [filename] : [];
  });
}

function getBuildIdentity() {
  const hash = createHash('sha256');
  hash.update(JSON.stringify({ esbuildVersion, buildOptions }));
  const inputs = [...sourceFiles(path.join(root, 'src')), __filename,
    path.join(root, 'package.json'), path.join(root, 'package-lock.json')].sort();
  for (const filename of inputs) {
    const name = path.relative(root, filename).split(path.sep).join('/');
    const bytes = fs.readFileSync(filename);
    hash.update(`${name.length}:${name}:${bytes.length}:`);
    hash.update(bytes);
  }
  return hash.digest('hex');
}

function digest(filename) {
  return createHash('sha256').update(fs.readFileSync(filename)).digest('hex');
}

function buildDist(outdir = distDirectory) {
  const buildIdentity = getBuildIdentity();
  // Companions are built before the core so the core can embed the final
  // companion content hashes for cache busting.
  const seasonalPath = path.join(outdir, seasonalName);
  buildSync({ ...buildOptions,
    entryPoints: [path.join(root, 'src', seasonalName)],
    outfile: seasonalPath,
    define: { __SBCP_BUILD_ID__: JSON.stringify(buildIdentity) },
  });
  const seasonalDigest = digest(seasonalPath);
  const editorPath = path.join(outdir, editorName);
  buildSync({ ...buildOptions,
    entryPoints: [path.join(root, 'src', editorName)],
    outfile: editorPath,
    define: { __SBCP_BUILD_ID__: JSON.stringify(buildIdentity) },
  });
  const editorDigest = digest(editorPath);
  buildSync({ ...buildOptions,
    entryPoints: [path.join(root, 'src', coreName)],
    outfile: path.join(outdir, coreName),
    define: {
      __SBCP_BUILD_ID__: JSON.stringify(buildIdentity),
      __SBCP_EDITOR_FILE__: JSON.stringify(`./${editorName}`),
      __SBCP_EDITOR_DIGEST__: JSON.stringify(editorDigest),
      __SBCP_SEASONAL_FILE__: JSON.stringify(`./${seasonalName}`),
      __SBCP_SEASONAL_DIGEST__: JSON.stringify(seasonalDigest),
    },
  });
  return { buildIdentity, editorDigest, seasonalDigest };
}

if (require.main === module) buildDist();

module.exports = { buildDist, getBuildIdentity, artifactNames, distDirectory };
