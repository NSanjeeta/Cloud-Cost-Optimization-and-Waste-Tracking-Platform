const resourceService = require("../services/resourceService");

async function listResources(_req, res, next) {
  try {
    return res.json({ resources: await resourceService.listResources() });
  } catch (error) {
    return next(error);
  }
}

async function getResource(req, res, next) {
  try {
    const resource = await resourceService.getResource(req.params.id);
    if (!resource) {
      return res.status(404).json({ message: "Resource not found" });
    }
    return res.json({ resource });
  } catch (error) {
    return next(error);
  }
}

async function createResource(req, res, next) {
  try {
    if (Object.hasOwn(req.body, "createdBy") || Object.hasOwn(req.body, "updatedBy")) {
      return res.status(400).json({ message: "createdBy and updatedBy are managed by the server" });
    }
    const result = await resourceService.createResource(req.body, req.user.id);
    if (result.duplicate) {
      return res.status(409).json({ message: "A resource with this name and provider already exists" });
    }
    const resource = result;
    return res.status(201).json({ resource });
  } catch (error) {
    return next(error);
  }
}

async function updateResource(req, res, next) {
  try {
    if (Object.hasOwn(req.body, "createdBy") || Object.hasOwn(req.body, "updatedBy")) {
      return res.status(400).json({ message: "createdBy and updatedBy are managed by the server" });
    }
    const result = await resourceService.updateResource(
      req.params.id,
      req.body,
      req.user
    );
    if (result.notFound) {
      return res.status(404).json({ message: "Resource not found" });
    }
    if (result.forbidden) {
      return res.status(403).json({ message: "You can only update or delete your own resources" });
    }
    if (result.duplicate) {
      return res.status(409).json({ message: "A resource with this name and provider already exists" });
    }
    const resource = result.resource;
    return res.json({ resource });
  } catch (error) {
    return next(error);
  }
}

async function deleteResource(req, res, next) {
  try {
    const result = await resourceService.deleteResource(req.params.id, req.user);
    if (result.notFound) {
      return res.status(404).json({ message: "Resource not found" });
    }
    if (result.forbidden) {
      return res.status(403).json({ message: "You can only update or delete your own resources" });
    }
    return res.status(204).send();
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  listResources,
  getResource,
  createResource,
  updateResource,
  deleteResource
};
