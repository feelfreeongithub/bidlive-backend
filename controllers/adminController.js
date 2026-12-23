const Auction = require("../models/Auction");
const User = require("../models/User");
const ApiError = require("../utils/ApiError");
const Bid = require("../models/Bid");

const ALL_STATUSES = ["pending", "approved", "rejected", "live", "ended"];
const USER_ROLES = ["bidder", "seller", "admin"];

// Makes user input safe to use inside a regular expression
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Turns [{ _id: 'live', count: 6 }, ...] into { pending: 0, live: 6, ..., total: 6 }
const toCountObject = (groups, keys) => {
  const result = {};
  keys.forEach((key) => {
    result[key] = 0;
  });

  groups.forEach((group) => {
    if (group._id in result) {
      result[group._id] = group.count;
    }
  });

  result.total = groups.reduce((sum, group) => sum + group.count, 0);
  return result;
};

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

// GET /api/admin/users?role=seller&search=amit&page=1

const getUsers = async (req, res) => {
  const { role, search, status } = req.query;
  const filter = {};

  if (typeof role === "string" && role) {
    if (!USER_ROLES.includes(role)) {
      throw new ApiError(400, `Role must be one of: ${USER_ROLES.join(", ")}`);
    }
    filter.role = role;
  }

  if (status === "blocked") filter.isBlocked = true;
  if (status === "active") filter.isBlocked = false;

  if (typeof search === "string" && search.trim()) {
    const pattern = new RegExp(escapeRegex(search.trim()), "i");
    filter.$or = [{ name: pattern }, { email: pattern }];
  }

  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 20, 1), 50);
  const skip = (page - 1) * limit;

  const [users, total] = await Promise.all([
    User.find(filter)
      .select("name email role isBlocked createdAt")
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    users,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
};

// PATCH /api/admin/users/:id/block  (toggles block/unblock)
const toggleBlockUser = async (req, res) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    throw new ApiError(404, "User not found");
  }

  if (user._id.equals(req.user._id)) {
    throw new ApiError(400, "You cannot block yourself");
  }

  if (user.role === "admin") {
    throw new ApiError(400, "Admins cannot be blocked");
  }

  user.isBlocked = !user.isBlocked;
  await user.save();

  res.status(200).json({
    success: true,
    message: user.isBlocked ? "User blocked" : "User unblocked",
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      isBlocked: user.isBlocked,
    },
  });
};

// GET /api/admin/stats
const getStats = async (req, res) => {
  const [auctionGroups, userGroups, blockedUsers, totalBids] =
    await Promise.all([
      Auction.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      User.countDocuments({ isBlocked: true }),
      Bid.countDocuments(),
    ]);

  const auctions = toCountObject(auctionGroups, ALL_STATUSES);
  const users = toCountObject(userGroups, USER_ROLES);
  users.blocked = blockedUsers;

  res.status(200).json({
    success: true,
    stats: { auctions, users, bids: { total: totalBids } },
  });
};

module.exports = {
  getAdminAuctions,
  approveAuction,
  rejectAuction,
  getUsers,
  toggleBlockUser,
  getStats,
};
