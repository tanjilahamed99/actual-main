const { Router } = require("express");
const router = Router();

const readingRoutes = require("./readingRoutes");
const writingRoutes = require("./writingRoutes");
const { authProtect, requireApproved } = require("../../middleware/authValidate");

// Login AND admin approval are both required for test content.
router.use("/reading", authProtect, requireApproved, readingRoutes);
router.use("/writing", authProtect, requireApproved, writingRoutes);

module.exports = router;
