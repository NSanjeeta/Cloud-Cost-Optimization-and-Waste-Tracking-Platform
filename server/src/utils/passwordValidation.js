const MAX_BCRYPT_PASSWORD_BYTES = 72;

function isWithinBcryptLimit(password) {
  return (
    typeof password === "string" &&
    Buffer.byteLength(password, "utf8") <= MAX_BCRYPT_PASSWORD_BYTES
  );
}

function validateAdminPassword(password) {
  if (
    typeof password !== "string" ||
    password.length < 10 ||
    !isWithinBcryptLimit(password)
  ) {
    throw new Error(
      "ADMIN_PASSWORD must be at least 10 characters and at most 72 UTF-8 bytes"
    );
  }
}

module.exports = {
  MAX_BCRYPT_PASSWORD_BYTES,
  isWithinBcryptLimit,
  validateAdminPassword
};
