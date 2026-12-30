const ReadingTest = require("../../models/ReadingTest");
const WritingTest = require("../../models/WritingTest");
const ReadingAttempt = require("../../models/ReadingAttempt");
const WritingAttempt = require("../../models/WritingAttempt");
const User = require("../../models/User");
const { fail } = require("../../utils/common");

// GET /api/admin/stats : everything the dashboard shows, in one request
exports.getAdminStats = async (req, res) => {
  try {
    const count = (Model, filter = {}) => Model.countDocuments(filter);
    const [
      rTotal, rPublished, rDraft, rMain, rExtra,
      wTotal, wPublished, wDraft,
      uTotal, uPending, uApproved, uRejected, admins,
      sTotal, sPending, sMarked,
      aTotal, bands,
      pendingUsers, pendingWriting, recentAttempts, recentTests,
    ] = await Promise.all([
      count(ReadingTest), count(ReadingTest, { status: "published" }),
      count(ReadingTest, { status: "draft" }), count(ReadingTest, { priority: "main" }),
      count(ReadingTest, { priority: "extra" }),
      count(WritingTest), count(WritingTest, { status: "published" }),
      count(WritingTest, { status: "draft" }),
      count(User, { role: "user" }), count(User, { role: "user", status: "pending" }),
      count(User, { role: "user", status: "approved" }),
      count(User, { role: "user", status: "rejected" }), count(User, { role: "admin" }),
      count(WritingAttempt), count(WritingAttempt, { status: "submitted" }),
      count(WritingAttempt, { status: "marked" }),
      count(ReadingAttempt),
      ReadingAttempt.find().select("band").lean(),
      User.find({ role: "user", status: "pending" })
        .select("fullName email createdAt").sort({ createdAt: -1 }).limit(8).lean(),
      WritingAttempt.find({ status: "submitted" })
        .select("userName userEmail testTitle testNumber submittedAt")
        .sort({ submittedAt: 1 }).limit(8).lean(),
      ReadingAttempt.find()
        .select("userName userEmail testTitle testNumber score totalQuestions band submittedAt")
        .sort({ submittedAt: -1 }).limit(8).lean(),
      ReadingTest.find()
        .select("testNumber title priority status updatedAt")
        .sort({ updatedAt: -1 }).limit(5).lean(),
    ]);

    const nums = bands.map((b) => parseFloat(b.band)).filter(Number.isFinite);
    const averageBand = nums.length
      ? Number((nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1))
      : null;

    res.json({
      success: true,
      stats: {
        reading: { total: rTotal, published: rPublished, draft: rDraft, main: rMain, extra: rExtra },
        writing: { total: wTotal, published: wPublished, draft: wDraft },
        users: { total: uTotal, pending: uPending, approved: uApproved, rejected: uRejected, admins },
        submissions: { total: sTotal, pending: sPending, marked: sMarked },
        readingAttempts: { total: aTotal, averageBand },
      },
      pendingUsers,
      pendingWriting,
      recentAttempts,
      recentTests,
    });
  } catch (err) {
    fail(res, err);
  }
};
