const { cloudinary } = require("../config/cloudinary");

// Upload one image (from Multer's memory buffer) to Cloudinary
const uploadImage = (buffer, folder = "bidlive/auctions") => {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: "image",
        transformation: [
          { width: 1200, height: 1200, crop: "limit" },
          { quality: "auto", fetch_format: "auto" },
        ],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve({ url: result.secure_url, publicId: result.public_id });
      },
    );

    stream.end(buffer);
  });
};

// Upload many images at the same time
const uploadImages = (files, folder) => {
  return Promise.all(files.map((file) => uploadImage(file.buffer, folder)));
};

// Delete one image by its publicId
const deleteImage = (publicId) => {
  return cloudinary.uploader.destroy(publicId);
};

// Delete many images
const deleteImages = (publicIds) => {
  return Promise.all(publicIds.map((id) => deleteImage(id)));
};

module.exports = { uploadImage, uploadImages, deleteImage, deleteImages };
