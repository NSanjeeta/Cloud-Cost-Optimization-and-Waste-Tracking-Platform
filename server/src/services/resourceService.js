const Resource = require("../models/Resource");

const MUTABLE_FIELDS = [
  "name",
  "provider",
  "type",
  "owner",
  "team",
  "monthlyCost",
  "usagePercent",
  "lastUsedDate"
];

function pickMutableFields(input) {
  return Object.fromEntries(
    MUTABLE_FIELDS.filter((field) => Object.hasOwn(input, field))
      .map((field) => [field, input[field]])
  );
}

function duplicateKey(name, provider) {
  return `${String(name).trim().toLowerCase()}::${String(provider).trim().toLowerCase()}`;
}

async function findDuplicate(name, provider, excludedId) {
  const query = excludedId ? { _id: { $ne: excludedId } } : {};
  const resources = await Resource.find(query).select("name provider");
  const key = duplicateKey(name, provider);
  return resources.find(
    (resource) => duplicateKey(resource.name, resource.provider) === key
  );
}

async function listResources() {
  return Resource.find().sort({ createdAt: -1 });
}

async function getResource(resourceId) {
  return Resource.findById(resourceId);
}

async function createResource(input, userId) {
  const fields = pickMutableFields(input);
  if (await findDuplicate(fields.name, fields.provider)) {
    return { duplicate: true };
  }
  return Resource.create({ ...fields, createdBy: userId, updatedBy: userId });
}

async function updateResource(resourceId, input, user) {
  const existing = await Resource.findById(resourceId);
  if (!existing) return { notFound: true };
  if (user.role === "Engineer" && existing.createdBy.toString() !== user.id) {
    return { forbidden: true };
  }

  const fields = pickMutableFields(input);
  const candidateName = Object.hasOwn(fields, "name") ? fields.name : existing.name;
  const candidateProvider = Object.hasOwn(fields, "provider")
    ? fields.provider
    : existing.provider;
  if (await findDuplicate(candidateName, candidateProvider, resourceId)) {
    return { duplicate: true };
  }

  const resource = await Resource.findByIdAndUpdate(
    resourceId,
    { ...fields, updatedBy: user.id },
    { returnDocument: "after", runValidators: true }
  );
  return { resource };
}

async function deleteResource(resourceId, user) {
  const existing = await Resource.findById(resourceId);
  if (!existing) return { notFound: true };
  if (user.role === "Engineer" && existing.createdBy.toString() !== user.id) {
    return { forbidden: true };
  }
  await Resource.findByIdAndDelete(resourceId);
  return { deleted: true };
}

module.exports = {
  listResources,
  getResource,
  createResource,
  updateResource,
  deleteResource
};
