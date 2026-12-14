const {
  isWithinBcryptLimit,
  validateAdminPassword
} = require("../src/utils/passwordValidation");

describe("bcrypt password byte validation", () => {
  test.each([
    ["72 ASCII bytes", "a".repeat(72), true],
    ["73 ASCII bytes", "a".repeat(73), false],
    ["72 punctuation bytes", "!".repeat(72), true],
    ["76 multibyte bytes", "\u{1F680}".repeat(19), false],
    ["72 multibyte bytes", "\u{1F680}".repeat(18), true]
  ])("checks %s exactly", (_description, password, expected) => {
    expect(isWithinBcryptLimit(password)).toBe(expected);
  });

  test("requires admin passwords to meet the minimum and byte maximum", () => {
    expect(() => validateAdminPassword("short")).toThrow(
      "ADMIN_PASSWORD must be at least 10 characters"
    );
    expect(() => validateAdminPassword("a".repeat(73))).toThrow(
      "ADMIN_PASSWORD must be at least 10 characters"
    );
    expect(() => validateAdminPassword("Correct! horse #7")).not.toThrow();
    expect(() => validateAdminPassword("\u{1F680}".repeat(18))).not.toThrow();
  });
});
