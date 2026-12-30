const User = require("../../models/User");
const sendEmail = require("../../config/sendEmail");
const {
  getAccountApprovedTemplate,
  getAccountRejectedTemplate,
  getAccessEndedTemplate,
  getAccountDeletedTemplate,
} = require("../../utils/emailTemplate");
const {
  SAFE_USER_FIELDS, toPublicUser, isEmail, isStrongEnough, PASSWORD_RULE, fail,
} = require("../../utils/common");

// The change is already saved, so a mail problem must not report failure
const notify = async (mail) => {
  try {
    await sendEmail(mail);
    return true;
  } catch (err) {
    console.error("Notification email failed:", err.message);
    return false;
  }
};

const isSelf = (req) => String(req.user._id) === req.params.id;

exports.getAllUsers = async (req, res) => {
  try {
    const users = await User.find({ role: "user" })
      .select(SAFE_USER_FIELDS)
      .sort({ createdAt: -1 })
      .lean();
    res.json({ success: true, users });
  } catch (err) {
    fail(res, err);
  }
};

exports.getAllAdmins = async (req, res) => {
  try {
    const admins = await User.find({ role: "admin" }).select(SAFE_USER_FIELDS).lean();
    res.json({ success: true, admins });
  } catch (err) {
    fail(res, err);
  }
};

exports.updateUserStatus = async (req, res) => {
  try {
    const { id, status } = req.params;
    if (!["pending", "approved", "rejected"].includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status" });
    }
    if (isSelf(req)) {
      return res.status(400).json({ success: false, message: "You cannot change your own status" });
    }

    const current = await User.findById(id).select(SAFE_USER_FIELDS).lean();
    if (!current) return res.status(404).json({ success: false, message: "User not found" });
    const user = await User.findByIdAndUpdate(id, { $set: { status } }, { returnDocument: "after" });
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    let emailSent = null; // null = no email was needed
    const changed = current.status !== status;
    if (changed && current.status === "approved") {
      emailSent = await notify({
        to: user.email,
        subject: "Your access to Actual IELTS Questions has ended",
        html: getAccessEndedTemplate(user.fullName),
      });
    } else if (changed && status === "approved") {
      emailSent = await notify({
        to: user.email,
        subject: "Welcome! Your Account is Approved 🎉",
        html: getAccountApprovedTemplate(user.fullName),
      });
    } else if (changed && status === "rejected") {
      emailSent = await notify({
        to: user.email,
        subject: "About your Actual IELTS Questions registration",
        html: getAccountRejectedTemplate(user.fullName),
      });
    }

    res.json({ success: true, message: "User updated", user: toPublicUser(user), emailSent });
  } catch (err) {
    fail(res, err);
  }
};

exports.deleteUser = async (req, res) => {
  try {
    if (isSelf(req)) {
      return res.status(400).json({ success: false, message: "You cannot delete your own account" });
    }
    const user = await User.findByIdAndDelete(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    const emailSent = await notify({
      to: user.email,
      subject: "Your Account has been Deleted",
      html: getAccountDeletedTemplate(user.fullName),
    });
    res.json({ success: true, message: "User deleted successfully", emailSent });
  } catch (err) {
    fail(res, err);
  }
};

exports.adminUpdateUser = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};
    const name = req.body?.fullName ?? req.body?.name;

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: "User not found" });

    if (typeof name === "string" && name.trim()) user.fullName = name.trim().slice(0, 100);
    if (email !== undefined && email !== user.email) {
      if (!isEmail(email)) return res.status(400).json({ message: "Invalid email" });
      if (await User.findOne({ email })) {
        return res.status(409).json({ message: "That email is already used" });
      }
      user.email = email;
    }
    if (password) {
      if (!isStrongEnough(password)) return res.status(400).json({ message: PASSWORD_RULE });
      user.password = password; // save() hashes it
      if (!isSelf(req)) user.activeSessionId = null;
    }

    await user.save();
    res.json({ success: true, user: toPublicUser(user) });
  } catch (err) {
    fail(res, err);
  }
};
