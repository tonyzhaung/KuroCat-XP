import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

const project = fileURLToPath(new URL('../', import.meta.url));
const output = process.argv[2];
if (!output) throw new Error('Pass the output path for the dependency notices.');

const overrides = {
  'alloc-stdlib@0.3.0': 'alloc-stdlib-0.3.0.txt',
  'selectors@0.38.0': 'MPL-2.0.txt',
  'webview2-com@0.39.1': 'webview2-rs.txt',
  'webview2-com-macros@0.8.1': 'webview2-rs.txt',
  'webview2-com-sys@0.39.1': 'webview2-rs.txt',
};

function readPackageLicenses(directory, licenseFile) {
  const names = new Set(readdirSync(directory, { withFileTypes: true })
    .filter(entry => entry.isFile() && /^(licen[cs]e|notice|copying|copyright|unlicense)(?:$|[-_.])/i.test(entry.name))
    .map(entry => entry.name));
  if (licenseFile) {
    const name = relative(directory, resolve(directory, licenseFile));
    if (!name || name.startsWith('..') || isAbsolute(name)) {
      throw new Error('A declared license file is outside its package: ' + licenseFile);
    }
    names.add(name);
  }
  return [...names].sort().map(name => readFileSync(join(directory, name), 'utf8').trimEnd());
}

const cargo = spawnSync('cargo', [
  'metadata', '--locked', '--format-version', '1',
  '--filter-platform', 'x86_64-pc-windows-msvc',
  '--manifest-path', join(project, 'src-tauri', 'Cargo.toml'),
], { cwd: project, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
if (cargo.status !== 0) throw new Error(cargo.error?.message || cargo.stderr);
const metadata = JSON.parse(cargo.stdout);
const nodes = new Map(metadata.resolve.nodes.map(node => [node.id, node]));
const root = metadata.resolve.root;
const visited = new Set([root]);
const pending = [root];
while (pending.length) {
  for (const dependency of nodes.get(pending.pop()).deps) {
    if (visited.has(dependency.pkg) || !dependency.dep_kinds.some(kind => kind.kind === null)) continue;
    visited.add(dependency.pkg);
    pending.push(dependency.pkg);
  }
}

const sections = [
  'KuroCat XP Windows x64 dependency notices',
  'The project license and the BigFish asset notice are included separately.',
];
const crates = metadata.packages.filter(pkg => visited.has(pkg.id) && pkg.source)
  .sort((a, b) => (a.name + a.version).localeCompare(b.name + b.version, 'en'));
for (const pkg of crates) {
  const identity = pkg.name + '@' + pkg.version;
  const packagedLicenses = readPackageLicenses(dirname(pkg.manifest_path), pkg.license_file);
  const override = overrides[identity];
  if (override) packagedLicenses.push(readFileSync(join(project, 'licenses', override), 'utf8').trimEnd());
  if (!packagedLicenses.length) throw new Error('Missing license text for Rust package ' + identity);
  const crateSource = 'https://static.crates.io/crates/' + pkg.name + '/' + pkg.name + '-' + pkg.version + '.crate';
  sections.push([
    'Rust package ' + identity + ' (' + pkg.license + ')',
    'Corresponding source archive: ' + crateSource,
    ...packagedLicenses,
  ].join('\n\n'));
}

const lock = JSON.parse(readFileSync(join(project, 'package-lock.json'), 'utf8'));
for (const dependency of ['@tauri-apps/api', 'three', 'three-webgl1', 'vite']) {
  const directory = join(project, 'node_modules', dependency);
  const pkg = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
  if (pkg.version !== lock.packages['node_modules/' + dependency]?.version) {
    throw new Error('Installed dependency does not match the lockfile: ' + dependency);
  }
  const licenseTexts = readPackageLicenses(directory);
  if (!licenseTexts.length) throw new Error('Missing license text for npm package ' + dependency);
  sections.push(['JavaScript package ' + dependency + '@' + pkg.version + ' (' + pkg.license + ')', ...licenseTexts].join('\n\n'));
}

const sdk = '1.0.3800.47';
sections.push('Microsoft WebView2 SDK loader ' + sdk + '\n\n'
  + 'Source package: https://www.nuget.org/packages/Microsoft.Web.WebView2/' + sdk + '\n\n'
  + readFileSync(join(project, 'licenses', 'WebView2-SDK-' + sdk + '.txt'), 'utf8').trimEnd()
  + '\n\n' + readFileSync(join(project, 'licenses', 'WebView2-SDK-' + sdk + '-NOTICE.txt'), 'utf8').trimEnd());
writeFileSync(output, sections.join('\n\n' + '='.repeat(72) + '\n\n') + '\n', 'utf8');
console.log('Collected dependency notices for ' + crates.length + ' Rust packages and 4 JavaScript packages.');
