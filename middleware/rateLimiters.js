const rateLimit = require("express-rate-limit");

// Same JSON shape as all our other errors
const tooMany = (message) => ({ success: false, message });

// General limit for the whole API
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 300,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: tooMany("Too many requests. Please try again later."),
});

// Login and signup: only FAILED attempts count
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: tooMany("Too many attempts. Please try again in 15 minutes."),
});

// Bidding: counted per logged-in user (must come after protect)
const bidLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  limit: 30,
  keyGenerator: (req) => req.user._id.toString(),
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: tooMany("You are bidding too fast. Please slow down."),
});

module.exports = { apiLimiter, authLimiter, bidLimiter };
