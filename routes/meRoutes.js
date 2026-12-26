const express = require("express");
const { getMyBids, getMyWins, getMyAuctions } = require("../controllers/meController");
const authorize = require("../middleware/authorize");
const { protect } = require("../middleware/auth");

const router = express.Router();

// Every route here needs a logged-in user
router.use(protect);

router.get("/bids", authorize("bidder"), getMyBids);
router.get("/won", authorize("bidder"), getMyWins);
router.get("/auctions", authorize("seller"), getMyAuctions);

module.exports = router;
