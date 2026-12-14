const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { validateJwtSecret } = require("../config/jwtSecret");
const User = require("../models/User");

function createToken(user) {
  return jwt.sign(
    { sub: user.id, role: user.role },
    validateJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );
}

async function register({ name, email, password }) {
  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: "Engineer"
  });
  return { user, token: createToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ email }).select("+passwordHash");
  if (!user || !(await user.comparePassword(password))) {
    return null;
  }
  return { user, token: createToken(user) };
}

module.exports = { register, login };
