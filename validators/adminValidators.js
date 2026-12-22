const { body } = require("express-validator");

const rejectAuctionRules = [
  body("reason")
    .trim()
    .notEmpty()
    .withMessage("Rejection reason is required")
    .isLength({ max: 500 })
    .withMessage("Reason cannot be more than 500 characters"),
];

module.exports = { rejectAuctionRules };
