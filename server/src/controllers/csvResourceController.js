const { importResourceCsv } = require("../services/csvResourceService");

async function uploadResources(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({
        message: "A CSV file is required",
        errors: [{ field: "file", message: "CSV file is required" }]
      });
    }
    if (!req.file.originalname.toLowerCase().endsWith(".csv")) {
      return res.status(400).json({
        message: "Only CSV files are accepted",
        errors: [{ field: "file", message: "Only .csv files are accepted" }]
      });
    }
    const allowedMimeTypes = new Set([
      "text/csv",
      "application/csv",
      "application/vnd.ms-excel",
      "text/plain",
      "application/octet-stream"
    ]);
    if (!allowedMimeTypes.has(req.file.mimetype)) {
      return res.status(400).json({
        message: "Only CSV files are accepted",
        invalidRows: [],
        errors: [{ field: "file", message: "The uploaded file type is not accepted as CSV" }]
      });
    }
    if (req.file.buffer.length === 0) {
      return res.status(400).json({
        message: "CSV file is empty",
        imported: 0,
        invalidRows: [{ rowNumber: 1, errors: ["CSV file is empty"] }]
      });
    }

    const result = await importResourceCsv(req.file.buffer, req.user.id);
    return res.status(result.imported > 0 ? 200 : 400).json({
      message: result.invalidRows.length > 0
        ? `${result.imported} rows imported; ${result.invalidRows.length} rows rejected`
        : `${result.imported} rows imported`,
      ...result
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = { uploadResources };
