import http from 'node:http';
import { createApp } from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { env } from './config/env.js';
import { initSocketServer } from './services/socketService.js';
import { bootstrapInstitution } from './services/bootstrapService.js';
import { seedDemoData } from './services/seedService.js';

const start = async () => {
  try {
    await connectDatabase();

    if (env.AUTO_SEED_DEMO) {
      if (env.NODE_ENV === 'production') {
        console.warn('[SEED] AUTO_SEED_DEMO=true in production — seeding clearly labeled evaluation data only.');
      }
      await seedDemoData(false);
    } else {
      await bootstrapInstitution();
    }

    const app = createApp();
    const server = http.createServer(app);
    initSocketServer(server);

    server.listen(env.PORT, () => {
      console.log(`
=============================================================
  CAMPUS360 — The Intelligent Digital University Ecosystem
  Conceptualized, Designed & Engineered by Pradeepto Dixit
-------------------------------------------------------------
  API Server : http://localhost:${env.PORT}/api/v1
  API Docs   : http://localhost:${env.PORT}/api/docs
  Health     : http://localhost:${env.PORT}/api/v1/health
  Mode       : ${env.NODE_ENV}
=============================================================`);
    });

    const shutdown = async () => {
      console.log('[SERVER] Shutting down gracefully...');
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };
    process.on('SIGTERM', shutdown);
    process.on('SIGINT', shutdown);
  } catch (err) {
    console.error('[FATAL] Failed to start CAMPUS360 server:', err);
    process.exit(1);
  }
};

start();
