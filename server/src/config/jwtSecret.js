const MIN_JWT_SECRET_BYTES = 32;
const DEFAULT_SECRET_MARKERS = [
  "changeme",
  "change-me",
  "cloudsaver",
  "default",
  "development",
  "example",
  "local",
  "password",
  "replace",
  "secret",
  "test-only",
  "your-"
];

function containsLongSequence(secret) {
  const codePoints = Array.from(secret, (character) =>
    character.codePointAt(0)
  );
  let direction = 0;
  let runLength = 1;

  for (let index = 1; index < codePoints.length; index += 1) {
    const difference = codePoints[index] - codePoints[index - 1];
    if (Math.abs(difference) === 1 && (!direction || difference === direction)) {
      direction = difference;
      runLength += 1;
      if (runLength >= 12) {
        return true;
      }
    } else {
      direction = 0;
      runLength = 1;
    }
  }

  return false;
}

function validateJwtSecret(secret = process.env.JWT_SECRET) {
  const normalized = typeof secret === "string" ? secret.toLowerCase() : "";
  const uniqueCharacters = new Set(secret || "").size;
  const hasDefaultMarker = DEFAULT_SECRET_MARKERS.some((marker) =>
    normalized.includes(marker)
  );

  if (
    typeof secret !== "string" ||
    Buffer.byteLength(secret, "utf8") < MIN_JWT_SECRET_BYTES ||
    uniqueCharacters < 16 ||
    hasDefaultMarker ||
    containsLongSequence(secret)
  ) {
    throw new Error(
      "JWT_SECRET must be a non-default, high-entropy value of at least 32 bytes"
    );
  }

  return secret;
}

module.exports = { MIN_JWT_SECRET_BYTES, validateJwtSecret };
