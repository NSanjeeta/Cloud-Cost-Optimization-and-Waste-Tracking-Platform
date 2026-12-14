const request = require("supertest");
const app = require("../src/app");
const User = require("../src/models/User");
const {
  connectTestDatabase,
  clearTestDatabase
} = require("./testDatabase");

beforeAll(async () => {
  process.env.JWT_SECRET = "test-only-secret-that-is-long-enough";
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
