const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const generateToken = require("../utils/generateToken");

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  role: user.role,
  createdAt: user.createdAt,
});

// POST /api/auth/signup
const signupApi = async (req, res) => {
  const { name, email, password, role } = req.body;

  // Only bidder or seller can be chosen at signup, never admin
  const allowedRoles = ["seller", "bidder"];

  if (role && !allowedRoles.includes(role)) {
    throw new ApiError(400, "Role must be bidder or seller");
  }

  const existingUser = await User.findOne({ email: email.toLowercase });

  if (existingUser) {
    throw new ApiError(409, "An account with this email already exists");
  }

  const user = await User.create({
    name,
    email,
    password,
    role: role || "biodder",
  });

  res.status(201).json({
    success: true,
    message: "Account created successfully",
    token: generateToken(user._id),
    user: formatUser(user),
  });
};

// POST /api/auth/login

const signinApi = async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() }).select(
    "+password",
  );
  //   .select('+password') at login: the + means "include this field even though it's hidden by default". We need it to compare.

  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, "Invalid email or password");
  }

  if (user.isBlocked) {
    throw new ApiError(
      403,
      "Your account has been blocked. Please contact support.",
    );
  }

  res.status(200).json({
    success: true,
    message: "Login successfully",
    token: generateToken(user._id),
    user: formatUser(user),
  });
};

// GET /api/auth/me

const getMe = async (req, res) => {
  res.status(200).json({
    success: true,
    user: formatUser(req.user),
  });
};

module.exports = { signupApi, signinApi, getMe };
