const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");

const protect = async (req, res, next) => {
  // 1. Get the token from the header: "Bearer <token>"
  console.log("Auth header:", req.headers.authorization);

  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "Not logged in. Please log in to continue.");
  }

  const token = authHeader.split(" ")[1]; //Read the header: split(' ')[1] turns "Bearer abc123" into "abc123"

  // 2. Verify the token (throws an error if it's fake or expired)
  const decoded = jwt.verify(token, process.env.JWT_SECRET); //jwt.verify checks the signature with your secret, and that it isn't expired

  // 3. Check the user still exists
  const user = await User.findById(decoded.id);
  if (!user) {
    throw new ApiError(401, "User no longer exists.");
  }

  // 4. Check the user isn't blocked
  if (user.isBlocked) {
    throw new ApiError(403, "Your account has been blocked.");
  }

  // 5. Attach the user to the request for the next functions
  req.user = user;
  next();
};

const optionalAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next(); // guest
  }

  try {
    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);

    if (user && !user.isBlocked) {
      req.user = user;
    }
  } catch (error) {
    // Invalid or expired token: just treat them as a guest
  }

  next();
};

module.exports = { protect, optionalAuth };
