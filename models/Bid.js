const mongoose = require("mongoose");

const bidSchema = new mongoose.Schema(
  {
    auction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Auction",
      required: true,
    },

    bidder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    amount: {
      type: Number,
      required: true,
      min: [1, "Bid amount must be at least 1"],
    },
  },
  { timestamps: true },
);

// Bid history of one auction, newest first
bidSchema.index({ auction: 1, createdAt: -1 });

// A user's bids, newest first ("My bids" page)
bidSchema.index({ bidder: 1, createdAt: -1 });

module.exports = mongoose.model("Bid", bidSchema);
