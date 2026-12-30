const { Router } = require("express");
const router = Router();
const {
  saveReadingAttempt,
  getMyReadingAttempts,
} = require("../../controllers/public/readingAttemptController");
const {
  getPublishedReadingTest,
  getAllPublishedReadingTest,
} = require("../../controllers/public/readingController");

router.get("/", getAllPublishedReadingTest);
// Fixed paths must come before "/:id"
router.get("/my-attempts", getMyReadingAttempts);
router.post("/submit-attempt", saveReadingAttempt);
router.get("/:id", getPublishedReadingTest);

module.exports = router;
