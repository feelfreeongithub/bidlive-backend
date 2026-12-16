const express = require("express");
const { signupApi, signinApi } = require("../controllers/authController");
const { signupRules, signinRules } = require("../validators/authValidators");
const validate = require("../middleware/validate");

const router = express.Router();

router.post("/signup", signupRules, validate, signupApi);
router.post("/signin", signinRules, validate, signinApi);

module.exports = router;
