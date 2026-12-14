const { validateJwtSecret } = require("../src/config/jwtSecret");

describe("JWT secret validation", () => {
  const originalSecret = process.env.JWT_SECRET;

  afterEach(() => {
    if (originalSecret === undefined) {
      delete process.env.JWT_SECRET;
    } else {
      process.env.JWT_SECRET = originalSecret;
    }
  });

  test("accepts a sufficiently long non-default secret", () => {
    expect(
      validateJwtSecret("K7$mR2!xV9#qL4@wP8^cT6&nB3*zF5!a")
    ).toBe("K7$mR2!xV9#qL4@wP8^cT6&nB3*zF5!a");
  });

  test("rejects a missing JWT secret", () => {
    const secretBeforeTest = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;

    try {
      expect(() => validateJwtSecret()).toThrow(
        "JWT_SECRET must be a non-default, high-entropy value of at least 32 bytes"
      );
    } finally {
      if (secretBeforeTest === undefined) {
        delete process.env.JWT_SECRET;
      } else {
        process.env.JWT_SECRET = secretBeforeTest;
      }
    }
  });

  test.each([
    ["short", "tiny-secret"],
    ["default placeholder", "replace-with-a-long-random-secret"],
    ["repeated characters", "a".repeat(40)],
    ["low diversity", "012345678901234567890123456789012345"],
    ["sequential characters", "abcdefghijklmnopqrstuvwxyz0123456789"]
  ])("rejects %s without echoing the configured secret", (_label, secret) => {
    expect(() => validateJwtSecret(secret)).toThrow(
      "JWT_SECRET must be a non-default, high-entropy value of at least 32 bytes"
    );
    try {
      validateJwtSecret(secret);
    } catch (error) {
      if (secret) {
        expect(error.message).not.toContain(secret);
      }
    }
  });
});
