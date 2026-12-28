const express = require("express");
const { protect, optionalAuth } = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const upload = require("../middleware/upload");
const {
  createAuctionRules,
  updateAuctionRules,
} = require("../validators/auctionValidators");
const {
  createAuction,
  getAuctions,
  getAuctionById,
  deleteAuction,
  updateAuction,
} = require("../controllers/auctionController");
const validate = require("../middleware/validate");
const { placeBid, getBidHistory } = require("../controllers/bidController");
const { placeBidRules } = require("../validators/bidValidators");
const { bidLimiter } = require("../middleware/rateLimiters");

const router = express.Router();

router.post(
  "/",
  protect,
  authorize("seller"),
  upload.array("images", 5),
  createAuctionRules,
  validate,
  createAuction,
);

router.get("/", getAuctions); // public: no protect
router.get("/:id", optionalAuth, getAuctionById);
router.patch(
  "/:id",
  protect,
  authorize("seller"),
  upload.array("images", 5),
  updateAuctionRules,
  validate,
  updateAuction,
);
router.delete("/:id", protect, authorize("seller", "admin"), deleteAuction);
router.get("/:id/bids", getBidHistory);

router.post(
  "/:id/bids",
  protect,
  authorize("bidder"),
  bidLimiter,
  placeBidRules,
  validate,
  placeBid,
);

module.exports = router;

// The order matters:

// protect: who are you? (no token → 401, stops here)
// authorize('seller'): are you a seller? (bidder → 403, stops here)
// upload.array(...): reads the form-data, filling req.files and req.body
// createAuctionRules + validate: check the fields
// createAuction: do the work

// Why must upload come before the validation rules? With form-data, req.body is empty until Multer reads it. If validation ran first, every field would look missing.

// Why protect and authorize before upload? So a bidder or logged-out user is rejected before we spend time reading their files.
