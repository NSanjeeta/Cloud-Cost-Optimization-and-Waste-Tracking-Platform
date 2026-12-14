const express = require("express");
const { body, param } = require("express-validator");
const controller = require("../controllers/recommendationWorkflowController");
const { requireAuth, requireRole } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();
const idValidation = [
  param("id").isMongoId().withMessage("Valid recommendation id is required"),
  validateRequest
];
const decisionValidation = [
  body("note").optional().isString().trim().isLength({ max: 500 }),
  validateRequest
];

router.use(requireAuth);
router.post(
  "/:id/request",
  requireRole("Engineer"),
  idValidation,
  controller.requestAction
);
router.post(
  "/:id/approve",
  requireRole("Admin"),
  idValidation,
  decisionValidation,
  controller.approve
);
router.post(
  "/:id/dismiss",
  requireRole("Admin"),
  idValidation,
  decisionValidation,
  controller.dismiss
);

module.exports = router;
