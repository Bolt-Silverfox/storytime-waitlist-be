import { resolveTestDatabaseUrl } from './test-database';

describe('resolveTestDatabaseUrl', () => {
  it.each([
    'postgresql://user:pass@localhost:5432/waitlist_test?schema=public',
    'postgres://user:pass@127.0.0.1:5433/test',
    'postgresql://user:pass@[::1]:5432/storytime-waitlist-test',
    'postgresql://postgres:postgres@postgres:5432/waitlist_test',
  ])('accepts a local test database %s', (url) => {
    expect(resolveTestDatabaseUrl({ TEST_DATABASE_URL: url })).toBe(url);
  });

  it('refuses when TEST_DATABASE_URL is missing', () => {
    expect(() => resolveTestDatabaseUrl({})).toThrow(
      /TEST_DATABASE_URL is not set/,
    );
  });

  it('refuses an empty TEST_DATABASE_URL', () => {
    expect(() => resolveTestDatabaseUrl({ TEST_DATABASE_URL: '  ' })).toThrow(
      /TEST_DATABASE_URL is not set/,
    );
  });

  it('never falls back to DATABASE_URL', () => {
    expect(() =>
      resolveTestDatabaseUrl({
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/waitlist_test',
      }),
    ).toThrow(/TEST_DATABASE_URL is not set/);
  });

  it('refuses a URL that cannot be parsed', () => {
    expect(() =>
      resolveTestDatabaseUrl({ TEST_DATABASE_URL: 'not a url' }),
    ).toThrow(/not a valid postgres URL/);
  });

  it('refuses a non-postgres scheme', () => {
    expect(() =>
      resolveTestDatabaseUrl({
        TEST_DATABASE_URL: 'mysql://user:pass@localhost:3306/waitlist_test',
      }),
    ).toThrow(/not a valid postgres URL/);
  });

  it.each([
    'postgresql://user:pass@db.prod.example.com:5432/waitlist_test',
    'postgresql://user:pass@localhost.example.com:5432/waitlist_test',
    'postgresql://user:pass@10.0.0.5:5432/waitlist_test',
  ])('refuses a remote host %s', (url) => {
    expect(() => resolveTestDatabaseUrl({ TEST_DATABASE_URL: url })).toThrow(
      /host must be one of/,
    );
  });

  it.each([
    'postgresql://user:pass@localhost:5432/storytime_db?schema=public',
    'postgresql://user:pass@localhost:5432/contest',
    'postgresql://user:pass@localhost:5432/latest',
    'postgresql://user:pass@localhost:5432/storytime?schema=test',
    'postgresql://user:pass@localhost:5432/',
  ])('refuses a database whose name is not a test name %s', (url) => {
    expect(() => resolveTestDatabaseUrl({ TEST_DATABASE_URL: url })).toThrow(
      /database name must contain a "test" segment/,
    );
  });

  it('keeps the password out of the error message', () => {
    expect(() =>
      resolveTestDatabaseUrl({
        TEST_DATABASE_URL:
          'postgresql://user:s3cret-pw@db.prod.example.com:5432/storytime',
      }),
    ).toThrow(
      expect.objectContaining({
        message: expect.not.stringContaining('s3cret-pw') as unknown,
      }) as Error,
    );
  });
});
