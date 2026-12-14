const mongoose = require("mongoose");
const configureDnsServers = require("../src/config/dns");

let connectedTestUri;
let connectedTestClient;
let connectedTestDb;

function databaseName(uri, variableName) {
  let parsed;
  try {
    parsed = new URL(uri);
  } catch {
    throw new Error(`${variableName} must be a valid MongoDB URI`);
  }
  const pathname = parsed.pathname;
  if (!pathname.startsWith("/") || pathname.startsWith("//")) {
    throw new Error(`${variableName} must include one explicit database name`);
  }

  let name;
  try {
    name = decodeURIComponent(pathname.slice(1));
  } catch {
    throw new Error(`${variableName} must have a valid encoded database name`);
  }
  if (!name || name.includes("/")) {
    throw new Error(`${variableName} must include one explicit database name`);
  }
  return { name, host: parsed.host.toLowerCase() };
}

function getTestDatabaseUri() {
  const testUri = process.env.MONGODB_URI_TEST;
  if (!testUri?.trim()) {
    throw new Error(
      "MONGODB_URI_TEST is required; API tests will not use the development database"
    );
  }

  const developmentUri = process.env.MONGODB_URI;
  if (!developmentUri?.trim()) {
    throw new Error(
      "MONGODB_URI is required to verify test database isolation"
    );
  }

  const test = databaseName(testUri, "MONGODB_URI_TEST");
  const development = databaseName(developmentUri, "MONGODB_URI");
  if (test.name.toLowerCase() === development.name.toLowerCase()) {
    throw new Error("MONGODB_URI_TEST must not point to the development database");
  }
  if (test.name.toLowerCase() !== "cloudsaver_test") {
    throw new Error(
      "MONGODB_URI_TEST must target the dedicated cloudsaver_test database"
    );
  }

  return testUri;
}

async function connectTestDatabase() {
  const uri = getTestDatabaseUri();
  configureDnsServers();
  try {
    await mongoose.connect(uri);
    connectedTestUri = uri;
    connectedTestClient = mongoose.connection.client;
    connectedTestDb = mongoose.connection.db;
  } catch {
    throw new Error(
      "Could not connect to the configured test database; connection details are suppressed"
    );
  }
}

async function clearTestDatabase() {
  if (mongoose.connection.readyState !== 1) {
    throw new Error("Refusing to clear data without a connected test database");
  }
  const testUri = getTestDatabaseUri();
  if (
    !connectedTestUri ||
    testUri !== connectedTestUri ||
    mongoose.connection.client !== connectedTestClient ||
    mongoose.connection.db !== connectedTestDb ||
    connectedTestDb?.databaseName !== "cloudsaver_test"
  ) {
    throw new Error("Connected database does not match MONGODB_URI_TEST");
  }

  try {
    await Promise.all(
      Object.values(mongoose.connection.collections).map((collection) =>
        collection.deleteMany({})
      )
    );
  } catch {
    throw new Error(
      "Could not reset the isolated test database; database details are suppressed"
    );
  }
}

module.exports = { connectTestDatabase, clearTestDatabase, getTestDatabaseUri };
