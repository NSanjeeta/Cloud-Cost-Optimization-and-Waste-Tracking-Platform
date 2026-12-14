const path = require("path");
const { parsed } = require("dotenv").config({
  path: path.resolve(__dirname, "../.env")
});

if (!process.env.MONGODB_URI_TEST?.trim() && parsed?.MONGODB_URI_TEST?.trim()) {
  process.env.MONGODB_URI_TEST = parsed.MONGODB_URI_TEST;
}
