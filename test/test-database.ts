const ALLOWED_HOSTS = ['localhost', '127.0.0.1', '[::1]', 'postgres'];
const POSTGRES_PROTOCOLS = ['postgres:', 'postgresql:'];
const TEST_NAME_SEGMENT = /(^|[_-])test([_-]|$)/i;
const PLAIN_DATABASE_NAME = /^[A-Za-z0-9_-]*$/;
const ALLOWED_QUERY_PARAMETERS = ['schema', 'connection_limit'];

export function resolveTestDatabaseUrl(
  env: Record<string, string | undefined>,
): string {
  const raw = env.TEST_DATABASE_URL?.trim();
  if (!raw) {
    throw new Error(
      'Refusing to run e2e tests: TEST_DATABASE_URL is not set. The e2e suite resets its database, so it never uses DATABASE_URL.',
    );
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error(
      'Refusing to run e2e tests: TEST_DATABASE_URL is not a valid postgres URL.',
    );
  }
  if (!POSTGRES_PROTOCOLS.includes(url.protocol)) {
    throw new Error(
      'Refusing to run e2e tests: TEST_DATABASE_URL is not a valid postgres URL.',
    );
  }

  if (!ALLOWED_HOSTS.includes(url.hostname)) {
    throw new Error(
      `Refusing to run e2e tests: TEST_DATABASE_URL host must be one of ${ALLOWED_HOSTS.join(', ')}; got "${url.hostname}".`,
    );
  }

  const rejectedParameter = [...url.searchParams.keys()].find(
    (key) => !ALLOWED_QUERY_PARAMETERS.includes(key),
  );
  if (rejectedParameter !== undefined) {
    throw new Error(
      `Refusing to run e2e tests: TEST_DATABASE_URL query parameter "${rejectedParameter}" is not allowed; only ${ALLOWED_QUERY_PARAMETERS.join(', ')} are.`,
    );
  }

  if (url.hash) {
    throw new Error(
      'Refusing to run e2e tests: TEST_DATABASE_URL must not have a fragment.',
    );
  }

  const databaseName = url.pathname.slice(1);
  if (!PLAIN_DATABASE_NAME.test(databaseName)) {
    throw new Error(
      `Refusing to run e2e tests: TEST_DATABASE_URL path must be a single unencoded database name of letters, digits, _ or -; got "${databaseName}".`,
    );
  }
  if (!TEST_NAME_SEGMENT.test(databaseName)) {
    throw new Error(
      `Refusing to run e2e tests: TEST_DATABASE_URL database name must contain a "test" segment (e.g. waitlist_test); got "${databaseName}".`,
    );
  }

  return raw;
}
