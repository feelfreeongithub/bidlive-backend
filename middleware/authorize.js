const ApiError = require("../utils/ApiError");

const authorize = (...roles) => {
  //...roles (rest parameter) collects all arguments into an array:
  //     authorize('seller') → roles = ['seller']
  // authorize('seller', 'admin') → roles = ['seller', 'admin']

  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      throw new ApiError(
        403,
        `Access denied. Only ${roles.join(" or ")} can do this.`,
      );
    }
    next();
  };
};

module.exports = authorize;
