const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Never send these fields to any client
const SAFE_USER_FIELDS =
  "-password -activeSessionId -resetPasswordToken -resetPasswordExpire -resetPasswordOTP -resetPasswordExpires";

const toPublicUser = (user) => {
  const obj = user.toObject ? user.toObject() : { ...user };
  for (const f of SAFE_USER_FIELDS.split(" ")) delete obj[f.slice(1)];
  return obj;
};

const isEmail = (v) => typeof v === "string" && v.length <= 200 && EMAIL_RE.test(v);
// bcrypt only reads the first 72 bytes
const isStrongEnough = (v) =>
  typeof v === "string" && v.length >= 8 && Buffer.byteLength(v) <= 72;
const PASSWORD_RULE = "Password must be 8 to 72 characters";

const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const escapeHtml = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );

const fail = (res, err) => {
  if (err?.name === "CastError") {
    return res.status(400).json({ success: false, message: "Invalid request" });
  }
  if (err?.code === 11000) {
    return res.status(409).json({ success: false, message: "That already exists" });
  }
  console.error(err);
  res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
};

module.exports = {
  SAFE_USER_FIELDS, toPublicUser, isEmail, isStrongEnough, PASSWORD_RULE,
  escapeRegex, escapeHtml, fail,
};
