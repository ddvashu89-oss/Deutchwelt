// Run from the workspace root. Deploy the archive outside the domain document
// root, set the private environment there, and use dw-live.js as the startup file.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const work = path.resolve('tmp/cpanel-build');
fs.mkdirSync(work, { recursive: true });
const out = fs.mkdtempSync(path.join(work, 'deploy-'));
const client = path.join(out, 'release/node_modules/@prisma/client');
const run = (cmd, args, cwd = process.cwd()) => execFileSync(cmd, args, { cwd, stdio: 'inherit' });

run('npm', ['run', 'build', '--workspace=@deutschwelt/api']);
const schema = fs.readFileSync('apps/api/prisma/schema.prisma', 'utf8')
  .replace('generator client {', `generator client {
  output = "./client"
  binaryTargets = ["native", "rhel-openssl-3.0.x", "rhel-openssl-1.1.x"]`);
fs.writeFileSync(path.join(work, 'schema.prisma'), schema);
run('node_modules/.bin/prisma', ['generate', '--schema', path.join(work, 'schema.prisma')]);

// CloudLinux manages node_modules in the app root. Keep the generated
// client and its native engine next to the bundled code in a subdirectory.
fs.mkdirSync(path.join(client, 'runtime'), { recursive: true });
for (const file of ['index.js', 'default.js', 'package.json', 'schema.prisma', 'runtime/library.js',
  'libquery_engine-rhel-openssl-3.0.x.so.node', 'libquery_engine-rhel-openssl-1.1.x.so.node']) {
  fs.copyFileSync(path.join(work, 'client', file), path.join(client, file));
}

await build({
  entryPoints: ['apps/api/src/server.ts'],
  outfile: path.join(out, 'release/server.mjs'),
  bundle: true, platform: 'node', target: 'node20', format: 'esm',
  banner: { js: "import {createRequire as nodeRequire} from 'node:module'; const require = nodeRequire(import.meta.url);" },
  external: ['@prisma/client']
});
fs.copyFileSync('scripts/cpanel-start.cjs', path.join(out, 'dw-live.js'));
run('zip', ['-qr', 'dw-api.zip', 'dw-live.js', 'release'], out);
console.log(path.join(out, 'dw-api.zip'));
