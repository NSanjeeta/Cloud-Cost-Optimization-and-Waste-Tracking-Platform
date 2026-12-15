const Recommendation = require("../models/Recommendation");
const Resource = require("../models/Resource");

async function getDashboardSummary() {
  const [spendByProvider, spendByTeam, savings, resourceCount] = await Promise.all([
    Resource.aggregate([
      { $group: { _id: "$provider", monthlySpend: { $sum: "$monthlyCost" } } },
      { $sort: { monthlySpend: -1 } }
    ]),
    Resource.aggregate([
      { $group: { _id: "$team", monthlySpend: { $sum: "$monthlyCost" } } },
      { $sort: { monthlySpend: -1 } }
    ]),
        Recommendation.aggregate([
      {
        $addFields: {
          bucket: {
            $switch: {
              branches: [
                { case: { $in: ["$status", ["Flagged", "Requested"]] }, then: "potential" },
                { case: { $eq: ["$status", "Resolved"] }, then: "achieved" }
              ],
              default: null
            }
          }
        }
      },
      { $match: { bucket: { $ne: null } } },
      {
        $group: {
          _id: { resource: "$resource", bucket: "$bucket" },
          saving: { $max: "$estimatedMonthlySaving" }
        }
      },
      {
        $group: {
          _id: null,
          potential: {
            $sum: { $cond: [{ $eq: ["$_id.bucket", "potential"] }, "$saving", 0] }
          },
          achieved: {
            $sum: { $cond: [{ $eq: ["$_id.bucket", "achieved"] }, "$saving", 0] }
          }
        }
      }
    ]),
    Resource.countDocuments()
  ]);
  const totalMonthlySpend = spendByProvider.reduce(
    (total, provider) => total + provider.monthlySpend,
    0
  );
  const totals = savings[0] || { potential: 0, achieved: 0 };

  return {
    resourceCount,
    totalMonthlySpend,
    spendByProvider: spendByProvider.map(({ _id, monthlySpend }) => ({
      provider: _id,
      monthlySpend
    })),
    spendByTeam: spendByTeam.map(({ _id, monthlySpend }) => ({
      team: _id,
      monthlySpend
    })),
    potentialMonthlySavings: totals.potential,
    achievedMonthlySavings: totals.achieved
  };
}

module.exports = { getDashboardSummary };
