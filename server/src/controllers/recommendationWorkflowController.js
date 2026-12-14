const workflowService = require("../services/recommendationWorkflowService");

async function requestAction(req, res, next) {
  try {
    const result = await workflowService.requestAction(
      req.params.id,
      req.user
    );
    if (result.message) {
      return res.status(result.status).json({ message: result.message });
    }
    return res.json({ recommendation: result.recommendation });
  } catch (error) {
    return next(error);
  }
}

async function approve(req, res, next) {
  try {
    const result = await workflowService.decideAction(
      req.params.id,
      req.user,
      "approve",
      req.body.note
    );
    if (result.message) {
      return res.status(result.status).json({ message: result.message });
    }
    return res.json({ recommendation: result.recommendation });
  } catch (error) {
    return next(error);
  }
}

async function dismiss(req, res, next) {
  try {
    const result = await workflowService.decideAction(
      req.params.id,
      req.user,
      "dismiss",
      req.body.note
    );
    if (result.message) {
      return res.status(result.status).json({ message: result.message });
    }
    return res.json({ recommendation: result.recommendation });
  } catch (error) {
    return next(error);
  }
}

module.exports = { requestAction, approve, dismiss };
