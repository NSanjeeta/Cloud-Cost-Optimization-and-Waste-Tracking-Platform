const dns = require("node:dns");

function configureDnsServers(value = process.env.DNS_SERVERS) {
  if (!value || !value.trim()) {
    return;
  }

  const servers = value.split(",").map((server) => server.trim());
  if (servers.some((server) => !server)) {
    throw new Error("DNS_SERVERS must be comma-separated DNS server IP addresses");
  }

  dns.setServers(servers);
}

module.exports = configureDnsServers;
