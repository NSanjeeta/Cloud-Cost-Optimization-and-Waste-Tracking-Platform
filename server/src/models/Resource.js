const mongoose = require("mongoose");

const resourceSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    provider: {
      type: String,
      required: true,
      enum: ["AWS", "Azure", "GCP", "Other"],
      trim: true
    },
    type: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    owner: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    team: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    monthlyCost: { type: Number, required: true, min: 0 },
    usagePercent: { type: Number, required: true, min: 0, max: 100 },
    lastUsedDate: { type: Date, required: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Resource", resourceSchema);
