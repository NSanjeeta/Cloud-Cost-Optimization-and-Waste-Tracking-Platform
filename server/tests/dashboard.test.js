const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const app = require("../src/app");
const Recommendation = require("../src/models/Recommendation");
const Resource = require("../src/models/Resource");
const User = require("../src/models/User");
const WasteRule = require("../src/models/WasteRule");
const { validateJwtSecret } = require("../src/config/jwtSecret");
const { connectTestDatabase, clearTestDatabase } = require("./testDatabase");

let token;

beforeAll(async () => {
  process.env.JWT_SECRET = "K7$mR2!xV9#qL4@wP8^cT6&nB3*zF5!a";
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
  const user = await User.create({
    name: "Dashboard Engineer",
    email: "dashboard@example.com",
    passwordHash: await bcrypt.hash("valid test password!", 4),
    role: "Engineer"
  });
  token = jwt.sign({ sub: user.id }, validateJwtSecret(), { expiresIn: "1h" });

  const firstResource = await Resource.create({
    name: "API server",
    provider: "AWS",
    type: "EC2",
    owner: "Alex",
    team: "Platform",
    monthlyCost: 100,
    usagePercent: 5,
    lastUsedDate: new Date("2025-01-01"),
    createdBy: user.id,
    updatedBy: user.id
  });
  const secondResource = await Resource.create({
    name: "Data database",
    provider: "Azure",
    type: "SQL",
    owner: "Sam",
    team: "Data",
    monthlyCost: 250,
    usagePercent: 80,
    lastUsedDate: new Date("2025-01-01"),
    createdBy: user.id,
    updatedBy: user.id
  });
  const rule = await WasteRule.create({
    name: "Low usage",
    condition: "usageBelow",
    threshold: 10,
    recommendation: "downsize",
    estimatedSavingsPercent: 50
  });
  await Recommendation.create([
    {
      resource: firstResource.id,
      rule: rule.id,
      action: "downsize",
      estimatedMonthlySaving: 50,
      status: "Flagged",
      history: [{ status: "Flagged", actor: user.id }]
    },
    {
      resource: secondResource.id,
      rule: rule.id,
      action: "downsize",
      estimatedMonthlySaving: 80,
      status: "Resolved",
      history: [{ status: "Resolved", actor: user.id }]
    }
  ]);
});

afterAll(async () => {
  await require("mongoose").disconnect();
});

describe("dashboard API", () => {
  test("requires authentication", async () => {
    await request(app).get("/api/dashboard").expect(401);
  });

  test("aggregates spend and separates potential from achieved savings", async () => {
    const response = await request(app)
      .get("/api/dashboard")
      .set("Authorization", `Bearer ${token}`)
      .expect(200);
    expect(response.body.dashboard).toMatchObject({
      resourceCount: 2,
      totalMonthlySpend: 350,
      spendByProvider: [
        { provider: "Azure", monthlySpend: 250 },
        { provider: "AWS", monthlySpend: 100 }
      ],
      spendByTeam: [
        { team: "Data", monthlySpend: 250 },
        { team: "Platform", monthlySpend: 100 }
      ],
      potentialMonthlySavings: 50,
      achievedMonthlySavings: 80
    });
  });
});
