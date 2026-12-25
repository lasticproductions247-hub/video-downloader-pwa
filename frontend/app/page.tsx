'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Download, 
  Film, 
  Play, 
  CheckCircle, 
  XCircle, 
  Loader2, 
  Settings, 
  History, 
  Home as HomeIcon,
  Zap,
  Clock,
  HardDrive,
  Share2,
  Layers,
  Sparkles
} from 'lucide-react';
import { getVideoInfo, startDownload, startBatchDownload, getDownloadStatus, downloadFile, connectWebSocket, type VideoInfo, type DownloadProgress } from '@/lib/api';

export default function VideoDownloader() {
  const [url, setUrl] = useState('');
  const [videoInfo, setVideoInfo] = useState<VideoInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [quality, setQuality] = useState('1080p');
  const [format, setFormat] = useState('mp4');
  const [audioOnly, setAudioOnly] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgress | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [batchUrls, setBatchUrls] = useState('');
  const [showBatch, setShowBatch] = useState(false);
  const [error, setError] = useState('');
  const [isFetchingInfo, setIsFetchingInfo] = useState(false);

  const handleFetchInfo = async () => {
    if (!url) return;
    setIsFetchingInfo(true);
    setError('');
    try {
      const info = await getVideoInfo(url);
      setVideoInfo(info);
    } catch (err) {
      setError('Failed to fetch video info. Please check the URL.');
      setVideoInfo(null);
    } finally {
      setIsFetchingInfo(false);
    }
  };

  const handleDownload = async () => {
    if (!url || !videoInfo) return;
    setLoading(true);
    setError('');
    try {
      const result = await startDownload({
        url,
        quality: quality as any,
        format: format as any,
        audio_only: audioOnly,
      });
      setJobId(result.job_id);
      connectWebSocketForProgress(result.job_id);
    } catch (err) {
      setError('Failed to start download.');
    } finally {
      setLoading(false);
    }
  };

  const handleBatchDownload = async () => {
    const urls = batchUrls.split('\n').filter(u => u.trim());
    if (urls.length === 0) return;
    setLoading(true);
    setError('');
    try {
      await startBatchDownload(urls, {
        quality: quality as any,
        format: format as any,
        audio_only: audioOnly,
      });
      setBatchUrls('');
      alert('Batch download started!');
    } catch (err) {
      setError('Failed to start batch download.');
    } finally {
      setLoading(false);
    }
  };

  const connectWebSocketForProgress = (id: string) => {
    const ws = connectWebSocket(id);
    ws.onmessage = (event) => {
      const progress = JSON.parse(event.data);
      setDownloadProgress(progress);
    };
    ws.onerror = () => {
      setError('WebSocket connection error');
    };
    return () => ws.close();
  };

  useEffect(() => {
    if (jobId && downloadProgress?.status !== 'completed' && downloadProgress?.status !== 'failed') {
      const interval = setInterval(async () => {
        try {
          const status = await getDownloadStatus(jobId);
          setDownloadProgress(status);
        } catch (err) {
          console.error('Failed to fetch status');
        }
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [jobId, downloadProgress?.status]);

  const handleDownloadFile = () => {
    if (jobId) {
      window.open(downloadFile(jobId), '_blank');
    }
  };

  // Auto-fetch info when URL is pasted
  useEffect(() => {
    const timer = setTimeout(() => {
      if (url && url.includes('http') && !videoInfo && !isFetchingInfo) {
        handleFetchInfo();
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [url, videoInfo, isFetchingInfo]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-900 via-purple-900 to-pink-800 dark:from-gray-950 dark:via-indigo-950 dark:to-purple-950 relative overflow-hidden">
      {/* Animated background particles */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            rotate: [0, 90, 0],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            ease: "linear"
          }}
          className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-br from-purple-500/20 to-pink-500/20 rounded-full blur-3xl"
        />
        <motion.div
          animate={{
            scale: [1.2, 1, 1.2],
            rotate: [90, 0, 90],
          }}
          transition={{
            duration: 25,
            repeat: Infinity,
            ease: "linear"
          }}
          className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-tl from-blue-500/20 to-cyan-500/20 rounded-full blur-3xl"
        />
      </div>

      <div className="container mx-auto px-4 py-8 max-w-5xl relative z-10">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
            className="inline-block mb-4"
          >
            <Sparkles className="w-16 h-16 text-purple-400" />
          </motion.div>
          <h1 className="text-5xl md:text-7xl font-bold bg-gradient-to-r from-purple-400 via-pink-400 to-cyan-400 bg-clip-text text-transparent mb-4">
            Video Downloader
          </h1>
          <p className="text-gray-300 text-lg md:text-xl">
            Download from any platform • Any quality • Any format
          </p>
        </motion.div>

        {/* Main Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white/10 backdrop-blur-xl rounded-3xl p-8 md:p-12 shadow-2xl border border-white/20"
        >
          {/* URL Input */}
          <div className="mb-8">
            <label className="block text-white text-sm font-semibold mb-3 flex items-center gap-2">
              <Share2 className="w-4 h-4" />
              Video URL
            </label>
            <div className="flex gap-3">
              <div className="flex-1 relative">
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="Paste your video URL here..."
                  className="w-full px-6 py-4 rounded-2xl bg-white/10 dark:bg-gray-800/50 text-white placeholder-gray-400 border border-white/20 focus:outline-none focus:ring-4 focus:ring-purple-500/50 focus:border-purple-400 transition-all text-lg"
                />
                {isFetchingInfo && (
                  <motion.div
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    className="absolute right-4 top-1/2 -translate-y-1/2"
                  >
                    <Loader2 className="w-6 h-6 text-purple-400" />
                  </motion.div>
                )}
              </div>
              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={handleFetchInfo}
                disabled={loading || !url}
                className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 text-white rounded-2xl font-bold text-lg transition-all shadow-lg shadow-purple-500/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
              >
                {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Film className="w-5 h-5" />}
                <span>{loading ? 'Loading...' : 'Fetch'}</span>
              </motion.button>
            </div>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-2xl text-red-200 flex items-center gap-3"
              >
                <XCircle className="w-5 h-5 flex-shrink-0" />
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Video Info Card */}
          <AnimatePresence>
            {videoInfo && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="mb-8 p-6 bg-gradient-to-br from-white/10 to-white/5 rounded-2xl border border-white/10"
              >
                <div className="flex flex-col md:flex-row gap-6">
                  <motion.div
                    whileHover={{ scale: 1.05 }}
                    className="relative group"
                  >
                    {videoInfo.thumbnail && (
                      <>
                        <img
                          src={videoInfo.thumbnail}
                          alt={videoInfo.title}
                          className="w-full md:w-64 h-40 object-cover rounded-2xl shadow-2xl"
                        />
                        <div className="absolute inset-0 bg-black/40 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                          <Play className="w-12 h-12 text-white" />
                        </div>
                      </>
                    )}
                  </motion.div>
                  <div className="flex-1">
                    <h3 className="text-2xl font-bold text-white mb-3 line-clamp-2">{videoInfo.title}</h3>
                    {videoInfo.uploader && (
                      <p className="text-gray-300 text-sm mb-2 flex items-center gap-2">
                        <Film className="w-4 h-4" />
                        {videoInfo.uploader}
                      </p>
                    )}
                    {videoInfo.duration && (
                      <p className="text-gray-300 text-sm mb-3 flex items-center gap-2">
                        <Clock className="w-4 h-4" />
                        {Math.floor(videoInfo.duration / 60)}:{(videoInfo.duration % 60).toString().padStart(2, '0')}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {videoInfo.available_qualities.slice(0, 4).map((q) => (
                        <span key={q} className="px-3 py-1 bg-purple-500/30 text-purple-200 rounded-full text-xs font-medium">
                          {q}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Options Grid */}
          <AnimatePresence>
            {videoInfo && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mb-8 grid grid-cols-1 md:grid-cols-3 gap-6"
              >
                <div>
                  <label className="block text-white text-sm font-semibold mb-3 flex items-center gap-2">
                    <Zap className="w-4 h-4" />
                    Quality
                  </label>
                  <motion.select
                    whileFocus={{ scale: 1.02 }}
                    value={quality}
                    onChange={(e) => setQuality(e.target.value)}
                    className="w-full px-5 py-4 rounded-2xl bg-white/10 dark:bg-gray-800/50 text-white border border-white/20 focus:outline-none focus:ring-4 focus:ring-purple-500/50 transition-all cursor-pointer appearance-none"
                  >
                    <option value="worst">Lowest</option>
                    <option value="360p">360p</option>
                    <option value="720p">720p HD</option>
                    <option value="1080p">1080p Full HD</option>
                    <option value="best">Best Available</option>
                  </motion.select>
                </div>
                <div>
                  <label className="block text-white text-sm font-semibold mb-3 flex items-center gap-2">
                    <HardDrive className="w-4 h-4" />
                    Format
                  </label>
                  <motion.select
                    whileFocus={{ scale: 1.02 }}
                    value={format}
                    onChange={(e) => setFormat(e.target.value)}
                    className="w-full px-5 py-4 rounded-2xl bg-white/10 dark:bg-gray-800/50 text-white border border-white/20 focus:outline-none focus:ring-4 focus:ring-purple-500/50 transition-all cursor-pointer appearance-none"
                  >
                    <option value="mp4">MP4 Video</option>
                    <option value="mp3">MP3 Audio</option>
                    <option value="webm">WebM</option>
                    <option value="mkv">MKV</option>
                  </motion.select>
                </div>
                <div className="flex items-center">
                  <motion.label
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex items-center gap-3 text-white font-semibold cursor-pointer p-4 rounded-2xl bg-white/5 hover:bg-white/10 transition-all border border-white/10 w-full"
                  >
                    <div className="relative">
                      <input
                        type="checkbox"
                        checked={audioOnly}
                        onChange={(e) => setAudioOnly(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-6 h-6 rounded-lg bg-white/20 peer-checked:bg-gradient-to-r peer-checked:from-purple-500 peer-checked:to-pink-500 transition-all flex items-center justify-center">
                        {audioOnly && <CheckCircle className="w-4 h-4 text-white" />}
                      </div>
                    </div>
                    <span>Audio Only</span>
                  </motion.label>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Download Button */}
          <AnimatePresence>
            {videoInfo && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
              >
                <motion.button
                  whileHover={{ scale: 1.02, boxShadow: "0 0 40px rgba(168, 85, 247, 0.5)" }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleDownload}
                  disabled={loading}
                  className="w-full py-5 bg-gradient-to-r from-purple-600 via-pink-600 to-cyan-600 hover:from-purple-700 hover:via-pink-700 hover:to-cyan-700 text-white rounded-2xl font-bold text-xl transition-all shadow-2xl shadow-purple-500/30 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none flex items-center justify-center gap-3"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-6 h-6 animate-spin" />
                      Starting Download...
                    </>
                  ) : (
                    <>
                      <Download className="w-6 h-6" />
                      Download Video
                    </>
                  )}
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Batch Download Toggle */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mt-8"
          >
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => setShowBatch(!showBatch)}
              className="text-white/70 hover:text-white text-sm font-medium flex items-center gap-2 transition-colors"
            >
              <Layers className="w-4 h-4" />
              {showBatch ? 'Hide' : 'Show'} Batch Download
            </motion.button>
          </motion.div>

          <AnimatePresence>
            {showBatch && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="mt-6"
              >
                <label className="block text-white text-sm font-semibold mb-3 flex items-center gap-2">
                  <Layers className="w-4 h-4" />
                  Multiple URLs (one per line)
                </label>
                <motion.textarea
                  whileFocus={{ scale: 1.01 }}
                  value={batchUrls}
                  onChange={(e) => setBatchUrls(e.target.value)}
                  placeholder="https://youtube.com/watch?v=...\nhttps://youtube.com/watch?v=..."
                  rows={4}
                  className="w-full px-5 py-4 rounded-2xl bg-white/10 dark:bg-gray-800/50 text-white placeholder-gray-400 border border-white/20 focus:outline-none focus:ring-4 focus:ring-purple-500/50 transition-all resize-none"
                />
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleBatchDownload}
                  disabled={loading || !batchUrls}
                  className="mt-4 w-full py-4 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white rounded-2xl font-bold transition-all shadow-lg shadow-cyan-500/30 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Layers className="w-5 h-5" />
                  Start Batch Download
                </motion.button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Download Progress */}
          <AnimatePresence>
            {downloadProgress && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-8 p-6 bg-gradient-to-br from-white/10 to-white/5 rounded-2xl border border-white/10"
              >
                <div className="flex justify-between items-center mb-4">
                  <span className="text-white font-bold text-lg flex items-center gap-2">
                    <Download className="w-5 h-5" />
                    Download Progress
                  </span>
                  <motion.span
                    key={downloadProgress.status}
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className={`px-4 py-2 rounded-full text-sm font-bold ${
                      downloadProgress.status === 'completed'
                        ? 'bg-green-500/30 text-green-300'
                        : downloadProgress.status === 'failed'
                        ? 'bg-red-500/30 text-red-300'
                        : 'bg-purple-500/30 text-purple-300'
                    }`}
                  >
                    {downloadProgress.status.charAt(0).toUpperCase() + downloadProgress.status.slice(1)}
                  </motion.span>
                </div>
                
                {/* Progress Bar */}
                <div className="relative h-6 bg-white/10 rounded-full overflow-hidden mb-4">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${downloadProgress.progress}%` }}
                    transition={{ duration: 0.3 }}
                    className="absolute inset-y-0 left-0 bg-gradient-to-r from-purple-600 via-pink-600 to-cyan-600 rounded-full"
                  />
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-white font-bold text-sm drop-shadow-lg">
                      {downloadProgress.progress.toFixed(1)}%
                    </span>
                  </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-4 text-center">
                  {downloadProgress.speed && (
                    <div className="p-3 bg-white/5 rounded-xl">
                      <Zap className="w-5 h-5 mx-auto mb-1 text-purple-400" />
                      <p className="text-white text-sm font-semibold">{downloadProgress.speed}</p>
                      <p className="text-gray-400 text-xs">Speed</p>
                    </div>
                  )}
                  {downloadProgress.eta && (
                    <div className="p-3 bg-white/5 rounded-xl">
                      <Clock className="w-5 h-5 mx-auto mb-1 text-pink-400" />
                      <p className="text-white text-sm font-semibold">{downloadProgress.eta}</p>
                      <p className="text-gray-400 text-xs">ETA</p>
                    </div>
                  )}
                  <div className="p-3 bg-white/5 rounded-xl">
                    <HardDrive className="w-5 h-5 mx-auto mb-1 text-cyan-400" />
                    <p className="text-white text-sm font-semibold">{format}</p>
                    <p className="text-gray-400 text-xs">Format</p>
                  </div>
                </div>

                {downloadProgress.error && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="mt-4 p-3 bg-red-500/20 border border-red-500/50 rounded-xl text-red-200 text-sm flex items-center gap-2"
                  >
                    <XCircle className="w-4 h-4" />
                    {downloadProgress.error}
                  </motion.div>
                )}

                {downloadProgress.status === 'completed' && (
                  <motion.button
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleDownloadFile}
                    className="mt-4 w-full py-4 bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 text-white rounded-2xl font-bold transition-all shadow-lg shadow-green-500/30 flex items-center justify-center gap-2"
                  >
                    <Download className="w-5 h-5" />
                    Download File
                  </motion.button>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>

        {/* Features Section */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6"
        >
          {[
            { icon: Zap, title: 'Lightning Fast', desc: 'Download at maximum speed' },
            { icon: Layers, title: 'Multi-Platform', desc: 'YouTube, Vimeo, TikTok & more' },
            { icon: Settings, title: 'Full Control', desc: 'Choose quality & format' },
          ].map((feature, i) => (
            <motion.div
              key={i}
              whileHover={{ scale: 1.05, y: -5 }}
              className="p-6 bg-white/10 backdrop-blur-xl rounded-2xl border border-white/20 text-center"
            >
              <feature.icon className="w-10 h-10 mx-auto mb-3 text-purple-400" />
              <h3 className="text-white font-bold mb-2">{feature.title}</h3>
              <p className="text-gray-300 text-sm">{feature.desc}</p>
            </motion.div>
          ))}
        </motion.div>
      </div>

      {/* Mobile Bottom Navigation */}
      <motion.div
        initial={{ y: 100 }}
        animate={{ y: 0 }}
        className="fixed bottom-0 left-0 right-0 bg-black/40 backdrop-blur-xl md:hidden border-t border-white/10"
      >
        <div className="flex justify-around py-4">
          <button className="flex flex-col items-center gap-1 text-purple-400">
            <HomeIcon className="w-6 h-6" />
            <span className="text-xs font-medium">Home</span>
          </button>
          <button className="flex flex-col items-center gap-1 text-gray-400 hover:text-white transition-colors">
            <History className="w-6 h-6" />
            <span className="text-xs font-medium">History</span>
          </button>
          <button className="flex flex-col items-center gap-1 text-gray-400 hover:text-white transition-colors">
            <Settings className="w-6 h-6" />
            <span className="text-xs font-medium">Settings</span>
          </button>
        </div>
      </motion.div>
    </div>
  );
}
