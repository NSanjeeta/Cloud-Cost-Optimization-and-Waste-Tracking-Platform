const express = require("express");
const { body, param } = require("express-validator");
const wasteRuleController = require("../controllers/wasteRuleController");
const { requireAuth, requireRole } = require("../middleware/authMiddleware");
const validateRequest = require("../middleware/validateRequest");

const router = express.Router();
const ruleFields = [
  body("name").isString().trim().isLength({ min: 2, max: 100 }),
  body("condition").isIn(["usageBelow", "unusedForDays"]),
  body("threshold").isFloat({ min: 0 }).toFloat(),
  body("recommendation").isIn(["stop", "downsize", "delete"]),
  body("estimatedSavingsPercent").isFloat({ min: 0, max: 100 }).toFloat(),
  body("active").optional().isBoolean().toBoolean(),
  validateRequest
];
const idValidation = [
  param("id").isMongoId().withMessage("Valid rule id is required"),
  validateRequest
];

router.use(requireAuth);
router.get("/", wasteRuleController.listRules);
router.get("/recommendations", wasteRuleController.listRecommendations);
router.post(
  "/evaluate",
  requireRole("Admin"),
  wasteRuleController.evaluateRules
);
router.post("/", requireRole("Admin"), ruleFields, wasteRuleController.createRule);
router.put("/:id", requireRole("Admin"), idValidation, ruleFields, wasteRuleController.updateRule);
router.delete("/:id", requireRole("Admin"), idValidation, wasteRuleController.deleteRule);

module.exports = router;
