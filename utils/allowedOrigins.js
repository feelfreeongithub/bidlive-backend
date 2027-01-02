// CLIENT_URL="http://localhost:5173,https://bidlive.vercel.app" → array of origins
const allowedOrigins = (process.env.CLIENT_URL || "")
  .split(",")
  .map((url) => url.trim().replace(/\/$/, "")) // remove spaces and trailing "/"
  .filter(Boolean);

module.exports = allowedOrigins;
