const { body } = require("express-validator");

const placeBidRules = [
  body("amount")
    .notEmpty()
    .withMessage("Bid amount is required")
    .isInt({ min: 1 })
    .withMessage("Bid amount must be a whole number")
    .toInt(),
];

module.exports = { placeBidRules };
