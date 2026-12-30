const { fail } = require("../../utils/common");
const ReadingTest = require("../../models/ReadingTest");

// GET /api/reading — list of published tests (lightweight, for catalog page)
exports.getAllPublishedReadingTest = async (req, res) => {
  try {
    const tests = await ReadingTest.find({ status: "published" })
      // ✅ ADDED questions.title HERE
      .select("testNumber title priority updatedAt questions.label questions.title")
      .sort({ testNumber: 1 })
      .lean();

    res.json({ success: true, test: tests });
  } catch (err) {
    fail(res, err);
  }
};


// GET /api/reading/:testNumber — single published test WITHOUT answers
exports.getPublishedReadingTest = async (req, res) => {
  try {
    const test = await ReadingTest.findOne({
      testNumber: req.params.id,
      status: "published",
    })
      .select("-answers") // the answer key never leaves before submission
      .lean();
    if (!test) return res.status(404).json({ message: "Not found" });
    res.json({ success: true, test });
  } catch (err) {
    fail(res, err);
  }
};
