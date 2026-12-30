const { fail } = require("../../utils/common");
// src/controllers/admin/writingAttemptController.js
const mongoose = require("mongoose");
const WritingAttempt = require("../../models/WritingAttempt");
const { markAttemptSchema } = require("../../validation/attemptValidation");
const sendEmail = require("../../config/sendEmail");
const { getWritingMarkedTemplate } = require("../../utils/emailTemplate");

/**
 * GET /api/admin/writing/attempts
 *   ?status=submitted|marked
 *   ?q=email or name or test title
 *   ?page=1&limit=20
 */
exports.getAllAttempts = async (req, res) => {
  try {
    const { status, q = "", page = 1, limit = 20 } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
    const skip = (pageNum - 1) * pageSize;

    const filter = {};
    if (status) filter.status = status;
    if (q.trim()) {
      const safe = q.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(safe, "i");
      filter.$or = [{ userEmail: rx }, { userName: rx }, { testTitle: rx }];
    }

    const [attempts, total] = await Promise.all([
      WritingAttempt.find(filter)
        .select(
          "userName userEmail testNumber testTitle status submittedAt markedAt overallBand",
        )
        .sort({ submittedAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      WritingAttempt.countDocuments(filter),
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
    console.error("[getAllAttempts]", err);
    fail(res, err);
  }
};

/**
 * GET /api/admin/writing/attempts/:id
 */
exports.getAttemptById = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid id" });
  }
  const attempt = await WritingAttempt.findById(req.params.id).lean();
  if (!attempt) return res.status(404).json({ message: "Not found" });
  res.json({ success: true, attempt });
};

/**
 * PUT /api/admin/writing/attempts/:id/mark
 */
exports.markAttempt = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid id" });
  }

  const parsed = markAttemptSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({
      message: "Invalid payload",
      errors: parsed.error.flatten(),
    });
  }

  // IELTS rule: Task 2 counts twice as much as Task 1; rounded to a half band
  const { marks } = parsed.data;
  const weight = (m) => (m.partIndex === 1 ? 2 : 1);
  const overallBand =
    Math.round(
      (marks.reduce((sum, m) => sum + m.overallBand * weight(m), 0) /
        marks.reduce((sum, m) => sum + weight(m), 0)) * 2,
    ) / 2;

  try {
    const attempt = await WritingAttempt.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          marks: parsed.data.marks,
          overallBand,
          generalFeedback: parsed.data.generalFeedback ?? "",
          status: "marked",
          markedAt: new Date(),
          markedBy: req.user._id,
        },
      },
      { returnDocument: "after" },
    );

    if (!attempt) return res.status(404).json({ message: "Not found" });

    // ✅ Send Email Notification to the Student
    try {
      if (attempt.userEmail) {
        await sendEmail({
          to: attempt.userEmail,
          subject: `Your Writing Result is Ready! - Band ${attempt.overallBand ?? "N/A"}`,
          html: getWritingMarkedTemplate(
            attempt.userName || "Student",
            attempt.testTitle || "Writing Test",
            attempt.overallBand ?? "N/A",
            attempt.generalFeedback || "",
            `${process.env.FRONTEND_URL || "https://actual-ielts.strixdevs.com"}/dashboard`,
          ),
        });
      }
    } catch (emailErr) {
      // We log the email error but DO NOT stop the response
      // The mark is already saved in the DB successfully.
      console.error("Failed to send marking email:", emailErr.message);
    }

    res.json({ success: true, attempt });
  } catch (err) {
    console.error("[markAttempt]", err);
    fail(res, err);
  }
};

/**
 * DELETE /api/admin/writing/attempts/:id
 */
exports.deleteAttempt = async (req, res) => {
  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid id" });
  }
  const attempt = await WritingAttempt.findByIdAndDelete(req.params.id);
  if (!attempt) return res.status(404).json({ message: "Not found" });
  res.json({ success: true, message: "Deleted" });
};

/**
 * GET /api/admin/writing/attempts/stats
 */
exports.getAttemptStats = async (req, res) => {
  try {
    const [total, pending, marked] = await Promise.all([
      WritingAttempt.countDocuments(),
      WritingAttempt.countDocuments({ status: "submitted" }),
      WritingAttempt.countDocuments({ status: "marked" }),
    ]);
    res.json({ success: true, stats: { total, pending, marked } });
  } catch (err) {
    console.error("[getAttemptStats]", err);
    fail(res, err);
  }
};
