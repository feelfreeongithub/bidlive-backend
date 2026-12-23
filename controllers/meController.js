const getMyBids = async (req, res) => {
  const userId = req.user._id;

  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 12, 1), 50);
  const skip = (page - 1) * limit;

  const [result] = await Bid.aggregate([
    // 1. Only my bids
    { $match: { bidder: userId } },

    // 2. One row per auction
    {
      $group: {
        _id: "$auction",
        myHighestBid: { $max: "$amount" },
        myBidCount: { $sum: 1 },
        lastBidAt: { $max: "$createdAt" },
      },
    },

    // 3. Most recent activity first
    { $sort: { lastBidAt: -1 } },

    // 4. This page's items AND the total count, in one query
    {
      $facet: {
        items: [
          { $skip: skip },
          { $limit: limit },
          {
            $lookup: {
              from: "auctions",
              localField: "_id",
              foreignField: "_id",
              as: "auction",
            },
          },
          { $unwind: "$auction" },
          {
            $project: {
              _id: 0,
              myHighestBid: 1,
              myBidCount: 1,
              lastBidAt: 1,
              auction: {
                _id: "$auction._id",
                title: "$auction.title",
                image: { $arrayElemAt: ["$auction.images.url", 0] },
                currentPrice: "$auction.currentPrice",
                status: "$auction.status",
                endTime: "$auction.endTime",
                highestBidder: "$auction.highestBidder",
                winner: "$auction.winner",
              },
            },
          },
        ],
        total: [{ $count: "count" }],
      },
    },
  ]);

  const total = result.total[0]?.count || 0;

  // Work out my status for each auction
  const items = result.items.map((item) => {
    const { highestBidder, winner, ...auction } = item.auction;
    let myStatus;

    if (auction.status === "ended") {
      myStatus = winner && winner.equals(userId) ? "won" : "lost";
    } else {
      myStatus =
        highestBidder && highestBidder.equals(userId) ? "winning" : "outbid";
    }

    return { ...item, auction, myStatus };
  });

  res.status(200).json({
    success: true,
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
};

const getMyWins = async (req, res) => {
  const filter = { winner: req.user._id, status: "ended" };

  const page = Math.max(parseInt(req.query.page) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit) || 12, 1), 50);
  const skip = (page - 1) * limit;

  const [auctions, total] = await Promise.all([
    Auction.find(filter)
      .sort({ endTime: -1 })
      .skip(skip)
      .limit(limit)
      .select("title images currentPrice endTime seller")
      .populate("seller", "name email"),
    Auction.countDocuments(filter),
  ]);

  const items = auctions.map((auction) => ({
    auction: {
      _id: auction._id,
      title: auction.title,
      image: auction.images[0]?.url || null,
      endTime: auction.endTime,
    },
    finalPrice: auction.currentPrice,
    seller: auction.seller,
  }));

  res.status(200).json({
    success: true,
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
};

module.exports = { getMyBids, getMyWins };
