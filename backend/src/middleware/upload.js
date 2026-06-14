const multer = require("multer");

const {
  CloudinaryStorage,
} = require("multer-storage-cloudinary");

const cloudinary =
  require("../config/cloudinary");

// =======================================
// CLOUDINARY STORAGE
// =======================================
const storage = new CloudinaryStorage({
  cloudinary,

  params: async (req, file) => {
    let resourceType = "image";

    // VIDEO
    if (
      file.mimetype.startsWith("video/")
    ) {
      resourceType = "video";
    }

    // PDF
    else if (
      file.mimetype ===
      "application/pdf"
    ) {
      resourceType = "raw";
    }

    return {
      folder: "car-dealership",

      resource_type: resourceType,

      type: "upload",
      access_mode: "public",

      public_id: `${Date.now()}-${file.originalname.replace(
        /\s+/g,
        "-"
      )}`,
    };
  },
});

// =======================================
// MULTER CONFIG
// =======================================
const upload = multer({
  storage,

  limits: {
    // 20MB
    fileSize: 20 * 1024 * 1024,

    // max files
    files: 20,
  },

  fileFilter: (
    req,
    file,
    cb
  ) => {
    console.log(
      "📤 UPLOAD FILE =>",
      file.originalname,
      "|",
      file.mimetype
    );

    const isImage =
      file.mimetype.startsWith(
        "image/"
      );

    const isVideo =
      file.mimetype.startsWith(
        "video/"
      );

    const isPdf =
      file.mimetype ===
      "application/pdf";

    if (
      isImage ||
      isVideo ||
      isPdf
    ) {
      return cb(null, true);
    }

    console.log(
      "❌ BLOCKED FILE TYPE =>",
      file.mimetype
    );

    return cb(
      new Error(
        `Unsupported file type: ${file.mimetype}`
      ),
      false
    );
  },
});

module.exports = upload;