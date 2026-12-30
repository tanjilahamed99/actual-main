const { Router } = require("express");
const router = Router();

const {
  register,
  login,
  forgotPassword,
  getProfile,
  resetPassword,
} = require("../controllers/authController");
const { authProtect } = require("../middleware/authValidate");
const { rateLimit } = require("../middleware/rateLimit");

const MIN15 = 15 * 60 * 1000;
const byEmail = (req) => `${req.ip}|${String(req.body?.email ?? "").toLowerCase()}`;

router.post("/register", rateLimit({ max: 10, windowMs: 60 * 60 * 1000 }), register);
router.post("/login", rateLimit({ max: 10, windowMs: MIN15, key: byEmail }), login);
router.get("/profile", authProtect, getProfile);
router.post("/forgot-password", rateLimit({ max: 3, windowMs: MIN15, key: byEmail }), forgotPassword);
router.put("/reset-password/:token", rateLimit({ max: 10, windowMs: MIN15 }), resetPassword);

module.exports = router;
