const Auction = require("../models/Auction");
const ApiError = require("../utils/ApiError");
const { uploadImages, deleteImages } = require("../utils/cloudinary");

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

module.exports = { createAuction };
