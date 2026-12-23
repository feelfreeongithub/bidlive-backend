const mongoose = require("mongoose");

const auctionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      minlength: [3, "Title must be at least 3 characters"],
      maxlength: [100, "Title cannot be more than 100 characters"],
    },

    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: [2000, "Description cannot be more than 2000 characters"],
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      enum: {
        values: [
          "electronics",
          "watches",
          "art",
          "collectibles",
          "fashion",
          "other",
        ],
        message: "Invalid category",
      },
    },
    condition: {
      type: String,
      enum: ["new", "used-good", "used-fair"],
      default: "used-good",
    },
    images: [
      {
        url: { type: String, required: true },
        publicId: { type: String, required: true },
      },
    ],
    seller: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    startingPrice: {
      type: Number,
      required: [true, "Starting price is required"],
      min: [1, "Starting price must be at least 1"],
    },
    minIncrement: {
      type: Number,
      required: [true, "Minimum increment is required"],
      min: [1, "Minimum increment must be at least 1"],
    },
    currentPrice: {
      type: Number,
    },
    highestBidder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    bidCount: {
      type: Number,
      default: 0,
    },
    startTime: {
      type: Date,
      required: [true, "Start time is required"],
    },
    endTime: {
      type: Date,
      required: [true, "End time is required"],
    },
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "live", "ended"],
      default: "pending",
    },
    rejectionReason: {
      type: String,
      trim: true,
    },
    winner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

// End time must be after start time
auctionSchema.pre("validate", function () {
  if (this.startTime && this.endTime && this.endTime <= this.startTime) {
    this.invalidate("endTime", "End time must be after start time");
  }
});

// When a new auction is created, the current price starts at the starting price
auctionSchema.pre("save", function () {
  if (this.isNew) {
    this.currentPrice = this.startingPrice;
  }
});

// Indexes for faster queries
auctionSchema.index({ status: 1, endTime: 1 });
auctionSchema.index({ seller: 1, createdAt: -1 });
auctionSchema.index({ title: "text", description: "text" });
auctionSchema.index({ winner: 1, endTime: -1 });

module.exports = mongoose.model("Auction", auctionSchema);
