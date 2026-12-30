const { fail } = require("../../utils/common");
const { default: mongoose } = require("mongoose");
const ReadingTest = require("../../models/ReadingTest");
const { readingTestPayloadSchema } = require("../../validation/validation");
const ReadingAttempt = require("../../models/ReadingAttempt");


exports.createReadingTest = async (req, res) => {
  const parsed = readingTestPayloadSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid payload",
      errors: parsed.error.flatten(),
    });
  }

  try {
    const exists = await ReadingTest.findOne({
      testNumber: parsed.data.testNumber,
    });
    if (exists) {
      return res.status(409).json({ message: "Test number already exists" });
    }

    const test = await ReadingTest.create(parsed.data);
    res.status(201).json({ success: true, test });
  } catch (err) {
    fail(res, err);
  }
};

exports.updateReadingTest = async (req, res) => {
  const parsed = readingTestPayloadSchema.partial().safeParse(req.body);
  if (parsed.success) {
    for (const key of Object.keys(parsed.data)) {
      if (!(key in req.body)) delete parsed.data[key];
    }
  }
  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid payload",
      errors: parsed.error.flatten(),
    });
  }


  if (!req.params.id) {
    return res.status(400).json({ message: "Id required" });
  }

  const test = await ReadingTest.findOneAndUpdate({ testNumber: req.params.id }, parsed.data, {
    returnDocument: "after",
  });
  
  if (!test) return res.status(404).json({ message: "Not found" });
  res.json({ success: true, test });
};

// ---------- LIST (admin, with search + pagination) ----------
exports.getAllPublishedReadingTest = async (req, res) => {
  try {
    const {
      q = "",
      status,
      priority,
      page = 1,
      limit = 10,
      sort = "testNumber",
      order = "asc",
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (pageNum - 1) * pageSize;

    const filter = {};
    if (status) filter.status = status;
    if (priority) filter.priority = priority;

    if (q.trim()) {
      const safe = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(safe, "i");
      const numeric = Number(q);
      const orClauses = [
        { title: rx },
        { "questions.title": rx },
        { "questions.label": rx },
      ];
      if (!Number.isNaN(numeric)) orClauses.push({ testNumber: numeric });
      filter.$or = orClauses;
    }

    const sortField = ["testNumber", "title", "status", "priority", "updatedAt", "createdAt"].includes(sort)
      ? sort
      : "testNumber";
    const sortObj = { [sortField]: order === "desc" ? -1 : 1 };

    const [tests, total] = await Promise.all([
      ReadingTest.find(filter)
        .select(
          "testNumber title priority status updatedAt createdAt " +
            "questions.label questions.title questions._id",
        )
        .sort(sortObj)
        .skip(skip)
        .limit(pageSize)
        .lean(),
      ReadingTest.countDocuments(filter),
    ]);

    res.json({
      success: true,
      test: tests,
      pagination: {
        page: pageNum,
        limit: pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
        hasNext: pageNum * pageSize < total,
        hasPrev: pageNum > 1,
      },
    });
  } catch (err) {
    fail(res, err);
  }
};

// ---------- GET ONE (admin, full doc) ----------
exports.getReadingTestById = async (req, res) => {
  if (!req.params.id) {
    return res.status(400).json({ message: "Invalid id" });
  }
  const test = await ReadingTest.findOne({ testNumber: req.params.id });
  if (!test) return res.status(404).json({ message: "Not found" });
  res.json({ success: true, test });
};

// ---------- DELETE ----------
exports.deleteReadingTest = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid id" });
  }
  const test = await ReadingTest.findByIdAndDelete(req.params.id);
  if (!test) return res.status(404).json({ message: "Not found" });
  res.json({ message: "Deleted", success: true });
};

// src/controllers/admin/readingController.js

exports.adminGetAllAttempts = async (req, res) => {
  try {
    const {
      q = "",
      band,
      page = 1,
      limit = 20,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * pageSize;

    const filter = {};

    // Search by name, email, or test title
    if (q.trim()) {
      const safe = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(safe, "i");
      filter.$or = [
        { userName: rx },
        { userEmail: rx },
        { testTitle: rx },
      ];
    }

    // Filter by Band
    if (band) {
      filter.band = band;
    }

    const [attempts, total] = await Promise.all([
      ReadingAttempt.find(filter)
        .sort({ submittedAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      ReadingAttempt.countDocuments(filter),
    ]);

    res.json({
      success: true,
      attempts,
      pagination: {
        page: pageNum,
        limit: pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    });
  } catch (err) {
    console.error("[adminGetAllAttempts]", err);
    fail(res, err);
  }
};
// Optional: Delete an attempt
exports.adminDeleteAttempt = async (req, res) => {
  try {
    await ReadingAttempt.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: "Deleted" });
  } catch (err) {
    fail(res, err);
  }
};