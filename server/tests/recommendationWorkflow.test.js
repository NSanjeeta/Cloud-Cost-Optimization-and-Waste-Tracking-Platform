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

let engineer;
let admin;
let engineerToken;
let adminToken;
let recommendation;

beforeAll(async () => {
  process.env.JWT_SECRET = "K7$mR2!xV9#qL4@wP8^cT6&nB3*zF5!a";
  await connectTestDatabase();
});

beforeEach(async () => {
  await clearTestDatabase();
  const passwordHash = await bcrypt.hash("valid test password!", 4);
  engineer = await User.create({
    name: "Test Engineer",
    email: "engineer@example.com",
    passwordHash,
    role: "Engineer"
  });
  admin = await User.create({
    name: "Test Admin",
    email: "admin@example.com",
    passwordHash,
    role: "Admin"
  });
  const secret = validateJwtSecret();
  engineerToken = jwt.sign({ sub: engineer.id }, secret, { expiresIn: "1h" });
  adminToken = jwt.sign({ sub: admin.id }, secret, { expiresIn: "1h" });

  const resource = await Resource.create({
    name: "Idle resource",
    provider: "AWS",
    type: "EC2",
    owner: "Alex",
    team: "Platform",
    monthlyCost: 150,
    usagePercent: 3,
    lastUsedDate: new Date("2020-01-01"),
    createdBy: engineer.id,
    updatedBy: engineer.id
  });
  const rule = await WasteRule.create({
    name: "Low utilization",
    condition: "usageBelow",
    threshold: 10,
    recommendation: "stop",
    estimatedSavingsPercent: 100
  });
  recommendation = await Recommendation.create({
    resource: resource.id,
    rule: rule.id,
    action: "stop",
    estimatedMonthlySaving: 150,
    status: "Flagged",
    history: [{ status: "Flagged", actor: admin.id, note: "Rule matched" }]
  });
});

afterAll(async () => {
  await require("mongoose").disconnect();
});

describe("recommendation approval workflow", () => {
  test("requires authentication and the correct roles", async () => {
    await request(app)
      .post(`/api/recommendations/${recommendation.id}/request`)
      .expect(401);

    await request(app)
      .post(`/api/recommendations/${recommendation.id}/approve`)
      .set("Authorization", `Bearer ${engineerToken}`)
      .expect(403);

    await request(app)
      .post(`/api/recommendations/${recommendation.id}/request`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(403);
  });

  test("tracks a request and admin approval through history", async () => {
    const requested = await request(app)
      .post(`/api/recommendations/${recommendation.id}/request`)
      .set("Authorization", `Bearer ${engineerToken}`)
      .expect(200);
    expect(requested.body.recommendation.status).toBe("Requested");
    expect(requested.body.recommendation.history).toHaveLength(2);
    expect(requested.body.recommendation.history[1].status).toBe("Requested");

    const approved = await request(app)
      .post(`/api/recommendations/${recommendation.id}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ note: "Approved and action completed" })
      .expect(200);
    expect(approved.body.recommendation.status).toBe("Resolved");
    expect(approved.body.recommendation.history).toHaveLength(3);
    expect(approved.body.recommendation.history[2].status).toBe("Resolved");
    expect(approved.body.recommendation.history[2].note).toBe(
      "Approved and action completed"
    );
  });

  test("tracks admin dismissal", async () => {
    await request(app)
      .post(`/api/recommendations/${recommendation.id}/request`)
      .set("Authorization", `Bearer ${engineerToken}`)
      .expect(200);

    const dismissed = await request(app)
      .post(`/api/recommendations/${recommendation.id}/dismiss`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ note: "Resource is still needed" })
      .expect(200);
    expect(dismissed.body.recommendation.status).toBe("Dismissed");
    expect(dismissed.body.recommendation.history.at(-1).status).toBe("Dismissed");
  });

  test("rejects repeated or out-of-order transitions", async () => {
    await request(app)
      .post(`/api/recommendations/${recommendation.id}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(409);

    await request(app)
      .post(`/api/recommendations/${recommendation.id}/request`)
      .set("Authorization", `Bearer ${engineerToken}`)
      .expect(200);
    await request(app)
      .post(`/api/recommendations/${recommendation.id}/request`)
      .set("Authorization", `Bearer ${engineerToken}`)
      .expect(409);
    await request(app)
      .post(`/api/recommendations/${recommendation.id}/approve`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(200);
    await request(app)
      .post(`/api/recommendations/${recommendation.id}/dismiss`)
      .set("Authorization", `Bearer ${adminToken}`)
      .expect(409);
  });

  test("an Engineer cannot request action on another user's resource", async () => {
    const otherOwner = await User.create({
      name: "Other Engineer",
      email: "other@example.com",
      passwordHash: await bcrypt.hash("another test password!", 4),
      role: "Engineer"
    });
    const resource = await Resource.create({
      name: "Other resource",
      provider: "Azure",
      type: "VM",
      owner: "Sam",
      team: "Data",
      monthlyCost: 80,
      usagePercent: 2,
      lastUsedDate: new Date("2020-01-01"),
      createdBy: otherOwner.id,
      updatedBy: otherOwner.id
    });
    const rule = await WasteRule.findOne();
    const otherRecommendation = await Recommendation.create({
      resource: resource.id,
      rule: rule.id,
      action: "stop",
      estimatedMonthlySaving: 80,
      status: "Flagged",
      history: [{ status: "Flagged", actor: admin.id }]
    });

    await request(app)
      .post(`/api/recommendations/${otherRecommendation.id}/request`)
      .set("Authorization", `Bearer ${engineerToken}`)
      .expect(403);
  });

  test("rejects malformed recommendation ids", async () => {
    await request(app)
      .post("/api/recommendations/not-an-id/request")
      .set("Authorization", `Bearer ${engineerToken}`)
      .expect(400);
  });
});
