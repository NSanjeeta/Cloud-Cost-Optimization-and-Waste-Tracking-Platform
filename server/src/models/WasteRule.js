const mongoose = require("mongoose");

const wasteRuleSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    condition: {
      type: String,
      enum: ["usageBelow", "unusedForDays"],
      required: true
    },
    threshold: { type: Number, required: true, min: 0 },
    recommendation: {
      type: String,
      enum: ["stop", "downsize", "delete"],
      required: true
    },
    estimatedSavingsPercent: { type: Number, required: true, min: 0, max: 100 },
    active: { type: Boolean, default: true }
  },
  { timestamps: true }
);

wasteRuleSchema.index({ name: 1 }, { unique: true });

module.exports = mongoose.model("WasteRule", wasteRuleSchema);
