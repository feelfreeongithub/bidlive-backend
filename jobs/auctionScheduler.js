const cron = require("node-cron");
const Auction = require("../models/Auction");
const { getIO } = require("../sockets");
const { roomName } = require("../sockets/auctionHandlers");
const User = require("../models/User");

// Approved auctions whose start time has arrived → live
const startDueAuctions = async () => {
  const now = new Date();

  const due = await Auction.find({
    status: "approved",
    startTime: { $lte: now },
    endTime: { $gt: now },
  }).select("_id title");

  for (const auction of due) {
    // Atomic: only switch it if it's STILL approved
    const updated = await Auction.findOneAndUpdate(
      { _id: auction._id, status: "approved" },
      { $set: { status: "live" } },
      { new: true },
    );

    if (!updated) continue; // someone else already changed it

    console.log(`Auction started: ${updated.title}`);

    try {
      getIO().to(roomName(updated._id.toString())).emit("auction:started", {
        auctionId: updated._id,
        status: "live",
        endTime: updated.endTime,
      });
    } catch (error) {
      console.error("Socket emit failed:", error.message);
    }
  }
};

// Live (or never-started approved) auctions whose end time has passed → ended
const endDueAuctions = async () => {
  const now = new Date();

  const due = await Auction.find({
    status: { $in: ["live", "approved"] },
    endTime: { $lte: now },
  }).select("_id title seller highestBidder currentPrice");

  for (const auction of due) {
    // After endTime, no new bids can be accepted, so highestBidder can't change anymore
    const updated = await Auction.findOneAndUpdate(
      { _id: auction._id, status: { $in: ["live", "approved"] } },
      { $set: { status: "ended", winner: auction.highestBidder || null } },
      { new: true },
    );

    if (!updated) continue;

    const winnerUser = updated.winner
      ? await User.findById(updated.winner).select("name")
      : null;

    console.log(
      `Auction ended: ${updated.title} → ${winnerUser ? `won by ${winnerUser.name} for ₹${updated.currentPrice}` : "no bids"}`,
    );

    try {
      const io = getIO();
      const auctionId = updated._id.toString();

      // 1. Everyone watching the auction
      io.to(roomName(auctionId)).emit("auction:ended", {
        auctionId,
        winner: winnerUser
          ? { id: winnerUser._id, name: winnerUser.name }
          : null,
        finalPrice: winnerUser ? updated.currentPrice : null,
      });

      // 2. The winner
      if (winnerUser) {
        io.to(`user:${winnerUser._id}`).emit("notify:won", {
          auctionId,
          auctionTitle: updated.title,
          finalPrice: updated.currentPrice,
          message: `Congratulations! You won "${updated.title}" for ₹${updated.currentPrice}`,
        });
      }

      // 3. The seller
      io.to(`user:${updated.seller}`).emit("notify:auction-ended", {
        auctionId,
        auctionTitle: updated.title,
        sold: Boolean(winnerUser),
        finalPrice: winnerUser ? updated.currentPrice : null,
        message: winnerUser
          ? `Your item "${updated.title}" sold for ₹${updated.currentPrice}`
          : `Your auction "${updated.title}" ended with no bids`,
      });
    } catch (error) {
      console.error("Socket emit failed:", error.message);
    }
  }
};

// Stops two runs from overlapping if one is slow
let isRunning = false;

const runScheduler = async () => {
  if (isRunning) return;
  isRunning = true;

  try {
    await startDueAuctions();
    await endDueAuctions();
  } catch (error) {
    console.error("Scheduler error:", error.message);
  } finally {
    isRunning = false;
  }
};
const startScheduler = () => {
  // Run once immediately, then every minute
  runScheduler();
  cron.schedule("* * * * *", runScheduler);
  console.log("Auction scheduler started (runs every minute)");
};

module.exports = { startScheduler };

// The cron pattern '* * * * *'
// Five positions: minute, hour, day of month, month, day of week. A * means "every".

// * * * * *    runs every minute
// */5 * * * *  every 5 minutes
// 0 * * * *	at the start of every hour
// 0 9 * * *	every day at 9:00
// Every minute is a good balance for us: auctions start at most about a minute late, and the database query is tiny.

// The query:

// status: 'approved' + startTime <= now: approved, and its start time has arrived
// endTime > now: don't start auctions that are already over. If the server was off for a while, an auction could have missed its whole time window. We'll deal with those in 12b.
// .select('_id title'): we only need these two fields here
