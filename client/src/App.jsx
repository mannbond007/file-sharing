import React from "react";
import ChunkUploader from "./components/ChunkUploader";
import FileList from "./components/FileList";
import { motion } from "framer-motion";

function App() {
  const scrollToFiles = () => {
    const section = document.getElementById("file-list-section");
    if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <div className="min-h-screen flex flex-col items-center bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-100 text-gray-800 relative overflow-hidden">

      {/* Animated Background Shapes */}
      <div className="absolute top-[-100px] left-[-100px] w-[500px] h-[300px] bg-blue-300 opacity-20 blur-[120px] rounded-full -z-10"></div>
      <div className="absolute bottom-[-100px] right-[-100px] w-[500px] h-[300px] bg-purple-300 opacity-20 blur-[120px] rounded-full -z-10"></div>


      {/* Upload Section */}
      <motion.section
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.8, delay: 0.2 }}
        className="mt-12 w-full max-w-3xl px-4 sm:px-6"
      >
        <div className="bg-white/70 backdrop-blur-lg shadow-xl rounded-3xl border border-white/40 p-6 sm:p-8 md:p-10 hover:shadow-2xl transition-shadow duration-300">
          <ChunkUploader />
        </div>
      </motion.section>

      {/* Floating Scroll Button */}
      <motion.button
        whileHover={{ scale: 1.05, y: -2 }}
        whileTap={{ scale: 0.95 }}
        onClick={scrollToFiles}
        className="fixed bottom-6 right-6 md:bottom-8 md:right-8 bg-gradient-to-r from-blue-600 to-indigo-600 
                   hover:from-indigo-700 hover:to-blue-700 text-white font-semibold py-3 px-6 md:px-8 
                   rounded-full shadow-lg transition-all duration-300 border border-white/20"
      >
        📥 View Files
      </motion.button>

      {/* File List Section */}
      <motion.section
        id="file-list-section"
        initial={{ opacity: 0, y: 60 }}
        whileInView={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        viewport={{ once: true }}
        className="mt-24 w-full max-w-6xl px-4 sm:px-8"
      >
        <FileList />
      </motion.section>

     
    </div>
  );
}

export default App;
