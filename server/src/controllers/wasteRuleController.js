const WasteRule = require("../models/WasteRule");
const wasteRuleService = require("../services/wasteRuleService");

async function listRules(_req, res, next) {
  try {
    return res.json({ rules: await WasteRule.find().sort({ createdAt: -1 }) });
  } catch (error) {
    return next(error);
  }
}

async function createRule(req, res, next) {
  try {
    const rule = await WasteRule.create(req.body);
    return res.status(201).json({ rule });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ message: "Rule name already exists" });
    }
    return next(error);
  }
}

async function updateRule(req, res, next) {
  try {
    const rule = await WasteRule.findByIdAndUpdate(
      req.params.id,
      req.body,
      { returnDocument: "after", runValidators: true }
    );
    if (!rule) return res.status(404).json({ message: "Rule not found" });
    return res.json({ rule });
  } catch (error) {
    return next(error);
  }
}

async function deleteRule(req, res, next) {
  try {
    const rule = await WasteRule.findByIdAndDelete(req.params.id);
    if (!rule) return res.status(404).json({ message: "Rule not found" });
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}

async function evaluateRules(req, res, next) {
  try {
    const recommendations = await wasteRuleService.evaluateWasteRules(req.user.id);
    return res.json({
      evaluated: recommendations.length,
      recommendations
    });
  } catch (error) {
    return next(error);
  }
}

async function listRecommendations(_req, res, next) {
  try {
    return res.json({
      recommendations: await wasteRuleService.listRecommendations()
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listRules,
  createRule,
  updateRule,
  deleteRule,
  evaluateRules,
  listRecommendations
};
