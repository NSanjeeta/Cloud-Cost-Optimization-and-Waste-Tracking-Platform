const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const app = require("../src/app");
const User = require("../src/models/User");
const Resource = require("../src/models/Resource");
const { validateJwtSecret } = require("../src/config/jwtSecret");
const { connectTestDatabase, clearTestDatabase } = require("./testDatabase");

let engineerToken;
let adminToken;
let secondEngineerToken;
let engineer;
let secondEngineer;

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
  secondEngineer = await User.create({
    name: "Second Engineer",
    email: "second-engineer@example.com",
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
  secondEngineerToken = jwt.sign({ sub: secondEngineer.id }, secret, { expiresIn: "1h" });
  adminToken = jwt.sign({ sub: admin.id }, secret, { expiresIn: "1h" });
});

afterAll(async () => {
  await require("mongoose").disconnect();
});

const validResource = {
  name: "Dev API Server",
  provider: "AWS",
  type: "EC2",
  owner: "Alex",
  team: "Platform",
  monthlyCost: 180,
  usagePercent: 8,
  lastUsedDate: "2025-10-15"
};

describe("resource CRUD API", () => {
  test("rejects unauthenticated requests", async () => {
    const response = await request(app).get("/api/resources");
    expect(response.status).toBe(401);
  });

  test("rejects invalid tokens", async () => {
    const response = await request(app)
      .get("/api/resources")
      .set("Authorization", "Bearer invalid-token");
    expect(response.status).toBe(401);
  });

  test("allows Engineer to create, read, update and delete resources", async () => {
    const created = await request(app)
      .post("/api/resources")
      .set("Authorization", `Bearer ${engineerToken}`)
      .send(validResource);
    expect(created.status).toBe(201);

    const id = created.body.resource._id;
    const read = await request(app)
      .get(`/api/resources/${id}`)
      .set("Authorization", `Bearer ${engineerToken}`);
    expect(read.status).toBe(200);

    const updated = await request(app)
      .put(`/api/resources/${id}`)
      .set("Authorization", `Bearer ${engineerToken}`)
      .send({ ...validResource, monthlyCost: 150 });
    expect(updated.status).toBe(200);
    expect(updated.body.resource.monthlyCost).toBe(150);

    const deleted = await request(app)
      .delete(`/api/resources/${id}`)
      .set("Authorization", `Bearer ${engineerToken}`);
    expect(deleted.status).toBe(204);
  });

  test("allows Admin to create resources", async () => {
    const response = await request(app)
      .post("/api/resources")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(validResource);
    expect(response.status).toBe(201);
  });

  test("Engineers cannot update or delete resources owned by another Engineer", async () => {
    const created = await request(app)
      .post("/api/resources")
      .set("Authorization", `Bearer ${engineerToken}`)
      .send(validResource);

    const updated = await request(app)
      .put(`/api/resources/${created.body.resource._id}`)
      .set("Authorization", `Bearer ${secondEngineerToken}`)
      .send({ ...validResource, monthlyCost: 200 });
    expect(updated.status).toBe(403);

    const deleted = await request(app)
      .delete(`/api/resources/${created.body.resource._id}`)
      .set("Authorization", `Bearer ${secondEngineerToken}`);
    expect(deleted.status).toBe(403);
  });

  test("Admins can update or delete any resource", async () => {
    const created = await request(app)
      .post("/api/resources")
      .set("Authorization", `Bearer ${engineerToken}`)
      .send(validResource);

    const updated = await request(app)
      .put(`/api/resources/${created.body.resource._id}`)
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...validResource, monthlyCost: 200 });
    expect(updated.status).toBe(200);

    const deleted = await request(app)
      .delete(`/api/resources/${created.body.resource._id}`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(deleted.status).toBe(204);
  });

  test("rejects create and update audit fields supplied by the client", async () => {
    const created = await request(app)
      .post("/api/resources")
      .set("Authorization", `Bearer ${engineerToken}`)
      .send({
        ...validResource,
        createdBy: engineer.id,
        updatedBy: engineer.id
      });
    expect(created.status).toBe(400);

    const own = await request(app)
      .post("/api/resources")
      .set("Authorization", `Bearer ${engineerToken}`)
      .send(validResource)
      .expect(201);
    const updated = await request(app)
      .put(`/api/resources/${own.body.resource._id}`)
      .set("Authorization", `Bearer ${engineerToken}`)
      .send({ ...validResource, updatedBy: engineer.id })
      .expect(400);
    expect(updated.status).toBe(400);
  });

  test("rejects same-name and provider duplicates case-insensitively", async () => {
    await request(app)
      .post("/api/resources")
      .set("Authorization", `Bearer ${engineerToken}`)
      .send(validResource)
      .expect(201);

    const duplicate = await request(app)
      .post("/api/resources")
      .set("Authorization", `Bearer ${engineerToken}`)
      .send({ ...validResource, name: "dev api SERVER", provider: "aws" })
      .expect(409);
    expect(duplicate.status).toBe(409);
  });

  test("rejects invalid resource input", async () => {
    const response = await request(app)
      .post("/api/resources")
      .set("Authorization", `Bearer ${engineerToken}`)
      .send({ ...validResource, provider: "Unknown", usagePercent: 101 });
    expect(response.status).toBe(400);
    expect(response.body.errors.length).toBeGreaterThan(0);
  });

  test("rejects invalid resource ids", async () => {
    const response = await request(app)
      .get("/api/resources/not-an-id")
      .set("Authorization", `Bearer ${engineerToken}`);
    expect(response.status).toBe(400);
  });

  test("imports valid CSV rows and reports invalid rows without silent import", async () => {
    const csv = [
      "name,provider,type,owner,team,monthlyCost,usagePercent,lastUsedDate",
      "Valid Server,AWS,EC2,Alex,Platform,100,5,2025-10-15",
      "Bad Server,Unknown,VM,Sam,Data,not-money,150,not-a-date"
    ].join("\n");

    const response = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`)
      .attach("file", Buffer.from(csv), {
        filename: "resources.csv",
        contentType: "text/csv"
      });

    expect(response.status).toBe(200);
    expect(response.body.imported).toBe(1);
    expect(response.body.invalidRows).toHaveLength(1);
    expect(response.body.invalidRows[0].rowNumber).toBe(3);
    expect(await Resource.countDocuments()).toBe(1);
  });

  test("keeps valid rows and reports duplicate, numeric, date, and column errors", async () => {
    await Resource.create({
      ...validResource,
      name: "Existing Server",
      createdBy: engineer.id,
      updatedBy: engineer.id
    });

    const csv = [
      "name,provider,type,owner,team,monthlyCost,usagePercent,lastUsedDate",
      "New Server,AWS,EC2,Alex,Platform,100.25,5,2025-10-15",
      "existing SERVER,aws,EC2,Alex,Platform,90,4,2025-10-15",
      "Bad Numbers,GCP,Compute,Sam,Data,0x10,150,2025-02-30",
      "Malformed,Azure,VM,Sam,Data,20"
    ].join("\n");

    const response = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`)
      .attach("file", Buffer.from(csv), {
        filename: "resources.csv",
        contentType: "text/csv"
      });

    expect(response.status).toBe(200);
    expect(response.body.imported).toBe(1);
    expect(response.body.invalidRows.map((row) => row.rowNumber)).toEqual([3, 4, 5]);
    expect(response.body.invalidRows[0].errors.join(" ")).toMatch(/Duplicate/i);
    expect(response.body.invalidRows[1].errors.join(" ")).toMatch(/decimal|usagePercent|YYYY-MM-DD/i);
    expect(await Resource.countDocuments()).toBe(2);
  });

  test("reports duplicate rows within one CSV and imports only once", async () => {
    const csv = [
      "name,provider,type,owner,team,monthlyCost,usagePercent,lastUsedDate",
      "Same Server,AWS,EC2,Alex,Platform,100,5,2025-10-15",
      "same server,aws,EC2,Alex,Platform,120,4,2025-10-16"
    ].join("\n");

    const response = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`)
      .attach("file", Buffer.from(csv), {
        filename: "resources.csv",
        contentType: "text/csv"
      });

    expect(response.status).toBe(200);
    expect(response.body.imported).toBe(1);
    expect(response.body.invalidRows).toHaveLength(1);
    expect(response.body.invalidRows[0].errors.join(" ")).toMatch(/Duplicate/i);
  });

  test("returns row-level details when every CSV row is invalid", async () => {
    const csv = [
      "name,provider,type,owner,team,monthlyCost,usagePercent,lastUsedDate",
      "Bad,unknown,VM,Sam,Data,100,20,2025-10-15"
    ].join("\n");

    const response = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`)
      .attach("file", Buffer.from(csv), {
        filename: "all-invalid.csv",
        contentType: "text/csv"
      });

    expect(response.status).toBe(400);
    expect(response.body.imported).toBe(0);
    expect(response.body.invalidRows).toHaveLength(1);
    expect(response.body.invalidRows[0].rowNumber).toBe(2);
  });

  test("rejects empty, header-only, wrong-extension, and wrong-MIME CSV uploads", async () => {
    const empty = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`)
      .attach("file", Buffer.alloc(0), {
        filename: "empty.csv",
        contentType: "text/csv"
      });
    expect(empty.status).toBe(400);

    const headerOnly = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`)
      .attach("file", Buffer.from("name,provider,type,owner,team,monthlyCost,usagePercent,lastUsedDate"), {
        filename: "header.csv",
        contentType: "text/csv"
      });
    expect(headerOnly.status).toBe(400);
    expect(headerOnly.body.invalidRows).toHaveLength(1);

    const wrongExtension = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`)
      .attach("file", Buffer.from(validResourceCsv), {
        filename: "resources.txt",
        contentType: "text/plain"
      });
    expect(wrongExtension.status).toBe(400);

    const wrongMime = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`)
      .attach("file", Buffer.from(validResourceCsv), {
        filename: "resources.csv",
        contentType: "application/pdf"
      });
    expect(wrongMime.status).toBe(400);
  });

  test("accepts a CSV exactly at the 256 KB limit", async () => {
    const header = "name,provider,type,owner,team,monthlyCost,usagePercent,lastUsedDate\n";
    const buffer = Buffer.alloc(256 * 1024, 32);
    buffer.write(header);

    const response = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`)
      .attach("file", buffer, {
        filename: "limit.csv",
        contentType: "text/csv"
      });
    expect(response.status).not.toBe(413);
  });

  test("rejects CSV upload without a file and rejects oversized files", async () => {
    const missing = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`);
    expect(missing.status).toBe(400);

    const oversized = await request(app)
      .post("/api/resources/upload/csv")
      .set("Authorization", `Bearer ${engineerToken}`)
      .attach("file", Buffer.alloc(256 * 1024 + 1), {
        filename: "oversized.csv",
        contentType: "text/csv"
      });
    expect(oversized.status).toBe(400);
  });

  test("rejects unauthorised CSV upload", async () => {
    const response = await request(app)
      .post("/api/resources/upload/csv")
      .attach("file", Buffer.from(validResourceCsv), {
        filename: "resources.csv",
        contentType: "text/csv"
      });
    expect(response.status).toBe(401);
  });
});

const validResourceCsv =
  "name,provider,type,owner,team,monthlyCost,usagePercent,lastUsedDate\n" +
  "Valid Server,AWS,EC2,Alex,Platform,100,5,2025-10-15";
