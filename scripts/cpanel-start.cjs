// CloudLinux's isolated filesystem can hide /etc/os-release and the openssl
// executable. Select a bundled engine that actually loads on this host.
const path = require('node:path');
process.env.NODE_ENV = 'production';
process.env.APP_ENV = 'production';
process.chdir(__dirname);

if (!process.env.PRISMA_QUERY_ENGINE_LIBRARY) {
  for (const version of ['3.0.x', '1.1.x']) {
    const engine = path.join(__dirname, 'release/node_modules/@prisma/client',
      'libquery_engine-rhel-openssl-' + version + '.so.node');
    try {
      require(engine);
      process.env.PRISMA_QUERY_ENGINE_LIBRARY = engine;
      break;
    } catch (error) {
      console.warn('Prisma engine unavailable for OpenSSL', version, error.code);
    }
  }
  if (!process.env.PRISMA_QUERY_ENGINE_LIBRARY) throw new Error('No compatible Prisma engine found');
}

import('./release/server.mjs').catch(error => {
  console.error('API startup failed', error.code || error.name);
  process.exit(1);
});
