const Recommendation = require("../models/Recommendation");
const Resource = require("../models/Resource");
const WasteRule = require("../models/WasteRule");

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function ruleMatches(rule, resource, now = new Date()) {
  if (rule.condition === "usageBelow") {
    return resource.usagePercent < rule.threshold;
  }
  if (rule.condition === "unusedForDays") {
    const unusedDays = (now.getTime() - resource.lastUsedDate.getTime()) / DAY_IN_MS;
    return unusedDays >= rule.threshold;
  }
  return false;
}

function estimateMonthlySaving(resource, rule) {
  return Math.round(
    resource.monthlyCost * (rule.estimatedSavingsPercent / 100) * 100
  ) / 100;
}

async function createRecommendation(resource, rule, actor) {
  const existing = await Recommendation.findOne({
    resource: resource._id,
    rule: rule._id
  });
  if (existing) {
    existing.action = rule.recommendation;
    existing.estimatedMonthlySaving = estimateMonthlySaving(resource, rule);
    await existing.save();
    return existing;
  }

  return Recommendation.create({
    resource: resource._id,
    rule: rule._id,
    action: rule.recommendation,
    estimatedMonthlySaving: estimateMonthlySaving(resource, rule),
    status: "Flagged",
    history: [{ status: "Flagged", actor, note: "Waste rule matched" }]
  });
}

async function evaluateWasteRules(actor) {
  const [resources, rules] = await Promise.all([
    Resource.find(),
    WasteRule.find({ active: true })
  ]);
  const createdOrUpdated = [];

  for (const resource of resources) {
    for (const rule of rules) {
      if (ruleMatches(rule, resource)) {
        createdOrUpdated.push(await createRecommendation(resource, rule, actor));
      }
    }
  }

  return createdOrUpdated;
}

async function listRecommendations() {
  return Recommendation.find()
    .sort({ createdAt: -1 })
    .populate("resource")
    .populate("rule", "name condition threshold");
}

module.exports = {
  ruleMatches,
  estimateMonthlySaving,
  evaluateWasteRules,
  listRecommendations
};
