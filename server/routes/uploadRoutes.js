import express from "express";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";
import {
  initUpload,
  uploadChunk,
  getStatus,
  mergeEndpoint,
  downloadFile,
  listFiles, // ✅ new import
} from "../controllers/uploadController.js";

const router = express.Router();

// -------------------------------
// 1️⃣  Configure Multer (Temporary Storage)
// -------------------------------
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEMP_DIR = process.env.TEMP_DIR || path.resolve(process.cwd(), "temp");

// ✅ Ensure TEMP_DIR exists before using
import fs from "fs";
if (!fs.existsSync(TEMP_DIR)) {
  fs.mkdirSync(TEMP_DIR, { recursive: true });
}

const upload = multer({
  dest: TEMP_DIR,
  limits: {
    fileSize: Number(process.env.CHUNK_SIZE_BYTES) || 10 * 1024 * 1024, // default: 10MB per chunk
  },
  fileFilter: (req, file, cb) => {
    // Optional: restrict types (e.g., video, zip, pdf)
    const allowedTypes = [
      "application/zip",
      "application/x-zip-compressed",
      "video/mp4",
      "video/mkv",
      "application/pdf",
      "image/jpeg",
      "image/png",
      "text/plain",
    ];
    if (allowedTypes.includes(file.mimetype) || !process.env.STRICT_FILE_TYPES) {
      cb(null, true);
    } else {
      cb(new Error("❌ File type not allowed"));
    }
  },
});

// -------------------------------
// 2️⃣  Define Routes
// -------------------------------

// Initialize a new upload session
router.post("/init", express.json(), initUpload);

// Upload a single chunk
router.post("/upload-chunk", upload.single("chunk"), uploadChunk);

// Check upload progress
router.get("/upload-status/:fileId", getStatus);

// Manually trigger merge (if needed)
router.post("/merge", express.json(), mergeEndpoint);

// Download a fully merged file
router.get("/download/:fileId", downloadFile);

// List all uploaded files (for frontend file list)
router.get("/files", listFiles);

// -------------------------------
// 3️⃣  Export Router
// -------------------------------
export default router;
