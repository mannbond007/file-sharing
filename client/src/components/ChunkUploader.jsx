import React, { useState } from "react";
import axios from "axios";
import { v4 as uuidv4 } from "uuid";

const API_BASE = "http://localhost:5000/api";
const CHUNK_SIZE = 5 * 1024 * 1024; // 5 MB

export default function ChunkUploader() {
  const [file, setFile] = useState(null);
  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState("");
  const [downloadUrl, setDownloadUrl] = useState("");
  const [uploading, setUploading] = useState(false);

  const handleFileChange = (e) => {
    setFile(e.target.files[0]);
    setProgress(0);
    setStatus("");
    setDownloadUrl("");
  };

  const uploadFile = async () => {
    if (!file) return alert("Please select a file first.");

    // ✅ Enforce 6 GB limit
    if (file.size > 6 * 1024 * 1024 * 1024) {
      alert("File too large! Maximum allowed size is 6 GB.");
      return;
    }

    const fileId = uuidv4();
    const totalChunks = Math.ceil(file.size / CHUNK_SIZE);

    setUploading(true);
    setStatus("🚀 Initializing upload...");

    try {
      await axios.post(`${API_BASE}/init`, {
        fileId,
        originalName: file.name,
        size: file.size,
        totalChunks,
        mimeType: file.type,
        uploader: "guest",
      });

      setStatus("📤 Uploading chunks...");

      for (let i = 0; i < totalChunks; i++) {
        const start = i * CHUNK_SIZE;
        const end = Math.min(file.size, start + CHUNK_SIZE);
        const chunk = file.slice(start, end);

        const formData = new FormData();
        formData.append("chunk", chunk);
        formData.append("fileId", fileId);
        formData.append("chunkIndex", i);

        await axios.post(`${API_BASE}/upload-chunk`, formData, {
          onUploadProgress: (event) => {
            const totalUploaded =
              ((i * CHUNK_SIZE + event.loaded) / file.size) * 100;
            setProgress(totalUploaded.toFixed(2));
          },
        });
      }

      setStatus("🧩 Merging uploaded chunks...");
      const mergeRes = await axios.post(`${API_BASE}/merge`, { fileId });

      setStatus("✅ Upload complete!");
      setDownloadUrl(`http://localhost:5000${mergeRes.data.downloadUrl}`);
    } catch (error) {
      console.error("Upload failed:", error);
      setStatus("❌ Upload failed. Please try again.");
    } finally {
      // ✅ Reset everything
      setUploading(false);
      setFile(null);
      document.getElementById("fileInput").value = ""; // clears the file input
      // Optional auto-reset after 10 seconds
      setTimeout(() => {
        setProgress(0);
        setStatus("");
        setDownloadUrl("");
      }, 10000);
    }
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-100 p-4">
      <div className="w-full max-w-lg bg-white shadow-2xl rounded-3xl p-8 transition-transform transform hover:scale-[1.01] duration-300">
        <h1 className="text-3xl md:text-4xl font-bold text-center text-blue-700 mb-8">
          Upload <span className="text-indigo-500">File</span>
        </h1>

        {/* File Input Section */}
        <div className="border-2 border-dashed border-blue-400 rounded-xl p-6 text-center bg-blue-50 hover:bg-blue-100 transition cursor-pointer">
          <input
            type="file"
            id="fileInput"
            onChange={handleFileChange}
            className="hidden"
          />
          <label
            htmlFor="fileInput"
            className="block text-blue-700 font-semibold cursor-pointer"
          >
            {file ? (
              <span>
                📁 {file.name} <br />
                <span className="text-gray-500 text-sm">
                  {(file.size / (1024 * 1024)).toFixed(2)} MB
                </span>
              </span>
            ) : (
              "Click here or drag a file to upload"
            )}
          </label>
        </div>

        {/* Upload Button */}
        <button
          onClick={uploadFile}
          disabled={!file || uploading}
          className={`mt-6 w-full py-3 text-white font-semibold rounded-xl shadow-md transition ${
            uploading
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-700 active:scale-95"
          }`}
        >
          {uploading ? "Uploading..." : "Start Upload"}
        </button>

        {/* Progress Bar */}
        {progress > 0 && (
          <div className="mt-6 w-full bg-gray-200 rounded-full h-4 overflow-hidden">
            <div
              className="bg-gradient-to-r from-green-400 to-green-600 h-4 rounded-full transition-all duration-500 ease-in-out"
              style={{ width: `${progress}%` }}
            ></div>
          </div>
        )}

        {/* Status Display */}
        {status && (
          <p className="mt-4 text-center text-gray-700 font-medium animate-pulse">
            {status}
          </p>
        )}

        {/* Download Link */}
        {downloadUrl && (
          <div className="mt-6 flex flex-col items-center">
            <a
              href={downloadUrl}
              download
              className="bg-green-500 hover:bg-green-600 text-white px-6 py-2 rounded-lg shadow-lg transition duration-300"
            >
              ✅ Download File
            </a>
            <p className="mt-2 text-gray-500 text-sm">
              Share this link with your friend!
            </p>
          </div>
        )}
      </div>

     
    </div>
  );
}
