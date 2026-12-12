import 'reflect-metadata';
import { validateEnvironment } from '../src/config/environment';

describe('Environment validation', () => {
  const valid = {
    DB_HOST: '127.0.0.1', DB_PORT: '5432', DB_USERNAME: 'cinema',
    DB_PASSWORD: 'test-password', DB_DATABASE: 'cinema_test',
  };

  it('transforms numeric values and supplies application defaults', () => {
    expect(validateEnvironment(valid)).toMatchObject({ DB_PORT: 5432, PORT: 3000, NODE_ENV: 'development' });
  });

  it.each(Object.keys(valid))('rejects missing %s', (field) => {
    const input = { ...valid };
    delete input[field];
    expect(() => validateEnvironment(input)).toThrow(field);
  });

  it.each(['0', '65536', 'bad', '12.5', ''])('rejects invalid port %s without exposing passwords', (port) => {
    expect(() => validateEnvironment({ ...valid, DB_PORT: port })).toThrow('DB_PORT');
    try { validateEnvironment({ ...valid, DB_PORT: port }); } catch (error) {
      expect((error as Error).message).not.toContain(valid.DB_PASSWORD);
    }
  });
});
