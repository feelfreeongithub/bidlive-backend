const Auction = require("../models/Auction");
const ApiError = require("../utils/ApiError");
const { uploadImages, deleteImages } = require("../utils/cloudinary");

// Statuses the public is allowed to see

const PUBLIC_STATUSES = ["live", "approved", "ended"];

const SORT_OPTIONS = {
  ending: { endTime: 1 }, // ending soonest first
  newest: { createdAt: -1 }, // newest first
  price_low: { currentPrice: 1 }, // cheapest first
  price_high: { currentPrice: -1 }, // most expensive first
  most_bids: { bidCount: -1 }, // most popular first
};

const createAuction = async (req, res) => {
  if (!req.files || req.files.length === 0) {
    throw new ApiError(400, "Please upload at least one image");
  }

  const {
    title,
    description,
    category,
    condition,
    startingPrice,
    minIncrement,
    startTime,
    endTime,
  } = req.body;

  // 1. Upload images to Cloudinary
  const images = await uploadImages(req.files, "bidlive/auctions");

  try {
    const auction = await Auction.create({
      title,
      description,
      category,
      condition,
      startingPrice,
      minIncrement,
      startTime,
      endTime,
      images,
      seller: req.user._id,
    });
    res.status(201).json({
      success: true,
      message: "Auction created and sent for admin review",
      auction,
    });
  } catch (error) {
    await deleteImages(images.map((img) => img.publicId));
    throw error;
  }
};

const getAuctions = async (req, res) => {
  const { status = "live", category, search, sort = "ending" } = req.query;

  // 1. Build the filter
  if (typeof status !== "string" || !PUBLIC_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      `Status must be one of: ${PUBLIC_STATUSES.join(", ")}`,
    );
  }

  const filter = { status };

  if (typeof category === "string" && category) {
    filter.category = category;
  }

  if (typeof search === "string" && search.trim()) {
    filter.$text = { $search: search.trim() };
  }

  // 2. Pagination
  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 12, 1), 50);
  const skip = (page - 1) * limit;

  // 3. Sorting
  const sortBy = SORT_OPTIONS[sort] || SORT_OPTIONS.ending;

  // 4. Run the query and the count at the same time
  const [auctions, total] = await Promise.all([
    Auction.find(filter)
      .sort(sortBy)
      .skip(skip)
      .limit(limit)
      .populate("seller", "name"),
    Auction.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    auctions,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
};

// GET /api/auctions/:id  (public, but pending/rejected only for owner or admin)
const getAuctionById = async (req, res) => {
  const auction = await Auction.findById(req.params.id)
    .populate("seller", "name createdAt")
    .populate("highestBidder", "name")
    .populate("winner", "name");

  if (!auction) {
    throw new ApiError(404, "Auction not found");
  }

  // Hide pending/rejected auctions from everyone except the owner and admins
  if (!PUBLIC_STATUSES.includes(auction.status)) {
    const isOwner = req.user && auction.seller._id.equals(req.user._id);
    const isAdmin = req.user && req.user.role === "admin";

    if (!isOwner && !isAdmin) {
      throw new ApiError(404, "Auction not found");
    }
  }

  res.status(200).json({ success: true, auction });
};

module.exports = { createAuction, getAuctions, getAuctionById };
