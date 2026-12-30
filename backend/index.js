require("dotenv").config();
const express = require("express");
const cors = require("cors");

const connectDB = require("./src/db/db");

const app = express();
app.disable("x-powered-by");
// One reverse proxy in front (Vercel, Nginx). Needed for correct client IPs.
app.set("trust proxy", Number(process.env.TRUST_PROXY ?? 1));

app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
    "Referrer-Policy": "no-referrer",
    "Strict-Transport-Security": "max-age=31536000",
    "Cache-Control": "no-store",
  });
  next();
});

const origins = [
  "http://localhost:3000",
  "https://actual-ielts.strixdevs.com",
  "https://actual-ielts-questions.vercel.app",
  ...(process.env.FRONTEND_URL ? [process.env.FRONTEND_URL.replace(/\/$/, "")] : []),
];
app.use(cors({ origin: origins, credentials: true }));

app.use(express.json({ limit: "2mb" }));

app.use("/api", require("./src/routes"));

app.get("/", (req, res) => res.json({ message: "welcome to the API" }));

app.use((req, res) => res.status(404).json({ success: false, message: "Not found" }));

app.use((err, req, res, next) => {
  const status = err.name === "CastError" ? 400 : err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({
    success: false,
    message: status >= 500 ? "Something went wrong. Please try again." : "Invalid request",
  });
});

// Tests import the app without a database or a port
if (process.env.NODE_ENV !== "test") {
  for (const name of ["MONGO_URI", "AUTH_SECRET"]) {
    if (!process.env[name]) console.error(`Missing ${name} in environment. See .env.example`);
  }
  if (!process.env.AUTH_SECRET && require.main === module) process.exit(1);
  connectDB();
  const port = process.env.PORT || 6000;
  app.listen(port, () => console.log(`Server running on port ${port}`));
}

module.exports = app;
