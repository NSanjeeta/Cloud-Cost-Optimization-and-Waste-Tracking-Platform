const bcrypt = require("bcryptjs");
const express = require("express");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { validateJwtSecret } = require("../src/config/jwtSecret");
const { requireAuth, requireRole } = require("../src/middleware/authMiddleware");
const User = require("../src/models/User");
const { clearTestDatabase, connectTestDatabase } = require("./testDatabase");

const app = express();
app.get(
  "/engineer",
  requireAuth,
  requireRole("Engineer"),
  (_req, res) => res.json({ access: "engineer" })
);
app.get(
  "/admin",
  requireAuth,
  requireRole("Admin"),
  (_req, res) => res.json({ access: "admin" })
);

let engineerToken;
let adminToken;

beforeAll(async () => {
  process.env.JWT_SECRET = "K7$mR2!xV9#qL4@wP8^cT6&nB3*zF5!a";
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
  const passwordHash = await bcrypt.hash("valid test password!", 4);
  const engineer = await User.create({
    name: "Test Engineer",
    email: "engineer@example.com",
    passwordHash,
    role: "Engineer"
  });
  const admin = await User.create({
    name: "Test Admin",
    email: "admin@example.com",
    passwordHash,
    role: "Admin"
  });
  const secret = validateJwtSecret();
  engineerToken = jwt.sign({ sub: engineer.id }, secret, { expiresIn: "1h" });
  adminToken = jwt.sign({ sub: admin.id }, secret, { expiresIn: "1h" });
});

afterAll(async () => {
  await require("mongoose").disconnect();
});

describe("authentication and role middleware", () => {
  test("rejects missing and malformed authentication tokens", async () => {
    const missing = await request(app).get("/engineer");
    expect(missing.status).toBe(401);

    const invalid = await request(app)
      .get("/engineer")
      .set("Authorization", "Bearer not-a-valid-token");
    expect(invalid.status).toBe(401);
  });

  test("allows Engineer access only to Engineer-protected route", async () => {
    const allowed = await request(app)
      .get("/engineer")
      .set("Authorization", `Bearer ${engineerToken}`);
    expect(allowed.status).toBe(200);

    const forbidden = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${engineerToken}`);
    expect(forbidden.status).toBe(403);
  });

  test("allows Admin access only to Admin-protected route", async () => {
    const allowed = await request(app)
      .get("/admin")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(allowed.status).toBe(200);

    const forbidden = await request(app)
      .get("/engineer")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(forbidden.status).toBe(403);
  });
});
