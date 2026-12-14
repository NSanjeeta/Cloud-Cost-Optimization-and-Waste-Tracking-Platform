const { parse } = require("csv-parse/sync");
const Resource = require("../models/Resource");

const REQUIRED_COLUMNS = [
  "name",
  "provider",
  "type",
  "owner",
  "team",
  "monthlyCost",
  "usagePercent",
  "lastUsedDate"
];

const DECIMAL_PATTERN = /^\d+(?:\.\d{1,2})?$/;

function strictDecimal(value) {
  if (typeof value !== "string" || !DECIMAL_PATTERN.test(value.trim())) {
    return null;
  }
  const number = Number(value.trim());
  return Number.isFinite(number) ? number : null;
}

function strictIsoDate(value) {
  if (typeof value !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date;
}

function duplicateKey(name, provider) {
  return `${String(name).trim().toLowerCase()}::${String(provider).trim().toLowerCase()}`;
}

function normalizeProvider(provider) {
  const normalized = String(provider).trim().toLowerCase();
  const providers = {
    aws: "AWS",
    azure: "Azure",
    gcp: "GCP",
    other: "Other"
  };
  return providers[normalized] || null;
}

function validateRow(row, rowNumber) {
  const errors = [];
  const name = String(row.name || "").trim();
  const provider = normalizeProvider(row.provider);
  const type = String(row.type || "").trim();
  const owner = String(row.owner || "").trim();
  const team = String(row.team || "").trim();

  if (name.length < 2 || name.length > 120) {
    errors.push("name must be 2-120 characters");
  }
  if (!provider) {
    errors.push("provider must be AWS, Azure, GCP or Other");
  }
  if (type.length < 2 || type.length > 80) {
    errors.push("type must be 2-80 characters");
  }
  if (owner.length < 2 || owner.length > 80) {
    errors.push("owner must be 2-80 characters");
  }
  if (team.length < 2 || team.length > 80) {
    errors.push("team must be 2-80 characters");
  }

  const monthlyCost = strictDecimal(row.monthlyCost);
  if (monthlyCost === null || monthlyCost < 0) {
    errors.push("monthlyCost must be a non-negative decimal number");
  }

  const usagePercent = strictDecimal(row.usagePercent);
  if (usagePercent === null || usagePercent < 0 || usagePercent > 100) {
    errors.push("usagePercent must be between 0 and 100");
  }

  const lastUsedDate = strictIsoDate(row.lastUsedDate);
  if (!lastUsedDate) {
    errors.push("lastUsedDate must be a valid YYYY-MM-DD date");
  }

  return {
    rowNumber,
    valid: errors.length === 0,
    errors,
    data: errors.length === 0
      ? { name, provider, type, owner, team, monthlyCost, usagePercent, lastUsedDate }
      : null
  };
}

async function importResourceCsv(buffer, userId) {
  if (!buffer || buffer.length === 0) {
    return {
      imported: 0,
      invalidRows: [{ rowNumber: 1, errors: ["CSV file is empty"] }]
    };
  }

  let records;
  try {
    records = parse(buffer.toString("utf8"), {
      columns: false,
      bom: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
      relax_quotes: true
    });
  } catch (error) {
    return {
      imported: 0,
      invalidRows: [{
        rowNumber: Number.isInteger(error.lines) ? error.lines : 1,
        errors: ["CSV parsing failed"]
      }]
    };
  }

  if (records.length === 0) {
    return {
      imported: 0,
      invalidRows: [{ rowNumber: 1, errors: ["CSV file is empty"] }]
    };
  }

  const headerColumns = records[0].map((header) => String(header).trim());
  const duplicateHeaders = headerColumns.filter(
    (header, index) => headerColumns.indexOf(header) !== index
  );
  const missingColumns = REQUIRED_COLUMNS.filter(
    (column) => !headerColumns.includes(column)
  );
  const unknownColumns = headerColumns.filter(
    (header) => header && !REQUIRED_COLUMNS.includes(header)
  );

  if (duplicateHeaders.length || missingColumns.length || unknownColumns.length) {
    const errors = [];
    missingColumns.forEach((column) => errors.push(`Missing required column: ${column}`));
    duplicateHeaders.forEach((column) => errors.push(`Duplicate header: ${column}`));
    unknownColumns.forEach((column) => errors.push(`Unknown column: ${column}`));
    return {
      imported: 0,
      invalidRows: [{ rowNumber: 1, errors }]
    };
  }

  if (records.length === 1) {
    return {
      imported: 0,
      invalidRows: [{ rowNumber: 1, errors: ["CSV contains no data rows"] }]
    };
  }

  const existing = await Resource.find().select("name provider");
  const seenKeys = new Set(
    existing.map((resource) => duplicateKey(resource.name, resource.provider))
  );
  const validated = [];

  for (let index = 1; index < records.length; index += 1) {
    const rowNumber = index + 1;
    const record = records[index];
    if (record.length !== headerColumns.length) {
      validated.push({
        rowNumber,
        valid: false,
        errors: [`Expected ${headerColumns.length} columns, found ${record.length}`],
        data: null
      });
      continue;
    }

    const row = Object.fromEntries(
      headerColumns.map((header, columnIndex) => [header, record[columnIndex]])
    );
    const result = validateRow(row, rowNumber);
    if (result.valid) {
      const key = duplicateKey(result.data.name, result.data.provider);
      if (seenKeys.has(key)) {
        result.valid = false;
        result.errors = ["Duplicate resource: name and provider already exist"];
        result.data = null;
      } else {
        seenKeys.add(key);
      }
    }
    validated.push(result);
  }

  const validRows = validated.filter((row) => row.valid);
  const invalidRows = validated
    .filter((row) => !row.valid)
    .map(({ rowNumber, errors }) => ({ rowNumber, errors }));

  if (validRows.length > 0) {
    await Resource.insertMany(
      validRows.map((row) => ({
        ...row.data,
        createdBy: userId,
        updatedBy: userId
      })),
      { ordered: true }
    );
  }

  return { imported: validRows.length, invalidRows };
}

module.exports = {
  importResourceCsv,
  validateRow,
  strictDecimal,
  strictIsoDate,
  duplicateKey
};
