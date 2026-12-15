#!/usr/bin/env node
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(path.join(root, 'distribution.json'))) {
  throw new Error('A self-hosted export directory is required.');
}
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'distribution.json'), 'utf8'));
if (manifest.edition !== 'self_hosted' || !Array.isArray(manifest.files)) {
  throw new Error('Invalid distribution manifest.');
}

const expected = new Map(manifest.files.map((file) => [file.path, file.sha256]));
const actual = new Set();
const walk = (dir) => {
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, item.name);
    const relative = path.relative(root, full).replaceAll(path.sep, '/');
    if (item.isSymbolicLink()) throw new Error(`Symlink forbidden: ${relative}`);
    if (item.isDirectory()) walk(full);
    else if (relative !== 'distribution.json') {
      actual.add(relative);
      const expectedHash = expected.get(relative);
      const fileContent = fs.readFileSync(full);
      const actualHash = crypto.createHash('sha256').update(fileContent).digest('hex');
      if (!expectedHash || actualHash !== expectedHash) throw new Error(`Unexpected or modified file: ${relative}`);
      if (/\.(?:[cm]?[jt]sx?|sql|md|json|ya?ml|toml|sh|conf|env|txt)$/i.test(relative)) {
        const body = fileContent.toString('utf8');
        if (/\bsbp_[A-Za-z0-9]{20,}\b/.test(body) ||
            /postgres(?:ql)?:\/\/[^\s/@:]+:[^\s/@${}]+@/i.test(body)) {
          throw new Error(`Potential credential in export: ${relative}`);
        }
      }
    }
  }
};
walk(root);
if (actual.size !== expected.size) throw new Error('Export is missing one or more files.');

const forbidden = [
  '.git', 'src/pages/ServiceLanding.tsx', 'src/pages/SignUpPage.tsx',
  'src/pages/OrderDemoFilm.tsx', 'public/images/landing',
  'public/og-digimenu-v2.png', 'public/og-digimenu-v3.png',
  'deploy/self-hosted/scripts/digimenu-ctl.sh',
  'deploy/self-hosted/scripts/digimenu-ctl.ps1',
  'deploy/self-hosted/.env', 'deploy/self-hosted/.env.secrets',
  'deploy/self-hosted/digimenu.env', 'deploy/self-hosted/backups',
];
for (const relative of forbidden) {
  if (fs.existsSync(path.join(root, relative))) throw new Error(`Private path leaked: ${relative}`);
}
const read = (relative) => fs.readFileSync(path.join(root, relative), 'utf8');
if (/ServiceLanding|SignUpPage/.test(read('src/App.tsx')) ||
    /saas_landing|saas_unified|tenant_subdomain/.test(read('src/config/hostRouting.ts')) ||
    /"saas"|VITE_APP_EDITION/.test(read('src/config/runtimeConfig.ts')) ||
    /APP_EDITION \|\||=== "saas"/.test(read('deploy/self-hosted/bootstrap/bootstrap.mjs')) ||
    /APP_EDITION:.*\$|APP_EDITION:\s*saas|LANDING_DOMAIN:|BASE_TENANT_DOMAIN:/.test(read('deploy/self-hosted/docker-compose.yml')) ||
    /LANDING_DOMAIN:|BASE_TENANT_DOMAIN:/.test(read('deploy/self-hosted/docker-compose.dokploy.yml')) ||
    /APP_EDITION=saas|LANDING_DOMAIN=|BASE_TENANT_DOMAIN=/.test(read('deploy/self-hosted/digimenu.env.example')) ||
    /:latest/.test(read('deploy/self-hosted/versions.env'))) {
  throw new Error('SaaS-only code or unpinned image detected in export.');
}
console.log(`Verified self-hosted ${manifest.releaseVersion}: ${actual.size} files`);
