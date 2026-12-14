const authService = require("../services/authService");

async function register(req, res, next) {
  try {
    if (Object.hasOwn(req.body, "role")) {
      return res.status(400).json({
        message: "Role cannot be assigned during registration"
      });
    }
    const result = await authService.register(req.body);
    return res.status(201).json(result);
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Email is already registered" });
    }
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const result = await authService.login(req.body);
    if (!result) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

module.exports = { register, login };
