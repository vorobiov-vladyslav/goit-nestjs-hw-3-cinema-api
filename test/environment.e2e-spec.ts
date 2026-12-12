import 'reflect-metadata';
import { validateEnvironment } from '../src/config/environment';

describe('Environment validation', () => {
  const valid = {
    MONGODB_URI: 'mongodb://127.0.0.1:27017/cinema_test',
  };

  it('supplies application defaults', () => {
    expect(validateEnvironment(valid)).toMatchObject({
      MONGODB_URI: valid.MONGODB_URI,
      PORT: 3000,
      NODE_ENV: 'development',
    });
  });

  it('rejects a missing MONGODB_URI and does not echo a secret', () => {
    expect(() => validateEnvironment({})).toThrow('MONGODB_URI');

    const secretUri = 'mongodb://user:super-secret@127.0.0.1:27017/cinema_test';
    try {
      validateEnvironment({ MONGODB_URI: secretUri, PORT: 'bad' });
    } catch (error) {
      expect((error as Error).message).toContain('PORT');
      expect((error as Error).message).not.toContain('super-secret');
    }
  });

  it.each(['0', '65536', 'bad', '12.5', ''])('rejects invalid port %s', (port) => {
    expect(() => validateEnvironment({ ...valid, PORT: port })).toThrow('PORT');
  });

  it.each(['', 'http://127.0.0.1:27017/cinema_test', 'redis://127.0.0.1/cinema_test'])(
    'rejects invalid MongoDB URI %s',
    (uri) => {
      expect(() => validateEnvironment({ ...valid, MONGODB_URI: uri })).toThrow('MONGODB_URI');
    },
  );
});
