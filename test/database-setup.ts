import { createConnection } from 'mongoose';
import * as os from 'os';
import { validateEnvironment } from '../src/config/environment';

function parseMongoUri(uri: string): { host: string; database: string } {
  // URL does not understand the mongodb+srv scheme; normalize only the scheme.
  const normalized = uri.replace(/^mongodb\+srv:/i, 'mongodb:');
  const parsed = new URL(normalized);
  const database = parsed.pathname.replace(/^\//, '').split('?')[0];
  return { host: parsed.hostname, database };
}

export function assertTestDatabase() {
  const config = validateEnvironment(process.env);
  const { host, database } = parseMongoUri(config.MONGODB_URI);
  const loopback = ['127.0.0.1', 'localhost', '::1', '[::1]'].includes(host);
  if (config.NODE_ENV !== 'test' || !loopback || !database.endsWith('_test')) {
    throw new Error(
      'Tests require NODE_ENV=test, a loopback MONGODB_URI and a dedicated database ending in _test',
    );
  }
  return config;
}

export async function cleanTestDatabase(): Promise<void> {
  const config = assertTestDatabase();
  const connection = await createConnection(config.MONGODB_URI, {
    serverSelectionTimeoutMS: 5000,
    runtimeAdapters: { os },
  }).asPromise();
  try {
    await connection.dropDatabase();
  } finally {
    await connection.close();
  }
}
