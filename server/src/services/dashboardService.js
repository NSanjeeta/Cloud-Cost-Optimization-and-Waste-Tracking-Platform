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
        $group: {
          _id: null,
          potential: {
            $sum: {
              $cond: [
                { $in: ["$status", ["Flagged", "Requested"]] },
                "$estimatedMonthlySaving",
                0
              ]
            }
          },
          achieved: {
            $sum: {
              $cond: [
                { $eq: ["$status", "Resolved"] },
                "$estimatedMonthlySaving",
                0
              ]
            }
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
