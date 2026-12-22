const Auction = require("../models/Auction");
const ApiError = require("../utils/ApiError");

const ALL_STATUSES = ["pending", "approved", "rejected", "live", "ended"];

// GET /api/admin/auctions?status=pending

const getAdminAuctions = async (req, res) => {
  const { status = "pending" } = req.query;

  if (typeof status !== "string" || !ALL_STATUSES.includes(status)) {
    throw new ApiError(
      400,
      `Status must be one of: ${ALL_STATUSES.join(", ")}`,
    );
  }

  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const [auctions, total] = await Promise.all([
    Auction.find({ status })
      .sort({ createdAt: 1 })
      .skip(skip)
      .limit(limit)
      .populate("seller", "name email"),
    Auction.countDocuments({ status }),
  ]);

  res.status(200).json({
    success: true,
    auctions,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
};

// PATCH /api/admin/auctions/:id/approve

const approveAuction = async (req, res) => {
  const auction = await Auction.findById(req.params.id);

  if (!auction) {
    throw new ApiError(404, "Auction not found");
  }

  if (auction.status !== "pending") {
    throw new ApiError(
      400,
      `Only pending auctions can be approved (this one is ${auction.status})`,
    );
  }

  if (auction.endTime <= new Date()) {
    throw new ApiError(
      400,
      "This auction has already passed its end time. Ask the seller to update it.",
    );
  }

  auction.status = "approved";
  auction.rejectionReason = undefined;
  await auction.save();

  res.status(200).json({ success: true, message: "Auction approved", auction });
};

// PATCH /api/admin/auctions/:id/reject

const rejectAuction = async (req, res) => {
  const auction = await Auction.findById(req.params.id);

  if (!auction) {
    throw new ApiError(404, "Auction not found");
  }

  if (!["pending", "approved"].includes(auction.status)) {
    throw new ApiError(400, `A ${auction.status} auction cannot be rejected`);
  }

  auction.status = "rejected";
  auction.rejectionReason = req.body.reason;
  await auction.save();

  res.status(200).json({ success: true, message: "Auction rejected", auction });
};

module.exports = { getAdminAuctions, approveAuction, rejectAuction };
