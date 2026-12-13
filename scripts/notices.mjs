// Builds THIRD_PARTY_NOTICES.md from the packages that actually ended up in dist/ (tsup metafile).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const meta = JSON.parse(readFileSync('dist/metafile-esm.json', 'utf8'));
const pkgs = new Set();
for (const input of Object.keys(meta.inputs)) {
  const m = input.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/g);
  if (m) pkgs.add(m[m.length - 1].replace('node_modules/', ''));
}
const findPkgDir = (name) => {
  for (const input of Object.keys(meta.inputs)) {
    const i = input.lastIndexOf(`node_modules/${name}/`);
    if (i >= 0) return input.slice(0, i + `node_modules/${name}`.length);
  }
};
let out = '# Third-party notices\n\nThis package bundles the following open-source software. Their licenses follow.\n';
for (const name of [...pkgs].sort()) {
  const dir = findPkgDir(name);
  const pj = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  const lic = readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f));
  out += `\n---\n\n## ${name} ${pj.version}\n\nLicense: ${pj.license ?? 'see below'}${pj.repository ? `\nSource: ${typeof pj.repository === 'string' ? pj.repository : pj.repository.url}` : ''}\n\n`;
  out += lic ? '```\n' + readFileSync(join(dir, lic), 'utf8').trim() + '\n```\n' : '_No license file in the package; see the license field above._\n';
}
writeFileSync('THIRD_PARTY_NOTICES.md', out);
console.log([...pkgs].sort().join(', '));
