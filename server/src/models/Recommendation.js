const mongoose = require("mongoose");

const recommendationSchema = new mongoose.Schema(
  {
    resource: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resource",
      required: true
    },
    rule: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "WasteRule",
      required: true
    },
    action: {
      type: String,
      enum: ["stop", "downsize", "delete"],
      required: true
    },
    estimatedMonthlySaving: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: ["Flagged", "Requested", "Resolved", "Dismissed"],
      default: "Flagged",
      required: true
    },
    history: [
      {
        status: {
          type: String,
          enum: ["Flagged", "Requested", "Resolved", "Dismissed"],
          required: true
        },
        actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
        note: { type: String, trim: true, maxlength: 500 },
        changedAt: { type: Date, default: Date.now }
      }
    ]
  },
  { timestamps: true }
);

recommendationSchema.index({ resource: 1, rule: 1 }, { unique: true });

module.exports = mongoose.model("Recommendation", recommendationSchema);
