const mongoose = require("mongoose");
const Auction = require("../models/Auction");

const WATCHABLE_STATUSES = ["approved", "live", "ended"];

const roomName = (auctionId) => `auction:${auctionId}`;

// How many sockets are in a room right now
const getWatcherCount = (io, room) =>
  io.sockets.adapter.rooms.get(room)?.size || 0;

const sendWatcherCount = (io, auctionId, count) => {
  io.to(roomName(auctionId)).emit("auction:watchers", { auctionId, count });
};

const registerAuctionHandlers = (io, socket) => {
  // Client opened an auction page
  socket.on("auction:join", async (auctionId, ack) => {
    const reply = typeof ack === "function" ? ack : () => {};

    try {
      if (!mongoose.isValidObjectId(auctionId)) {
        return reply({ ok: false, message: "Invalid auction id" });
      }

      const auction = await Auction.findById(auctionId).select("status");
      if (!auction || !WATCHABLE_STATUSES.includes(auction.status)) {
        return reply({ ok: false, message: "Auction not found" });
      }

      const room = roomName(auctionId);
      socket.join(room);

      const count = getWatcherCount(io, room);
      sendWatcherCount(io, auctionId, count);

      reply({ ok: true, watchers: count });
    } catch (error) {
      console.error("auction:join failed:", error.message);
      reply({ ok: false, message: "Could not join auction" });
    }
  });

  // Client left an auction page
  socket.on("auction:leave", (auctionId) => {
    const room = roomName(auctionId);
    if (!socket.rooms.has(room)) return;

    socket.leave(room);
    sendWatcherCount(io, auctionId, getWatcherCount(io, room));
  });

  // Client closed the tab or lost connection: update every auction they were watching
  socket.on("disconnecting", () => {
    socket.rooms.forEach((room) => {
      if (room.startsWith("auction:")) {
        const auctionId = room.replace("auction:", "");
        // They're still counted during 'disconnecting', so subtract 1
        sendWatcherCount(io, auctionId, getWatcherCount(io, room) - 1);
      }
    });
  });
};

module.exports = { registerAuctionHandlers, roomName };
