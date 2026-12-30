const jwt = require("jsonwebtoken");
const crypto = require("crypto");
const User = require("../models/User");
const sendEmail = require("../config/sendEmail");
const {
  toPublicUser, isEmail, isStrongEnough, PASSWORD_RULE, fail,
} = require("../utils/common");

const generateToken = (payload) =>
  jwt.sign(payload, process.env.AUTH_SECRET, { expiresIn: "7d" });

const sha256 = (v) => crypto.createHash("sha256").update(v).digest("hex");

exports.register = async (req, res) => {
  try {
    const { email, password, fullName, phone } = req.body ?? {};

    if (typeof fullName !== "string" || !fullName.trim() || fullName.length > 100) {
      return res.status(400).json({ message: "Please enter your name" });
    }
    if (!isEmail(email)) {
      return res.status(400).json({ message: "Please enter a valid email" });
    }
    if (!isStrongEnough(password)) {
      return res.status(400).json({ message: PASSWORD_RULE });
    }
    if (await User.findOne({ email })) {
      return res.status(400).json({ message: "User already exists" });
    }

    const sessionId = crypto.randomUUID();
    // Only these fields: role and status can never come from the request
    const user = new User({
      email,
      password,
      fullName: fullName.trim(),
      phone: typeof phone === "string" ? phone.slice(0, 30) : undefined,
      activeSessionId: sessionId,
    });
    await user.save();

    res.status(201).json({
      user: toPublicUser(user),
      token: generateToken({ id: user._id, email: user.email, sessionId }),
    });
  } catch (err) {
    fail(res, err);
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    if (typeof email !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const user = await User.findOne({ email });
    if (!user || !user.password || !(await user.comparePassword(password))) {
      return res.status(400).json({ message: "Invalid credentials" });
    }

    const sessionId = crypto.randomUUID();
    user.activeSessionId = sessionId;
    await user.save();

    res.json({
      user: toPublicUser(user),
      token: generateToken({ id: user._id, email: user.email, sessionId }),
    });
  } catch (err) {
    fail(res, err);
  }
};

exports.getProfile = async (req, res) => {
  res.json(toPublicUser(req.user));
};

exports.forgotPassword = async (req, res) => {
  // Same answer whether or not the email exists
  const done = () =>
    res.json({ success: true, message: "If that email is registered, a reset link has been sent." });
  try {
    const { email } = req.body ?? {};
    if (!isEmail(email)) return done();
    const user = await User.findOne({ email });
    if (!user) return done();

    const resetToken = crypto.randomBytes(32).toString("hex");
    user.resetPasswordToken = sha256(resetToken);
    user.resetPasswordExpire = Date.now() + 15 * 60 * 1000;
    await user.save();

    const resetUrl = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;
    try {
      await sendEmail({
        to: user.email,
        subject: "Password Reset Request",
        html: `<p>You requested a password reset. This link expires in 15 minutes.</p><a href="${resetUrl}">${resetUrl}</a>`,
      });
    } catch (mailErr) {
      console.error("Reset email failed:", mailErr.message);
    }
    done();
  } catch (err) {
    fail(res, err);
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { password } = req.body ?? {};
    if (!isStrongEnough(password)) {
      return res.status(400).json({ message: PASSWORD_RULE });
    }
    const user = await User.findOne({
      resetPasswordToken: sha256(String(req.params.token)),
      resetPasswordExpire: { $gt: Date.now() },
    });
    if (!user) return res.status(400).json({ message: "Invalid or expired token" });

    user.password = password; // hashed by the model's save hook
    user.resetPasswordToken = undefined;
    user.resetPasswordExpire = undefined;
    user.activeSessionId = null; // log out everywhere
    await user.save();

    res.json({ success: true, message: "Password reset successful" });
  } catch (err) {
    fail(res, err);
  }
};
