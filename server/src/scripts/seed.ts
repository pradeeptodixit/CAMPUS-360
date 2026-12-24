import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { seedDemoData } from '../services/seedService.js';

const run = async () => {
  try {
    await connectDatabase();
    await seedDemoData(true);
    await disconnectDatabase();
    process.exit(0);
  } catch (err) {
    console.error('[SEED ERROR]', err);
    process.exit(1);
  }
};

run();
