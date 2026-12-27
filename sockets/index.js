const { Server } = require("socket.io");

let io = null;

// Called once when the server starts

const initSocket = (httpServer) => {
  io = new Server(httpServer, {  //new Server(httpServer, {...}) attaches Socket.io to the same HTTP server Express uses
    cors: {                       //WebSocket connections from the browser are also checked for origin, so we allow only the React app, the same as Express's CORS
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
  });

  io.on("connection", (socket) => {          //runs each time a browser connects. socket represents that one user's connection. Each one has a unique socket.id.
    console.log(`Socket connected: ${socket.id}`);

    socket.on("disconnect", (reason) => {       //runs when that user closes the tab, loses internet, etc.
      console.log(`Socket disconnected: ${socket.id} (${reason})`);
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