const { body } = require("express-validator");

const CATEGORIES = [
  "electronics",
  "watches",
  "art",
  "collectibles",
  "fashion",
  "other",
];
const CONDITIONS = ["new", "used-good", "used-fair"];

const createAuctionRules = [
  body("title")
    .trim()
    .notEmpty()
    .withMessage("Title is required")
    .isLength({ min: 3, max: 100 })
    .withMessage("Title must be 3 to 100 characters"),

  body("description")
    .trim()
    .notEmpty()
    .withMessage("Description is required")
    .isLength({ max: 2000 })
    .withMessage("Description cannot be more than 2000 characters"),

  body("category")
    .notEmpty()
    .withMessage("Category is required")
    .isIn(CATEGORIES)
    .withMessage(`Category must be one of: ${CATEGORIES.join(", ")}`),

  body("condition")
    .optional()
    .isIn(CONDITIONS)
    .withMessage(`Condition must be one of: ${CONDITIONS.join(", ")}`),

  body("startingPrice")
    .notEmpty()
    .withMessage("Starting price is required")
    .isInt({ min: 1 })
    .withMessage("Starting price must be a whole number of at least 1")
    .toInt(), //with multipart/form-data, every text field arrives as a string, so "5000" not 5000. .toInt() converts it to a real number after validation passes

  body("minIncrement")
    .notEmpty()
    .withMessage("Minimum increment is required")
    .isInt({ min: 1 })
    .withMessage("Minimum increment must be a whole number of at least 1")
    .toInt(),

  body("startTime")
    .notEmpty()
    .withMessage("Start time is required")
    .isISO8601() //checks the date is in a standard format like 2026-12-25T18:00:00Z. The frontend's date picker will send this format.
    .withMessage("Start time must be a valid date")
    .custom((value) => new Date(value) > new Date())
    .withMessage("Start time must be in the future"),

  body("endTime")
    .notEmpty()
    .withMessage("End time is required")
    .isISO8601()
    .withMessage("End time must be a valid date")
    .custom((value, { req }) => new Date(value) > new Date(req.body.startTime))
    .withMessage("End time must be after start time"),
];

const updateAuctionRules = [
  body("title")
    .optional()
    .trim()
    .isLength({ min: 3, max: 100 })
    .withMessage("Title must be 3 to 100 characters"),

  body("description")
    .optional()
    .trim()
    .isLength({ min: 1, max: 2000 })
    .withMessage("Description must be 1 to 2000 characters"),

  body("category")
    .optional()
    .isIn(CATEGORIES)
    .withMessage(`Category must be one of: ${CATEGORIES.join(", ")}`),

  body("condition")
    .optional()
    .isIn(CONDITIONS)
    .withMessage(`Condition must be one of: ${CONDITIONS.join(", ")}`),

  body("startingPrice")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Starting price must be a whole number of at least 1")
    .toInt(),

  body("minIncrement")
    .optional()
    .isInt({ min: 1 })
    .withMessage("Minimum increment must be a whole number of at least 1")
    .toInt(),

  body("startTime")
    .optional()
    .isISO8601()
    .withMessage("Start time must be a valid date")
    .custom((value) => new Date(value) > new Date())
    .withMessage("Start time must be in the future"),

  body("endTime")
    .optional()
    .isISO8601()
    .withMessage("End time must be a valid date"),
];

module.exports = { createAuctionRules, updateAuctionRules };
