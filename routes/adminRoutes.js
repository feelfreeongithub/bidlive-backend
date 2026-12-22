const express = require("express");
const {
  getAdminAuctions,
  approveAuction,
  rejectAuction,
} = require("../controllers/adminController");
const { protect } = require("../middleware/auth");
const authorize = require("../middleware/authorize");
const validate = require("../middleware/validate");
const { rejectAuctionRules } = require("../validators/adminValidators");

const router = express.Router();

// Every route in this file: logged in + admin only
router.use(protect, authorize("admin"));

router.get("/auctions", getAdminAuctions);
router.patch("/auctions/:id/approve", approveAuction);
router.patch(
  "/auctions/:id/reject",
  rejectAuctionRules,
  validate,
  rejectAuction,
);

module.exports = router;