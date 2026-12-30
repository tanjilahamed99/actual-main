const ReadingAttempt = require("../../models/ReadingAttempt");
const ReadingTest = require("../../models/ReadingTest");
const { scoreReading } = require("../../utils/readingScore");
const { fail } = require("../../utils/common");

const TEST_SECONDS = 60 * 60;

// POST /api/reading/submit-attempt
// The browser sends only its answers. Score and band are worked out here.
exports.saveReadingAttempt = async (req, res) => {
  try {
    const { testNumber, answers, timeSpentSeconds } = req.body ?? {};
    const entries =
      answers && typeof answers === "object" && !Array.isArray(answers)
        ? Object.entries(answers)
        : null;

    if (!Number.isInteger(testNumber) || !entries || entries.length > 100) {
      return res.status(400).json({ success: false, message: "Invalid payload" });
    }

    const test = await ReadingTest.findOne({ testNumber, status: "published" }).lean();
    if (!test) return res.status(404).json({ success: false, message: "Test not found" });

    const cleanAnswers = Object.fromEntries(
      entries.map(([k, v]) => [k, String(v ?? "").slice(0, 200)]),
    );
    const { score, totalQuestions, band } = scoreReading(cleanAnswers, test.answers);

    const existing = await ReadingAttempt.findOne({ userId: req.user._id, testNumber });
    const previousScores = existing
      ? [
          ...existing.previousScores,
          { score: existing.score, band: existing.band, date: existing.submittedAt },
        ].slice(-50)
      : [];

    const attempt = await ReadingAttempt.findOneAndUpdate(
      { userId: req.user._id, testNumber },
      {
        $set: {
          userId: req.user._id,
          userName: req.user.fullName || "Unknown",
          userEmail: req.user.email,
          testId: String(testNumber),
          testNumber,
          testTitle: test.title,
          score,
          totalQuestions,
          band,
          timeSpentSeconds: Math.min(TEST_SECONDS, Math.max(0, Number(timeSpentSeconds) || 0)),
          answers: cleanAnswers,
          previousScores,
          submittedAt: Date.now(),
        },
      },
      { upsert: true, returnDocument: "after" },
    );

    // The answer key is released only now, for the review screen
    res.status(201).json({ success: true, attempt, answerKey: test.answers });
  } catch (err) {
    fail(res, err);
  }
};

exports.getMyReadingAttempts = async (req, res) => {
  try {
    const attempts = await ReadingAttempt.find({ userId: req.user._id })
      .sort({ submittedAt: -1 })
      .lean();
    res.json({ success: true, attempts });
  } catch (err) {
    fail(res, err);
  }
};
