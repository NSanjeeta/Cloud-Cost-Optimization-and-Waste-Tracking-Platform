const express = require("express");
const { body } = require("express-validator");
const authController = require("../controllers/authController");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

const registrationValidation = [
  body("name").isString().trim().isLength({ min: 2, max: 80 }),
  body("email").isEmail().normalizeEmail(),
  body("password").isString().isLength({ min: 10, max: 128 }),
  validateRequest
];

const loginValidation = [
  body("email").isEmail().normalizeEmail(),
  body("password").isString().notEmpty(),
  validateRequest
];

router.post("/register", registrationValidation, authController.register);
router.post("/login", loginValidation, authController.login);

module.exports = router;
