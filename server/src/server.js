require("dotenv").config();
const app = require("./app");
const connectDatabase = require("./config/database");
const configureDnsServers = require("./config/dns");
const { validateJwtSecret } = require("./config/jwtSecret");

const port = process.env.PORT || 5000;

try {
  configureDnsServers();
  validateJwtSecret();
} catch {
  console.error("Invalid server configuration. Check JWT_SECRET and DNS_SERVERS.");
  process.exit(1);
}

connectDatabase()
  .then(() => {
    app.listen(port, () => {
      console.log(`CloudSaver API listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("Could not start CloudSaver API:", error.message);
    process.exit(1);
  });
