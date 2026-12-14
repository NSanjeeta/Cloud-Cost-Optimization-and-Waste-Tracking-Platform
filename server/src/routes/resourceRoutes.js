const express = require("express");
const multer = require("multer");
const { body, param } = require("express-validator");
const resourceController = require("../controllers/resourceController");
const csvResourceController = require("../controllers/csvResourceController");
const validateRequest = require("../middleware/validateRequest");
const { requireAuth, requireRole } = require("../middleware/authMiddleware");

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 256 * 1024, files: 1 }
});

const resourceValidation = [
  body("name").isString().trim().isLength({ min: 2, max: 120 }),
  body("createdBy").not().exists().withMessage("createdBy is managed by the server"),
  body("updatedBy").not().exists().withMessage("updatedBy is managed by the server"),
  body("provider")
    .customSanitizer((value) => {
      const providers = { aws: "AWS", azure: "Azure", gcp: "GCP", other: "Other" };
      return typeof value === "string" ? providers[value.trim().toLowerCase()] || value : value;
    })
    .isIn(["AWS", "Azure", "GCP", "Other"]),
  body("type").isString().trim().isLength({ min: 2, max: 80 }),
  body("owner").isString().trim().isLength({ min: 2, max: 80 }),
  body("team").isString().trim().isLength({ min: 2, max: 80 }),
  body("monthlyCost").isFloat({ min: 0 }).toFloat(),
  body("usagePercent").isFloat({ min: 0, max: 100 }).toFloat(),
  body("lastUsedDate").isISO8601().toDate(),
  validateRequest
];

const idValidation = [
  param("id").isMongoId().withMessage("Valid resource id is required"),
  validateRequest
];

router.use(requireAuth);
router.get("/", resourceController.listResources);
router.get("/:id", idValidation, resourceController.getResource);
router.post("/", requireRole("Engineer", "Admin"), resourceValidation, resourceController.createResource);
router.put("/:id", requireRole("Engineer", "Admin"), idValidation, resourceValidation, resourceController.updateResource);
router.delete("/:id", requireRole("Engineer", "Admin"), idValidation, resourceController.deleteResource);
router.post(
  "/upload/csv",
  requireRole("Engineer", "Admin"),
  upload.single("file"),
  csvResourceController.uploadResources
);

module.exports = router;
