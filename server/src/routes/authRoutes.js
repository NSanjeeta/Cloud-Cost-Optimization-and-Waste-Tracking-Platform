const express = require("express");
const { body } = require("express-validator");
const authController = require("../controllers/authController");
const { createLoginRateLimiter } = require("../middleware/loginRateLimiter");
const validateRequest = require("../middleware/validateRequest");
const { isWithinBcryptLimit } = require("../utils/passwordValidation");

const router = express.Router();
const loginRateLimiter = createLoginRateLimiter();

const registrationValidation = [
  body("name").isString().trim().isLength({ min: 2, max: 80 }),
  body("email").isEmail().normalizeEmail(),
  body("password")
    .isString()
    .isLength({ min: 10 })
    .custom(isWithinBcryptLimit)
    .withMessage("Password must not exceed 72 UTF-8 bytes"),
  validateRequest
];

const loginValidation = [
  body("email").isEmail().normalizeEmail(),
  body("password")
    .isString()
    .notEmpty()
    .custom(isWithinBcryptLimit)
    .withMessage("Password must not exceed 72 UTF-8 bytes"),
  validateRequest
];

router.post("/register", registrationValidation, authController.register);
router.post("/login", loginRateLimiter, loginValidation, authController.login);

module.exports = router;
