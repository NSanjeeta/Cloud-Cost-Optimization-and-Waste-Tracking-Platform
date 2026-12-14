require("dotenv").config();
const bcrypt = require("bcryptjs");
const connectDatabase = require("../config/database");
const configureDnsServers = require("../config/dns");
const { validateJwtSecret } = require("../config/jwtSecret");
const User = require("../models/User");
const { validateAdminPassword } = require("../utils/passwordValidation");

async function seedAdmin() {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error("ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD are required");
  }
  validateAdminPassword(ADMIN_PASSWORD);
  validateJwtSecret();

  configureDnsServers();
  await connectDatabase();
  const email = ADMIN_EMAIL.trim().toLowerCase();
  const existing = await User.findOne({ email });
  if (existing) {
    throw new Error(`A user already exists for ${email}`);
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);
  await User.create({
    name: ADMIN_NAME.trim(),
    email,
    passwordHash,
    role: "Admin"
  });
  console.log(`Admin account created for ${email}`);
}

seedAdmin()
  .catch((error) => {
    console.error("Could not seed Admin:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = require("mongoose");
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
