import fs from "fs";
import path from "path";
import FileModel from "../models/File.js";
import { mergeChunks } from "../utils/mergeChunks.js";

const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./uploads");

/**
 * Safely move file from temp to upload folder (Windows-safe)
 */
function moveFileSafe(src, dest) {
  fs.copyFileSync(src, dest); // copy file contents
  fs.unlinkSync(src); // delete temp file
}

/**
 * Initialize an upload session
 */
export async function initUpload(req, res) {
  try {
    const { fileId, originalName, size, totalChunks, mimeType, uploader } = req.body;
    if (!fileId) return res.status(400).json({ error: "fileId required" });

    const MAX_SIZE = 6 * 1024 * 1024 * 1024; // 6 GB
    if (size > MAX_SIZE) {
      return res.status(400).json({ error: "File exceeds max size limit (6GB)" });
    }

    const existing = await FileModel.findOne({ fileId });
    if (existing) return res.json(existing);

    const doc = await FileModel.create({
      fileId,
      originalName,
      size,
      totalChunks,
      mimeType,
      uploader,
      status: "uploading",
    });

    const folder = path.join(UPLOAD_DIR, fileId);
    if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });

    return res.json(doc);
  } catch (err) {
    console.error("❌ initUpload error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
}

/**
 * Handle chunk upload
 */
export async function uploadChunk(req, res) {
  try {
    const { fileId, chunkIndex } = req.body;
    if (!fileId || chunkIndex === undefined) {
      if (req.file?.path) fs.unlinkSync(req.file.path);
      return res.status(400).json({ error: "fileId and chunkIndex required" });
    }

    const idx = Number(chunkIndex);
    const folder = path.join(UPLOAD_DIR, fileId);
    if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });

    const destPath = path.join(folder, String(idx));

    // ✅ Windows-safe file move (prevents EBUSY)
    try {
      moveFileSafe(req.file.path, destPath);
    } catch (err) {
      console.error("❌ moveFileSafe error:", err.message);
      return res.status(500).json({ error: "Failed to move chunk", details: err.message });
    }

    await FileModel.updateOne(
      { fileId },
      { $addToSet: { receivedChunks: idx } },
      { upsert: true }
    );

    const doc = await FileModel.findOne({ fileId });

    // ✅ Trigger merge if all chunks uploaded
    if (
      doc &&
      doc.receivedChunks.length === doc.totalChunks &&
      !["merging", "completed"].includes(doc.status)
    ) {
      doc.status = "merging";
      await doc.save();

      mergeChunks(fileId, doc.originalName, doc.totalChunks, UPLOAD_DIR)
        .then(async (finalName) => {
          doc.status = "completed";
          doc.finishedAt = new Date();
          doc.downloadUrl = `/api/download/${fileId}`;
          await doc.save();

          cleanupChunks(fileId, finalName);

          req.io?.emit("file-ready", {
            fileId,
            originalName: doc.originalName,
            url: doc.downloadUrl,
            uploader: doc.uploader,
          });

          console.log(`✅ Merge completed for ${doc.originalName}`);
        })
        .catch(async (err) => {
          console.error("❌ merge error:", err);
          doc.status = "error";
          await doc.save();
        });
    }

    return res.json({ ok: true, chunkIndex: idx });
  } catch (err) {
    console.error("❌ uploadChunk error:", err);
    res.status(500).json({ error: "Chunk upload failed" });
  }
}

/**
 * Get upload status
 */
export async function getStatus(req, res) {
  try {
    const { fileId } = req.params;
    const doc = await FileModel.findOne({ fileId });
    if (!doc) return res.status(404).json({ error: "File not found" });

    res.json({
      status: doc.status,
      receivedChunks: doc.receivedChunks,
      totalChunks: doc.totalChunks,
      downloadUrl: doc.downloadUrl,
    });
  } catch (err) {
    console.error("❌ getStatus error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
}

/**
 * Manually trigger merge
 */
export async function mergeEndpoint(req, res) {
  try {
    const { fileId } = req.body;
    if (!fileId) return res.status(400).json({ error: "fileId required" });

    const doc = await FileModel.findOne({ fileId });
    if (!doc) return res.status(404).json({ error: "File not found" });

    if (doc.status === "completed") {
      return res.json({ ok: true, downloadUrl: doc.downloadUrl });
    }

    doc.status = "merging";
    await doc.save();

    const finalName = await mergeChunks(fileId, doc.originalName, doc.totalChunks, UPLOAD_DIR);

    doc.status = "completed";
    doc.finishedAt = new Date();
    doc.downloadUrl = `/api/download/${fileId}`;
    await doc.save();

    cleanupChunks(fileId, finalName);

    req.io?.emit("file-ready", {
      fileId,
      originalName: doc.originalName,
      url: doc.downloadUrl,
      uploader: doc.uploader,
    });

    res.json({ ok: true, downloadUrl: doc.downloadUrl });
  } catch (err) {
    console.error("❌ mergeEndpoint error:", err);
    res.status(500).json({ error: "Merge failed" });
  }
}

/**
 * Download completed file
 */
export async function downloadFile(req, res) {
  try {
    const { fileId } = req.params;
    const doc = await FileModel.findOne({ fileId });

    if (!doc || doc.status !== "completed") {
      return res.status(404).json({ error: "File not found or not ready" });
    }

    const folder = path.join(UPLOAD_DIR, fileId);
    const files = fs.readdirSync(folder).filter((f) => f.startsWith("merged-"));
    if (!files.length) {
      return res.status(404).json({ error: "Merged file missing" });
    }

    const finalPath = path.join(folder, files[0]);

    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${encodeURIComponent(doc.originalName)}"`
    );
    res.setHeader("Content-Type", doc.mimeType || "application/octet-stream");

    const stream = fs.createReadStream(finalPath);
    stream.pipe(res);
  } catch (err) {
    console.error("❌ downloadFile error:", err);
    res.status(500).json({ error: "Download failed" });
  }
}

/**
 * List all uploaded files
 */
export async function listFiles(req, res) {
  try {
    const files = await FileModel.find().sort({ createdAt: -1 });
    res.json(files);
  } catch (err) {
    console.error("❌ listFiles error:", err);
    res.status(500).json({ error: "Failed to list files" });
  }
}

/**
 * Cleanup temporary chunks
 */
function cleanupChunks(fileId, finalFile) {
  try {
    const folder = path.join(UPLOAD_DIR, fileId);
    const files = fs.readdirSync(folder);
    for (const file of files) {
      if (file !== finalFile && !file.startsWith("merged-")) {
        fs.unlinkSync(path.join(folder, file));
      }
    }
    console.log(`🧹 Cleaned up chunks for ${fileId}`);
  } catch (err) {
    console.warn(`⚠️ Cleanup failed for ${fileId}:`, err.message);
  }
}
