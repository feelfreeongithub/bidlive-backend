const express = require("express");
const {
  signupApi,
  signinApi,
  getMe,
} = require("../controllers/authController");
const { signupRules, signinRules } = require("../validators/authValidators");
const validate = require("../middleware/validate");
const { protect } = require("../middleware/auth");
const { authLimiter } = require("../middleware/rateLimiters");

const router = express.Router();

router.post("/signup", authLimiter, signupRules, validate, signupApi);
router.post("/signin", authLimiter, signinRules, validate, signinApi);
router.get("/me", protect, getMe); //The chain is: protect runs first → if it passes, getMe runs. If protect throws, getMe never runs.

module.exports = router;
