const dns = require("node:dns");
const configureDnsServers = require("../src/config/dns");

describe("DNS server configuration", () => {
  const originalValue = process.env.DNS_SERVERS;

  afterEach(() => {
    jest.restoreAllMocks();
    if (originalValue === undefined) {
      delete process.env.DNS_SERVERS;
    } else {
      process.env.DNS_SERVERS = originalValue;
    }
  });

  test("does not override system DNS when DNS_SERVERS is blank", () => {
    const setServers = jest.spyOn(dns, "setServers");
    process.env.DNS_SERVERS = "  ";

    configureDnsServers();

    expect(setServers).not.toHaveBeenCalled();
  });

  test("trims and applies comma-separated DNS server IPs", () => {
    const setServers = jest.spyOn(dns, "setServers").mockImplementation(() => {});
    process.env.DNS_SERVERS = " 8.8.8.8, 1.1.1.1 ";

    configureDnsServers();

    expect(setServers).toHaveBeenCalledWith(["8.8.8.8", "1.1.1.1"]);
  });

  test("rejects empty entries instead of silently ignoring configuration mistakes", () => {
    process.env.DNS_SERVERS = "8.8.8.8,";

    expect(() => configureDnsServers()).toThrow(
      "DNS_SERVERS must be comma-separated DNS server IP addresses"
    );
  });
});
