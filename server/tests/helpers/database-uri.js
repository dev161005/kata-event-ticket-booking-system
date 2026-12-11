export function createTestDatabaseUri(baseUri, databaseName) {
  const uri = new URL(baseUri);
  uri.pathname = `/${databaseName}`;
  return uri.toString();
}
