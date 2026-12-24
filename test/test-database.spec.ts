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

  it.each([
    'postgresql://user:pw@localhost:5432/waitlist_test?schema=public',
    'postgresql://user:pw@localhost:5432/waitlist_test?connection_limit=1',
    'postgresql://user:pw@localhost:5432/waitlist_test?schema=public&connection_limit=1',
  ])('accepts allowlisted query parameters %s', (url) => {
    expect(resolveTestDatabaseUrl({ TEST_DATABASE_URL: url })).toBe(url);
  });

  it.each([
    'postgresql://user:pw@localhost:5432/waitlist_test?host=db.prod.example.com',
    'postgresql://user:pw@localhost:5432/waitlist_test?schema=public&host=db.prod.example.com',
    'postgresql://user:pw@localhost:5432/waitlist_test?%68ost=db.prod.example.com',
    'postgresql://user:pw@localhost:5432/waitlist_test?HOST=db.prod.example.com',
    'postgresql://user:pw@localhost:5432/waitlist_test?host=%2Ftmp',
    'postgresql://user:pw@localhost:5432/waitlist_test?hostaddr=10.0.0.5',
    'postgresql://user:pw@localhost:5432/waitlist_test?port=6543',
    'postgresql://user:pw@localhost:5432/waitlist_test?service=prod',
    'postgresql://user:pw@localhost:5432/waitlist_test?options=-c%20search_path%3Dpublic',
    'postgresql://user:pw@localhost:5432/waitlist_test?dbname=storytime',
    'postgresql://user:pw@localhost:5432/waitlist_test?user=admin',
  ])('refuses a connection-changing query parameter %s', (url) => {
    expect(() => resolveTestDatabaseUrl({ TEST_DATABASE_URL: url })).toThrow(
      /query parameter/,
    );
  });

  it('refuses a fragment', () => {
    expect(() =>
      resolveTestDatabaseUrl({
        TEST_DATABASE_URL:
          'postgresql://user:pw@localhost:5432/waitlist_test#host=db.prod.example.com',
      }),
    ).toThrow(/fragment/);
  });

  it.each([
    'postgresql://user:pw@localhost:5432/storytime/ignored_test',
    'postgresql://user:pw@localhost:5432/waitlist_test/',
    'postgresql://user:pw@localhost:5432/storytime%2Fwaitlist_test',
    'postgresql://user:pw@localhost:5432/waitlist%5Ftest',
    'postgresql://user:pw@localhost:5432/%77aitlist_test',
  ])('refuses anything but one plain path segment %s', (url) => {
    expect(() => resolveTestDatabaseUrl({ TEST_DATABASE_URL: url })).toThrow(
      /single unencoded database name/,
    );
  });

  it.each([
    'postgresql://user:pw@localhost,db.prod.example.com:5432/waitlist_test',
    'postgresql://user:pw@localhost:5432,db.prod.example.com:5432/waitlist_test',
    'postgresql://localhost:5432@db.prod.example.com/waitlist_test',
  ])('refuses multi-host and userinfo tricks %s', (url) => {
    expect(() => resolveTestDatabaseUrl({ TEST_DATABASE_URL: url })).toThrow(
      /Refusing to run e2e tests/,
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
