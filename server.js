require("dotenv").config();
const http = require("http");
const helmet = require("helmet");
const express = require("express");
const connectDB = require("./config/db");
const ApiError = require("./utils/ApiError");
const errorHandler = require("./middleware/errorHandler");
const notFound = require("./middleware/notFound");
const authRoutes = require("./routes/authRoutes");
const cors = require("cors");
const upload = require("./middleware/upload");
const app = express();
const auctionRoutes = require("./routes/auctionRoutes");
const adminRoutes = require("./routes/adminRoutes");
const meRoutes = require("./routes/meRoutes");
const { initSocket } = require("./sockets");
const { startScheduler } = require("./jobs/auctionScheduler");

const requiredEnv = [
  "MONGO_URI",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
  "CLIENT_URL",
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
];

app.use(helmet());

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true })); // Enable CORS for the specified client URL
app.use(express.json()); // built-in middleware-> lets us read JSON from req.body

app.get("/api/health", (req, res) => {
  res.status(200).json({ message: "Welcome to the Bidlive API!" });
});

app.use("/api/auth", authRoutes);
app.use("/api/auctions", auctionRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/me", meRoutes);

app.use(notFound); // Handle 404 errors for undefined routes
app.use(errorHandler); // Handle errors

const PORT = process.env.PORT || 8000;

const server = http.createServer(app);
initSocket(server);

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
