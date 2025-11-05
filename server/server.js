import dotenv from "dotenv";
dotenv.config();

import express from "express";
import http from "http";
import { Server as IOServer } from "socket.io";
import mongoose from "mongoose";
import cors from "cors";
import uploadRoutes from "./routes/uploadRoutes.js";
import fs from "fs";
import path from "path";

const app = express();
const server = http.createServer(app);
const io = new IOServer(server, { cors: { origin: process.env.CORS_ORIGIN || "*" } });

app.use(cors({ origin: process.env.CORS_ORIGIN || "*" }));
app.use(express.json());

// Ensure upload and temp dirs exist
const UPLOAD_DIR = path.resolve(process.env.UPLOAD_DIR || "./uploads");
const TEMP_DIR = path.resolve(process.env.TEMP_DIR || "./temp");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
if (!fs.existsSync(TEMP_DIR)) fs.mkdirSync(TEMP_DIR, { recursive: true });

// Attach socket io to req so controllers can emit (optional)
app.use((req, res, next) => { req.io = io; next(); });

// mount routes
app.use("/api", uploadRoutes);

// serve merged files (final download)
app.use("/uploads", express.static(UPLOAD_DIR));

// Connect MongoDB
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/filelink";
mongoose.connect(MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(()=> console.log("✅ MongoDB connected"))
  .catch(err => { console.error("Mongo connect error:", err); process.exit(1); });

// socket handlers (simple)
io.on("connection", (socket) => {
  console.log("Socket connected:", socket.id);
  socket.on("disconnect", () => console.log("Socket disconnected:", socket.id));
});

// start server
const PORT = process.env.PORT || 5000;
server.listen(PORT, () => console.log(`🚀 Server running on http://localhost:${PORT}`));
