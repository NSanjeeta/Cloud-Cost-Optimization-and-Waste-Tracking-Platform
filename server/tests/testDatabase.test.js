const mongoose = require("mongoose");
const {
  clearTestDatabase,
  getTestDatabaseUri
} = require("./testDatabase");

const DEVELOPMENT_URI =
  "mongodb+srv://dev-user:dev-password@dev-cluster.example.net/cloudsaver";
const TEST_URI =
  "mongodb+srv://test-user:test-password@test-cluster.example.net/cloudsaver_test";

describe("test database isolation", () => {
  const originalTestUri = process.env.MONGODB_URI_TEST;
  const originalDevelopmentUri = process.env.MONGODB_URI;

  afterEach(() => {
    if (originalTestUri === undefined) {
      delete process.env.MONGODB_URI_TEST;
    } else {
      process.env.MONGODB_URI_TEST = originalTestUri;
    }
    if (originalDevelopmentUri === undefined) {
      delete process.env.MONGODB_URI;
    } else {
      process.env.MONGODB_URI = originalDevelopmentUri;
    }
  });

  test("requires an explicit test database URI", () => {
    delete process.env.MONGODB_URI_TEST;
    process.env.MONGODB_URI = DEVELOPMENT_URI;

    expect(() => getTestDatabaseUri()).toThrow(
      "MONGODB_URI_TEST is required"
    );
  });

  test("requires the development URI for a safety comparison", () => {
    process.env.MONGODB_URI_TEST = TEST_URI;
    delete process.env.MONGODB_URI;

    expect(() => getTestDatabaseUri()).toThrow(
      "MONGODB_URI is required to verify test database isolation"
    );
  });

  test("rejects database names that are not explicitly test-only", () => {
    process.env.MONGODB_URI = DEVELOPMENT_URI;
    process.env.MONGODB_URI_TEST =
      "mongodb+srv://test-user:test-password@test-cluster.example.net/cloudsaver_dev";

    expect(() => getTestDatabaseUri()).toThrow(
      "must target the dedicated cloudsaver_test database"
    );
  });

  test("rejects a database name matching development even on a different host", () => {
    process.env.MONGODB_URI = DEVELOPMENT_URI;
    process.env.MONGODB_URI_TEST =
      "mongodb+srv://test-user:test-password@test-cluster.example.net/cloudsaver";

    expect(() => getTestDatabaseUri()).toThrow(
      "must not point to the development database"
    );
  });

  test("accepts the dedicated test database when distinct from development", () => {
    process.env.MONGODB_URI = DEVELOPMENT_URI;
    process.env.MONGODB_URI_TEST = TEST_URI;

    expect(getTestDatabaseUri()).toBe(TEST_URI);
  });

  test("rejects a test URI with an invalid multi-slash database path", () => {
    process.env.MONGODB_URI = DEVELOPMENT_URI;
    process.env.MONGODB_URI_TEST =
      "mongodb+srv://user:pass@cluster.example.net//cloudsaver_test";

    expect(() => getTestDatabaseUri()).toThrow(
      "MONGODB_URI_TEST must include one explicit database name"
    );
  });

  test("refuses cleanup when the test connection is not verified", async () => {
    await expect(clearTestDatabase()).rejects.toThrow(
      "Refusing to clear data without a connected test database"
    );
    expect(mongoose.connection.readyState).not.toBe(1);
  });
});
