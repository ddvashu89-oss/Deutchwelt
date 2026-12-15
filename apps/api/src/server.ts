import app from './app.js';
import { env, productionConfigProblems } from './config/env.js';
import { checkDatabaseConnection } from './services/prisma.js';

async function bootstrap() {
  if (productionConfigProblems.length) {
    throw new Error(`Invalid production configuration:\n- ${productionConfigProblems.join('\n- ')}`);
  }
  // A persistent Node process can start before the local MariaDB service is ready.
  // The production request guard keeps returning 503 until the check succeeds.
  async function connect() {
    if (!(await checkDatabaseConnection()) && env.isProd) {
      setTimeout(connect, 10000).unref();
    }
  }
  await connect();

  const server = app.listen(env.PORT, () => {
    console.log(`=================================================`);
    console.log(`🇩🇪 DeutschWelt Backend API Running on port ${env.PORT}`);
    console.log(`🌍 Environment: ${env.NODE_ENV}`);
    console.log(`🔗 API Base: http://localhost:${env.PORT}/api/v1`);
    console.log(`❤️  Health:   http://localhost:${env.PORT}/api/v1/health`);
    console.log(`=================================================`);
  });

  const shutdown = async (signal: string) => {
    console.log(`\n[Server] Received ${signal}. Gracefully shutting down...`);
    server.close(() => {
      console.log('[Server] HTTP server closed.');
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

bootstrap().catch((err) => {
  console.error('[Server Bootstrap Error]', err);
  process.exit(1);
});

export default app;
