const request = require("supertest");
const app = require("../src/app");
const User = require("../src/models/User");
const {
  connectTestDatabase,
  clearTestDatabase
} = require("./testDatabase");

beforeAll(async () => {
  process.env.JWT_SECRET = "K7$mR2!xV9#qL4@wP8^cT6&nB3*zF5!a";
  await connectTestDatabase();
});

beforeEach(clearTestDatabase);

afterAll(async () => {
  await require("mongoose").disconnect();
});

describe("authentication API", () => {
  test("registers an Engineer and returns a JWT without password data", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Test Engineer",
      email: "engineer@example.com",
      password: "correct-horse-battery"
    });

    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe("Engineer");
    expect(response.body.user.passwordHash).toBeUndefined();
    expect(response.body.token).toEqual(expect.any(String));

    const stored = await User.findOne({ email: "engineer@example.com" }).select(
      "+passwordHash"
    );
    expect(stored.passwordHash).not.toBe("correct-horse-battery");
  });

  test("rejects attempts to choose the Admin role", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "Attacker",
      email: "attacker@example.com",
      password: "correct-horse-battery",
      role: "Admin"
    });

    expect(response.status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  test("rejects invalid registration data", async () => {
    const response = await request(app).post("/api/auth/register").send({
      name: "A",
      email: "not-an-email",
      password: "short"
    });

    expect(response.status).toBe(400);
    expect(response.body.errors.length).toBeGreaterThan(0);
    expect(await User.countDocuments()).toBe(0);
  });

  test("accepts passwords exactly 72 UTF-8 bytes including punctuation and multibyte text", async () => {
    const passwords = [
      "!".repeat(72),
      "\u{1F680}".repeat(18)
    ];

    for (const [index, password] of passwords.entries()) {
      expect(Buffer.byteLength(password, "utf8")).toBe(72);
      const response = await request(app).post("/api/auth/register").send({
        name: "Boundary Test",
        email: `boundary${index}@example.com`,
        password
      });

      expect(response.status).toBe(201);
      const login = await request(app).post("/api/auth/login").send({
        email: `boundary${index}@example.com`,
        password
      });
      expect(login.status).toBe(200);
    }
  });

  test.each([
    ["ASCII", "a".repeat(73)],
    ["special characters", "!".repeat(73)],
    ["multibyte characters", "\u{1F680}".repeat(19)]
  ])("rejects registration passwords over 72 bytes (%s)", async (_type, password) => {
    expect(Buffer.byteLength(password, "utf8")).toBeGreaterThan(72);
    const response = await request(app).post("/api/auth/register").send({
      name: "Boundary Test",
      email: "over-limit@example.com",
      password
    });

    expect(response.status).toBe(400);
    expect(await User.countDocuments()).toBe(0);
  });

  test("rejects an oversized password at login validation", async () => {
    const response = await request(app).post("/api/auth/login").send({
      email: "engineer@example.com",
      password: "\u{1F680}".repeat(19)
    });

    expect(response.status).toBe(400);
  });

  test("logs in with valid credentials and rejects invalid credentials", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Test Engineer",
      email: "engineer@example.com",
      password: "correct-horse-battery"
    });

    const success = await request(app).post("/api/auth/login").send({
      email: "engineer@example.com",
      password: "correct-horse-battery"
    });
    expect(success.status).toBe(200);
    expect(success.body.token).toEqual(expect.any(String));

    const failure = await request(app).post("/api/auth/login").send({
      email: "engineer@example.com",
      password: "incorrect-password"
    });
    expect(failure.status).toBe(401);
  });
});
