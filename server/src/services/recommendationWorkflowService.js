const Recommendation = require("../models/Recommendation");

async function requestAction(recommendationId, user) {
  const recommendation = await Recommendation.findById(recommendationId)
    .populate("resource", "createdBy");
  if (!recommendation) {
    return { status: 404, message: "Recommendation not found" };
  }
  if (recommendation.resource.createdBy.toString() !== user.id) {
    return { status: 403, message: "You can only request action for your resources" };
  }
  if (recommendation.status !== "Flagged") {
    return { status: 409, message: "Only flagged recommendations can be requested" };
  }

  const updated = await Recommendation.findOneAndUpdate(
    { _id: recommendationId, status: "Flagged" },
    {
      $set: { status: "Requested" },
      $push: {
        history: {
          status: "Requested",
          actor: user.id,
          note: "Engineer requested the recommended action",
          changedAt: new Date()
        }
      }
    },
    { returnDocument: "after", runValidators: true }
  );
  if (!updated) {
    return { status: 409, message: "Recommendation status changed; reload and retry" };
  }
  return { recommendation: updated };
}

async function decideAction(recommendationId, user, decision, note) {
  const nextStatus = decision === "approve" ? "Resolved" : "Dismissed";
  const updated = await Recommendation.findOneAndUpdate(
    { _id: recommendationId, status: "Requested" },
    {
      $set: { status: nextStatus },
      $push: {
        history: {
          status: nextStatus,
          actor: user.id,
          note: note || (decision === "approve" ? "Request approved" : "Request dismissed"),
          changedAt: new Date()
        }
      }
    },
    { returnDocument: "after", runValidators: true }
  );
  if (updated) {
    return { recommendation: updated };
  }

  const recommendation = await Recommendation.findById(recommendationId);
  if (!recommendation) {
    return { status: 404, message: "Recommendation not found" };
  }
  return { status: 409, message: "Only requested recommendations can be decided" };
}

module.exports = { requestAction, decideAction };
