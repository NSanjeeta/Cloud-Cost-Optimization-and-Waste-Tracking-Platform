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

describe("waste rule API", () => {
  test("restricts rule management to Admin", async () => {
    const denied = await request(app)
      .post("/api/rules")
      .set("Authorization", `Bearer ${engineerToken}`)
      .send({
        name: "Low usage",
        condition: "usageBelow",
        threshold: 10,
        recommendation: "downsize",
        estimatedSavingsPercent: 50
      });
    expect(denied.status).toBe(403);

    const allowed = await request(app)
      .post("/api/rules")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Low usage",
        condition: "usageBelow",
        threshold: 10,
        recommendation: "downsize",
        estimatedSavingsPercent: 50
      });
    expect(allowed.status).toBe(201);
  });

  test("rejects invalid rule configuration", async () => {
    const response = await request(app)
      .post("/api/rules")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({
        name: "Bad rule",
        condition: "anything",
        threshold: -1,
        recommendation: "reboot",
        estimatedSavingsPercent: 150
      });
    expect(response.status).toBe(400);
  });

  test("evaluates usage and age rules with estimated savings", async () => {
    const resource = await Resource.create({
      name: "Idle node",
      provider: "AWS",
      type: "EC2",
      owner: "Alex",
      team: "Platform",
      monthlyCost: 200,
      usagePercent: 5,
      lastUsedDate: new Date("2020-01-01"),
      createdBy: (await User.findOne({ role: "Engineer" })).id,
      updatedBy: (await User.findOne({ role: "Engineer" })).id
    });

    const lowUsageRule = await WasteRule.create({
      name: "Usage below 10 percent",
      condition: "usageBelow",
      threshold: 10,
      recommendation: "downsize",
      estimatedSavingsPercent: 40
    });
    await WasteRule.create({
      name: "Unused for 14 days",
      condition: "unusedForDays",
      threshold: 14,
      recommendation: "stop",
      estimatedSavingsPercent: 100
    });

    const evaluated = await request(app)
      .post("/api/rules/evaluate")
      .set("Authorization", `Bearer ${adminToken}`);
    expect(evaluated.status).toBe(200);
    expect(evaluated.body.evaluated).toBe(2);
    expect(await Recommendation.countDocuments({ resource: resource.id })).toBe(2);

    const usageRecommendation = await Recommendation.findOne({
      resource: resource.id,
      rule: lowUsageRule.id
    });
    expect(usageRecommendation.action).toBe("downsize");
    expect(usageRecommendation.estimatedMonthlySaving).toBe(80);
    expect(usageRecommendation.status).toBe("Flagged");
    expect(usageRecommendation.history[0].status).toBe("Flagged");
  });

  test("repeat evaluation does not duplicate recommendations", async () => {
    await Resource.create({
      name: "Idle node",
      provider: "GCP",
      type: "Compute",
      owner: "Sam",
      team: "Data",
      monthlyCost: 100,
      usagePercent: 2,
      lastUsedDate: new Date("2020-01-01"),
      createdBy: (await User.findOne({ role: "Engineer" })).id,
      updatedBy: (await User.findOne({ role: "Engineer" })).id
    });
    await WasteRule.create({
      name: "Low use",
      condition: "usageBelow",
      threshold: 10,
      recommendation: "delete",
      estimatedSavingsPercent: 100
    });

    await request(app)
      .post("/api/rules/evaluate")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    await request(app)
      .post("/api/rules/evaluate")
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);

    expect(await Recommendation.countDocuments()).toBe(1);
  });
});
