import fs from "fs";
import path from "path"; // ✅ <-- this was missing

/**
 * Safely merge file chunks into one large file (supports 6GB+)
 * Handles missing chunks, locked files (Windows), and streaming errors.
 */
export function mergeChunks(fileId, originalName, totalChunks, UPLOAD_DIR) {
  return new Promise((resolve, reject) => {
    try {
      // ✅ Ensure required modules and paths exist
      if (!fileId || !originalName || !UPLOAD_DIR) {
        return reject(new Error("Missing required parameters for mergeChunks"));
      }

      const folder = path.join(UPLOAD_DIR, fileId);
      if (!fs.existsSync(folder)) {
        return reject(new Error(`Upload folder not found: ${folder}`));
      }

      const finalName = `merged-${Date.now()}-${originalName}`;
      const finalPath = path.join(folder, finalName);

      console.log(`🧩 Merging ${totalChunks} chunks into ${finalName}`);

      const writeStream = fs.createWriteStream(finalPath);
      let idx = 0;

      const appendNextChunk = () => {
        if (idx >= totalChunks) {
          writeStream.end(() => {
            console.log(`✅ Merge complete: ${finalName}`);
            resolve(finalName);
          });
          return;
        }

        const chunkPath = path.join(folder, `${idx}`);

        if (!fs.existsSync(chunkPath)) {
          writeStream.close();
          console.error(`❌ Missing chunk: ${chunkPath}`);
          return reject(new Error(`Missing chunk ${idx}`));
        }

        const readStream = fs.createReadStream(chunkPath);

        readStream.on("error", (err) => {
          console.error(`❌ Read error (chunk ${idx}):`, err.message);
          writeStream.close();
          reject(err);
        });

        writeStream.on("error", (err) => {
          console.error(`❌ Write error:`, err.message);
          readStream.destroy();
          reject(err);
        });

        readStream.on("end", () => {
          // 🧹 Try deleting chunk safely with retries
          let attempts = 0;
          const maxAttempts = 3;
          const retryDelete = () => {
            try {
              fs.unlinkSync(chunkPath);
            } catch (e) {
              if (e.code === "EBUSY" && attempts < maxAttempts) {
                attempts++;
                console.warn(`⚠️ Chunk ${idx} busy (retry ${attempts})...`);
                return setTimeout(retryDelete, 150);
              } else if (e.code !== "ENOENT") {
                console.warn(`⚠️ Failed to delete chunk ${idx}:`, e.message);
              }
            }
          };
          retryDelete();

          idx++;
          setImmediate(appendNextChunk);
        });

        // Append the chunk to final file
        readStream.pipe(writeStream, { end: false });
      };

      appendNextChunk();
    } catch (err) {
      console.error("❌ mergeChunks internal error:", err.message);
      reject(err);
    }
  });
}
