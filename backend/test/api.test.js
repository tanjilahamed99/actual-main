const test = require("node:test");
const assert = require("node:assert/strict");

process.env.NODE_ENV = "test";
process.env.AUTH_SECRET = "test-secret";
process.env.EMAIL_USER = "";
process.env.FRONTEND_URL = "http://localhost:3000";

// Never send real mail from tests
const nodemailer = require("nodemailer");
const mails = [];
nodemailer.createTransport = () => ({ sendMail: async (m) => mails.push(m) });
console.log = () => {};

const app = require("../index");
const db = require("./fakeDb");
const User = require("../src/models/User");
const ReadingTest = require("../src/models/ReadingTest");
db.install();

let server, base;
test.before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once("listening", r));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
test.after(() => server.close());

const call = async (method, path, { token, body } = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: {
      "content-type": "application/json",
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
};

let student, studentId, admin, adminId;

test("setup", async () => {
  const reg = await call("POST", "/auth/register", {
    body: { email: "s@x.test", password: "password123", fullName: "Sara Student", role: "admin", status: "approved" },
  });
  assert.equal(reg.status, 201);
  assert.equal(reg.body.user.role, "user", "role cannot be set by the client");
  assert.equal(reg.body.user.status, "pending");
  assert.equal(reg.body.user.password, undefined);
  student = reg.body.token;
  studentId = reg.body.user._id;

  const boss = await User.create({ email: "a@x.test", password: "adminpass123", fullName: "Admin", role: "admin" });
  adminId = String(boss._id);
  const login = await call("POST", "/auth/login", { body: { email: "a@x.test", password: "adminpass123" } });
  admin = login.body.token;

  await ReadingTest.create({
    testNumber: 1, title: "Test one", status: "published",
    answers: { 1: "TRUE", 2: { answer: ["cat", "dog"] } }, questions: [{ id: 1 }],
  });
});

test("weak password and object injection are refused", async () => {
  const weak = await call("POST", "/auth/register", { body: { email: "w@x.test", password: "123", fullName: "W" } });
  assert.equal(weak.status, 400);
  const inject = await call("POST", "/auth/login", { body: { email: { $ne: null }, password: "x" } });
  assert.equal(inject.status, 400);
});

test("pending students cannot read tests", async () => {
  assert.equal((await call("GET", "/reading/1", { token: student })).status, 403);
});

test("admin approves; student gets the test without answers", async () => {
  const ok = await call("PUT", `/admin/users/${studentId}/approved`, { token: admin });
  assert.equal(ok.status, 200);
  const res = await call("GET", "/reading/1", { token: student });
  assert.equal(res.status, 200);
  assert.equal(res.body.test.answers, undefined);
});

test("score is worked out on the server", async () => {
  const res = await call("POST", "/reading/submit-attempt", {
    token: student,
    body: { testNumber: 1, answers: { 1: "true", 2: "cow" }, score: 40, band: "9.0" },
  });
  assert.equal(res.status, 201);
  assert.equal(res.body.attempt.score, 1);
  assert.equal(res.body.attempt.totalQuestions, 2);
  assert.notEqual(res.body.attempt.band, "9.0");
  assert.equal(res.body.answerKey["1"], "TRUE");
});

test("my-attempts route works", async () => {
  const res = await call("GET", "/reading/my-attempts", { token: student });
  assert.equal(res.status, 200);
  assert.equal(res.body.attempts.length, 1);
});

test("dashboard returns every section with student names", async () => {
  const res = await call("GET", "/admin/stats", { token: admin });
  assert.equal(res.status, 200);
  assert.equal(res.body.stats.users.total, 1);
  assert.equal(res.body.stats.users.admins, 1);
  assert.equal(res.body.stats.readingAttempts.total, 1);
  assert.equal(res.body.recentAttempts[0].userName, "Sara Student");
  assert.equal((await call("GET", "/admin/stats", { token: student })).status, 403);
});

test("admin password reset is stored hashed", async () => {
  const res = await call("PUT", `/admin/users/${studentId}`, { token: admin, body: { password: "newpassword1" } });
  assert.equal(res.status, 200);
  assert.equal(res.body.user.password, undefined);
  assert.equal(res.body.user.fullName, "Sara Student", "name is kept");
  const stored = db.rows("User").find((u) => String(u._id) === studentId);
  assert.match(stored.password, /^\$2/);
  const login = await call("POST", "/auth/login", { body: { email: "s@x.test", password: "newpassword1" } });
  assert.equal(login.status, 200);
});

test("admin cannot delete or reject themselves", async () => {
  assert.equal((await call("DELETE", `/admin/users/${adminId}`, { token: admin })).status, 400);
  assert.equal((await call("PUT", `/admin/users/${adminId}/rejected`, { token: admin })).status, 400);
});

test("repeated wrong logins are blocked", async () => {
  let last;
  for (let i = 0; i < 12; i++) {
    last = await call("POST", "/auth/login", { body: { email: "brute@x.test", password: "nope" } });
  }
  assert.equal(last.status, 429);
});

test("each status change sends the right email", async () => {
  const set = (status) => call("PUT", `/admin/users/${studentId}/${status}`, { token: admin });
  mails.length = 0;
  await set("rejected"); // had access
  await set("rejected"); // no change, no second email
  await set("approved");
  await set("pending");
  await set("rejected"); // never approved at this point
  assert.deepEqual(mails.map((m) => m.subject), [
    "Your access to Actual IELTS Questions has ended",
    "Welcome! Your Account is Approved 🎉",
    "Your access to Actual IELTS Questions has ended",
    "About your Actual IELTS Questions registration",
  ]);
  assert.equal(mails[0].to, "s@x.test");
});

test("one band per part; overall counts Part 2 twice", async () => {
  const WritingAttempt = require("../src/models/WritingAttempt");
  const a = await WritingAttempt.create({
    userId: studentId, userEmail: "s@x.test", testNumber: 1,
    answers: [{ partIndex: 0, answer: "a" }, { partIndex: 1, answer: "b" }],
  });
  db.install();
  const res = await call("PUT", `/admin/writing/attempts/${a._id}/mark`, {
    token: admin,
    body: { marks: [{ partIndex: 0, overallBand: 6 }, { partIndex: 1, overallBand: 7.5, feedback: "Good" }] },
  });
  assert.equal(res.status, 200);
  assert.equal(res.body.attempt.overallBand, 7);
});
