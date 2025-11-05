import mongoose from "mongoose";

const FileSchema = new mongoose.Schema({
  fileId: { type: String, required: true, unique: true },
  originalName: { type: String, required: true },
  size: { type: Number, required: true },
  mimeType: String,
  uploader: String,
  totalChunks: { type: Number, required: true },
  receivedChunks: { type: [Number], default: [] },
  status: { type: String, enum: ["uploading","merging","completed","error"], default: "uploading" },
  createdAt: { type: Date, default: Date.now },
  finishedAt: Date,
  downloadUrl: String
});

export default mongoose.models.File || mongoose.model("File", FileSchema);
