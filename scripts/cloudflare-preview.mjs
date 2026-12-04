import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const configPath = 'wrangler.preview.jsonc';
const worker = 'privatools-preview';
const origin = 'https://privatools-preview.asifbajeer2020.workers.dev';
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const config = readJson(configPath);
const mode = process.argv[2];

assert.ok(['check', 'serve'].includes(mode), 'Use check or serve.');
assert.equal(config.name, worker);
assert.equal(config.account_id, '9fd9bde6784e037e6d7bc8070eb41c54');
assert.equal(config.vars?.SITE_URL, origin);
assert.equal(config.main, '.open-next/worker.js');
assert.deepEqual(config.assets, { directory: '.open-next/assets', binding: 'ASSETS' });
assert.deepEqual(config.services, [{ binding: 'WORKER_SELF_REFERENCE', service: worker }]);
assert.equal(config.workers_dev, true);
assert.equal(config.preview_urls, false);
assert.ok(!config.route && !config.routes?.length && !config.env, 'Preview configuration must be isolated from custom routes and named environments.');

const env = {
  ...process.env,
  SITE_URL: origin,
  PRIVATOOLS_PREVIEW: '1',
  NEXT_TELEMETRY_DISABLED: '1',
  WRANGLER_SEND_METRICS: 'false',
};

function run(command, args) {
  const result = spawnSync(command, args, { env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run('opennextjs-cloudflare', ['build', '--config', configPath]);
const { config: builtConfig } = readJson('.next/required-server-files.json');
const { headers } = readJson('.next/routes-manifest.json');
assert.equal(builtConfig.env.SITE_URL, origin);
assert.equal(builtConfig.env.PRIVATOOLS_PREVIEW_BUILD, '1');
assert.ok(headers.some((route) => route.source === '/:path*' && route.headers.some(
  ({ key, value }) => key.toLowerCase() === 'x-robots-tag' && value === 'noindex',
)), 'Expected global preview noindex response header.');
assert.ok(statSync(config.main).isFile() && statSync(config.assets.directory).isDirectory());

const outdir = mkdtempSync(join(tmpdir(), 'privatools-preview-dry-run-'));
run('wrangler', ['deploy', '--config', configPath, '--dry-run', '--outdir', outdir]);
console.log(`Preview dry-run bundle: ${outdir}`);
if (mode === 'serve') {
  run('wrangler', ['dev', '--local', '--config', configPath, '--ip', '127.0.0.1']);
}
