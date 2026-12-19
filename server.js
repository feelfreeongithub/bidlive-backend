require("dotenv").config();
const express = require("express");
const connectDB = require("./config/db");
const ApiError = require("./utils/ApiError");
const errorHandler = require("./middleware/errorHandler");
const notFound = require("./middleware/notFound");
const authRoutes = require("./routes/authRoutes");
const cors = require("cors");
const { protect } = require("./middleware/auth");
const authorize = require("./middleware/authorize");
const app = express();

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true })); // Enable CORS for the specified client URL
app.use(express.json()); // built-in middleware-> lets us read JSON from req.body

app.get("/api/health", (req, res) => {
  res.status(200).json({ message: "Welcome to the Bidlive API!" });
});

app.get("/api/test", async (req, res) => {
  throw new ApiError(400, "This is a test error");
});

app.use("/api/auth", authRoutes);

app.get('/api/test/seller', protect, authorize('seller'), (req, res) => {
  res.json({ success: true, message: `Hello seller ${req.user.name}` });
});

app.use(notFound); // Handle 404 errors for undefined routes
app.use(errorHandler); // Handle errors

const PORT = process.env.PORT || 8000;

connectDB().then(() => {
  app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
  });
});

// Order is very important:

// Middleware (cors, express.json)
// All my routes
// notFound: catches anything no route handled
// errorHandler: always last
