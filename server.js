require("dotenv").config();

const requiredEnv = [
  "MONGO_URI",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
  "CLIENT_URL",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

const missing = requiredEnv.filter((key) => !process.env[key]);
if (missing.length) {
  console.error(`Missing environment variables: ${missing.join(", ")}`);
  process.exit(1);
}

const http = require("http");
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const connectDB = require("./config/db");
const { initSocket } = require("./sockets");
const { startScheduler } = require("./jobs/auctionScheduler");
const { apiLimiter } = require("./middleware/rateLimiters");
const authRoutes = require("./routes/authRoutes");
const auctionRoutes = require("./routes/auctionRoutes");
const adminRoutes = require("./routes/adminRoutes");
const meRoutes = require("./routes/meRoutes");
const notFound = require("./middleware/notFound");
const errorHandler = require("./middleware/errorHandler");
const allowedOrigins = require("./utils/allowedOrigins");

const app = express();

app.set("trust proxy", 1); // real client IP behind Render's proxy (for rate limiting)

// Middleware

app.use(helmet()); // security headers
app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json({ limit: "10kb" })); // built-in middleware-> lets us read JSON from req.body
app.use("/api", apiLimiter); // general rate limit

//Routes
app.get("/api/health", (req, res) => {
  res.status(200).json({ message: "Welcome to the Bidlive API!" });
});

app.use("/api/auth", authRoutes);
app.use("/api/auctions", auctionRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/me", meRoutes);

// Error handling (always last)
app.use(notFound); // Handle 404 errors for undefined routes
app.use(errorHandler); // Handle errors

// Server + Socket.io share one HTTP server
const PORT = process.env.PORT || 8000;
const server = http.createServer(app);
initSocket(server);

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

connectDB().then(() => {
  server.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
    startScheduler();
  });
});

// Order is very important:

// Middleware (cors, express.json)
// All my routes
// notFound: catches anything no route handled
// errorHandler: always last

// What changed:

// const http = require('http'): Node.js's built-in HTTP module (no install needed)
// http.createServer(app): creates the HTTP server and hands every request to Express
// initSocket(server): attaches Socket.io to that same server
// server.listen(...) instead of app.listen(...): we start our server, which now serves both Express and Socket.io

// require('./socket') automatically loads socket/index.js. When we require a folder, Node looks for index.js inside it.
