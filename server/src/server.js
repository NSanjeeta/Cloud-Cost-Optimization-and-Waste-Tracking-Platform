require("dotenv").config();
const app = require("./app");
const connectDatabase = require("./config/database");
const configureDnsServers = require("./config/dns");

const port = process.env.PORT || 5000;

configureDnsServers();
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
