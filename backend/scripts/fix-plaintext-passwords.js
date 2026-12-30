// Finds passwords that were saved without hashing (old admin reset bug).
//   node scripts/fix-plaintext-passwords.js         only lists them
//   node scripts/fix-plaintext-passwords.js --fix   hashes them (password stays the same)
require("dotenv").config();
const mongoose = require("mongoose");
const User = require("../src/models/User");

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  const users = await User.find({ password: { $exists: true, $not: /^\$2[aby]\$/ } });
  console.log(`${users.length} account(s) with an unhashed password`);
  for (const user of users) {
    console.log(" -", user.email);
    if (process.argv.includes("--fix")) {
      user.markModified("password");
      await user.save();
    }
  }
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
