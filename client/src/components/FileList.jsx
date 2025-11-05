import React, { useEffect, useState } from "react";
import axios from "axios";
import { motion } from "framer-motion";
import { Download, Loader2, User, FileText } from "lucide-react"; // modern icons

const API_BASE = "http://localhost:5000/api";

export default function FileList() {
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchFiles = async () => {
    try {
      const res = await axios.get(`${API_BASE}/files`);
      setFiles(res.data);
    } catch (err) {
      console.error("Failed to fetch files:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFiles();

    const refresh = () => fetchFiles();
    window.addEventListener("fileUploaded", refresh);
    return () => window.removeEventListener("fileUploaded", refresh);
  }, []);

  if (loading)
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <Loader2 className="animate-spin text-indigo-600 w-8 h-8 mb-3" />
        <p className="text-gray-600 font-medium">Loading files...</p>
      </div>
    );

  return (
    <div className="max-w-5xl mx-auto bg-white/70 backdrop-blur-xl shadow-2xl border border-white/40 rounded-3xl p-6 sm:p-10 transition-all duration-300">
      <h2 className="text-3xl font-bold text-center text-blue-700 mb-8">
        📁 Shared Files
      </h2>

      {files.length === 0 ? (
        <p className="text-gray-500 text-center text-lg">
          No files uploaded yet. Upload some to get started!
        </p>
      ) : (
        <div className="overflow-x-auto">
          {/* 🌐 Desktop Table View */}
          <table className="hidden md:table w-full text-left border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-blue-50 to-indigo-50 border-b text-blue-700 uppercase text-sm">
                <th className="p-4">File</th>
                <th className="p-4">Size</th>
                <th className="p-4 text-center">Uploader</th>
                <th className="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody>
              {files.map((f, index) => (
                <motion.tr
                  key={f._id || index}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: index * 0.05 }}
                  className="border-b hover:bg-blue-50/60 transition-all"
                >
                  <td className="p-4 flex items-center gap-3">
                    <FileText className="text-indigo-500 w-5 h-5" />
                    <span className="font-medium truncate max-w-[250px]">
                      {f.originalName}
                    </span>
                  </td>
                  <td className="p-4 text-gray-700">
                    {(f.size / (1024 * 1024)).toFixed(2)} MB
                  </td>
                  <td className="p-4 text-center flex items-center justify-center gap-2 text-gray-700">
                    <User className="w-4 h-4 text-gray-500" />
                    {f.uploader || "Guest"}
                  </td>
                  <td className="p-4 text-center">
                    {f.status === "completed" ? (
                      <a
                        href={`http://localhost:5000${f.downloadUrl}`}
                        download
                        className="inline-flex items-center gap-2 bg-gradient-to-r from-green-500 to-green-600 hover:from-green-600 hover:to-green-700 text-white font-semibold px-4 py-2 rounded-lg transition-all"
                      >
                        <Download className="w-4 h-4" />
                        Download
                      </a>
                    ) : (
                      <span className="text-gray-500 italic">Processing...</span>
                    )}
                  </td>
                </motion.tr>
              ))}
            </tbody>
          </table>

          {/* 📱 Mobile Card View */}
          <div className="flex flex-col gap-4 md:hidden">
            {files.map((f, index) => (
              <motion.div
                key={f._id || index}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
                className="bg-white/60 backdrop-blur-md border border-white/30 rounded-xl p-4 shadow-md hover:shadow-lg transition"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <FileText className="text-indigo-500 w-5 h-5" />
                    <h3 className="font-semibold text-gray-800 truncate max-w-[150px]">
                      {f.originalName}
                    </h3>
                  </div>
                  <span className="text-sm text-gray-500">
                    {(f.size / (1024 * 1024)).toFixed(2)} MB
                  </span>
                </div>
                <div className="flex justify-between items-center mt-3 text-sm">
                  <p className="flex items-center gap-2 text-gray-600">
                    <User className="w-4 h-4 text-gray-400" />
                    {f.uploader || "Guest"}
                  </p>
                  {f.status === "completed" ? (
                    <a
                      href={`http://localhost:5000${f.downloadUrl}`}
                      download
                      className="flex items-center gap-2 bg-green-500 hover:bg-green-600 text-white px-3 py-1.5 rounded-lg transition"
                    >
                      <Download className="w-4 h-4" /> Get
                    </a>
                  ) : (
                    <span className="text-gray-400 italic">Uploading...</span>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
