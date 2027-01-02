const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { registerAuctionHandlers } = require("./auctionHandlers");
const allowedOrigins = require("../utils/allowedOrigins"); // 11a: localhost + Vercel

let io = null;

// Reads the token from the auth object (React) or the Authorization header (Postman)
const getTokenFromSocket = (socket) => {
  const fromAuth = socket.handshake.auth?.token;
  if (fromAuth) return fromAuth;

  const header = socket.handshake.headers?.authorization;
  if (header && header.startsWith("Bearer ")) return header.split(" ")[1];
  return null;
};

// Runs before every connection is accepted
const socketAuth = async (socket, next) => {
  const token = getTokenFromSocket(socket);

  // No token: allow as a guest
  if (!token) {
    socket.data.user = null;
    return next();
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select("name role isBlocked");
    if (!user) return next(new Error("User no longer exists"));
    if (user.isBlocked) return next(new Error("Your account has been blocked"));

    socket.data.user = {
      id: user._id.toString(),
      name: user.name,
      role: user.role,
    };
    next();
  } catch (error) {
    next(new Error("Invalid or expired token"));
  }
};

// Called once when the server starts

const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    //new Server(httpServer, {...}) attaches Socket.io to the same HTTP server Express uses
    cors: {
      //WebSocket connections from the browser are also checked for origin, so we allow only our React apps (local + deployed), the same list as Express's CORS
      origin: allowedOrigins, // 11a: was process.env.CLIENT_URL
      credentials: true,
    },
  });

  io.use(socketAuth);

  io.on("connection", (socket) => {
    //above line io.connection - runs each time a browser connects. socket represents that one user's connection. Each one has a unique socket.id.

    const user = socket.data.user;

    if (user) {
      // A personal room, so we can send messages to just this user
      socket.join(`user:${user.id}`);
      console.log(`Socket connected: ${user.name} (${user.role})`);
    } else {
      console.log(`Socket connected: guest ${socket.id}`);
    }

    registerAuctionHandlers(io, socket);

    socket.on("disconnect", (reason) => {
      //runs when that user closes the tab, loses internet, etc.
      console.log(
        `Socket disconnected: ${user ? user.name : "guest"} (${reason})`,
      );
    });
  });

  return io;
};

// Used anywhere else (e.g. controllers) to send events
const getIO = () => {
  if (!io) {
    throw new Error("Socket.io has not been initialized");
  }
  return io;
};

module.exports = { initSocket, getIO };

// Why initSocket and getIO instead of just exporting io?
// io can only be created after the HTTP server exists (when the app starts)
// Controllers like placeBid need io later, to send events. getIO() gives them the already-created instance.
// This pattern is called a singleton: one shared instance, created once, used everywhere
// If something calls getIO() too early, it throws a clear error instead of failing mysteriously

// socket.handshake

// The handshake is the first message when a socket connects. It carries the headers, the auth object, and query parameters, a bit like req in Express.
// ?. (optional chaining) keeps it safe if auth or headers is missing
