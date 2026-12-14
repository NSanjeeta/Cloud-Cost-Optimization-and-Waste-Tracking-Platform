const dashboardService = require("../services/dashboardService");

async function getSummary(_req, res, next) {
  try {
    return res.json({ dashboard: await dashboardService.getDashboardSummary() });
  } catch (error) {
    return next(error);
  }
}

module.exports = { getSummary };
