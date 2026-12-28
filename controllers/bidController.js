const Auction = require("../models/Auction");
const Bid = require("../models/Bid");
const { getIO } = require("../sockets");
const { roomName } = require("../sockets/auctionHandlers");
const ApiError = require("../utils/ApiError");

// Works out WHY a bid was rejected, to give a clear message

const getRejectionReason = async (auctionId, userId, amount) => {
  const auction = await Auction.findById(auctionId);
  const now = new Date();

  if (!auction) return { status: 404, message: "Auction not found" };
  if (auction.status !== "live" || auction.startTime > now) {
    return { status: 400, message: "This auction is not open for bidding" };
  }

  if (auction.endTime <= now)
    return { status: 400, message: "This auction has ended" };
  if (auction.seller.equals(userId)) {
    return { status: 403, message: "You cannot bid on your own auction" };
  }

  if (auction.highestBidder && auction.highestBidder.equals(userId)) {
    return { status: 400, message: "You are already the highest bidder" };
  }

  const minimumBid =
    auction.bidCount === 0
      ? auction.startingPrice
      : auction.currentPrice + auction.minIncrement;

  return { status: 400, message: `Your bid must be at least ₹${minimumBid}` };
};

// POST /api/auctions/:id/bids  (bidder only)
const placeBid = async (req, res) => {
  const auctionId = req.params.id;
  const userId = req.user._id;
  const { amount } = req.body;
  const now = new Date();

  // ONE atomic operation: check every rule AND update together

  const before = await Auction.findOneAndUpdate(
    {
      _id: auctionId,
      status: "live",
      startTime: { $lte: now },
      endTime: { $gt: now },
      seller: { $ne: userId },
      highestBidder: { $ne: userId },
      $or: [
        // First bid: at least the starting price
        { bidCount: 0, startingPrice: { $lte: amount } },
        // Later bids: at least current price + minimum increment
        {
          bidCount: { $gt: 0 },
          $expr: {
            $lte: [{ $add: ["$currentPrice", "$minIncrement"] }, amount],
          },
        },
      ],
    },
    {
      $set: { currentPrice: amount, highestBidder: userId },
      $inc: { bidCount: 1 },
    },
    { new: false }, // return the auction as it was BEFORE this update
  );

  // No match means at least one rule failed: find out which one
  if (!before) {
    const reason = await getRejectionReason(auctionId, userId, amount);
    throw new ApiError(reason.status, reason.message);
  }

  // Save the bid in the history
  const bid = await Bid.create({ auction: auctionId, bidder: userId, amount });

  // Who was winning before? (used to send "you've been outbid" in Step 11)
  const previousBidderId = before.highestBidder;
  const newPrice = amount;
  const newBidCount = before.bidCount + 1;
  const minimumNextBid = amount + before.minIncrement;

  try {
    const io = getIO();

    // 1. Everyone watching this auction: new price and the new bid
    io.to(roomName(auctionId)).emit("bid:new", {
      auctionId,
      bid: {
        id: bid._id,
        amount: bid.amount,
        bidder: { id: req.user._id, name: req.user.name },
        createdAt: bid.createdAt,
      },
      currentPrice: newPrice,
      bidCount: newBidCount,
      minimumNextBid,
    });

    // 2. The previous leader (if any): personal "you've been outbid"
    if (previousBidderId && !previousBidderId.equals(req.user._id)) {
      io.to(`user:${previousBidderId}`).emit("notify:outbid", {
        auctionId,
        auctionTitle: before.title,
        newPrice,
        minimumNextBid,
        message: `You've been outbid on "${before.title}". New price: ₹${newPrice}`,
      });
    }
  } catch (error) {
    console.error("Socket emit failed:", error.message);
  }

  res.status(201).json({
    success: true,
    message: "Bid placed successfully",
    bid: {
      id: bid._id,
      amount: bid.amount,
      bidder: { id: req.user._id, name: req.user.name },
      createdAt: bid.createdAt,
    },
    auction: {
      id: before._id,
      currentPrice: newPrice,
      bidCount: newBidCount,
      minimumNextBid,
    },
  });
};

// GET /api/auctions/:id/bids  (public)
const getBidHistory = async (req, res) => {
  const auction = await Auction.findById(req.params.id).select("status");
  if (!auction || !["live", "ended"].includes(auction.status)) {
    throw new ApiError(404, "Auction not found");
  }

  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const [bids, total] = await Promise.all([
    Bid.find({ auction: auction._id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("bidder", "name")
      .select("amount bidder createdAt"),
    Bid.countDocuments({ auction: auction._id }),
  ]);

  res.status(200).json({
    success: true,
    bids,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
};

module.exports = { placeBid, getBidHistory };

// "I prevented race conditions in bidding by using a single atomic findOneAndUpdate with all the bid rules in its filter, so the check and update happen together. Two simultaneous bids can never overwrite each other."
