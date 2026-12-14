const express = require("express");
const app = express();

app.use(express.json()); // built-in middleware-> lets us read JSON from req.body

app.get("/api/health", (req, res) => {
  res.status(200).json({ message: "Welcome to the Bidlive API!" });
});

const PORT = process.env.PORT || 8000;

app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
