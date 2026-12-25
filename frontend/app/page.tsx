'use client';

import { useState, useEffect } from 'react';
import { getVideoInfo, startDownload, getDownloadStatus, downloadFile, connectWebSocket, type VideoInfo, type DownloadProgress } from '@/lib/api';

export default function Home() {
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

  const handleFetchInfo = async () => {
    if (!url) return;
    setLoading(true);
    setError('');
    try {
      const info = await getVideoInfo(url);
      setVideoInfo(info);
    } catch (err) {
      setError('Failed to fetch video info. Please check the URL.');
      setVideoInfo(null);
    } finally {
      setLoading(false);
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
      }, 2000);
      return () => clearInterval(interval);
    }
  }, [jobId, downloadProgress?.status]);

  const handleDownloadFile = () => {
    if (jobId) {
      window.open(downloadFile(jobId), '_blank');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-600 via-blue-600 to-cyan-500 dark:from-gray-900 dark:via-purple-900 dark:to-blue-900">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <h1 className="text-4xl md:text-5xl font-bold text-white text-center mb-8">
          Video Downloader
        </h1>

        <div className="bg-white/10 dark:bg-gray-800/50 backdrop-blur-lg rounded-2xl p-6 md:p-8 shadow-2xl">
          {/* URL Input */}
          <div className="mb-6">
            <label className="block text-white text-sm font-medium mb-2">
              Video URL
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="flex-1 px-4 py-3 rounded-lg bg-white/20 dark:bg-gray-700/50 text-white placeholder-gray-300 border border-white/20 focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
              <button
                onClick={handleFetchInfo}
                disabled={loading || !url}
                className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? 'Loading...' : 'Fetch'}
              </button>
            </div>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-red-500/20 border border-red-500/50 rounded-lg text-red-200">
              {error}
            </div>
          )}

          {/* Video Info */}
          {videoInfo && (
            <div className="mb-6 p-4 bg-white/10 dark:bg-gray-700/30 rounded-lg">
              <div className="flex flex-col md:flex-row gap-4">
                {videoInfo.thumbnail && (
                  <img
                    src={videoInfo.thumbnail}
                    alt={videoInfo.title}
                    className="w-full md:w-48 h-32 object-cover rounded-lg"
                  />
                )}
                <div className="flex-1">
                  <h3 className="text-xl font-semibold text-white mb-2">{videoInfo.title}</h3>
                  {videoInfo.uploader && (
                    <p className="text-gray-300 text-sm mb-1">By {videoInfo.uploader}</p>
                  )}
                  {videoInfo.duration && (
                    <p className="text-gray-300 text-sm mb-2">
                      Duration: {Math.floor(videoInfo.duration / 60)}:{(videoInfo.duration % 60).toString().padStart(2, '0')}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Options */}
          {videoInfo && (
            <div className="mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-white text-sm font-medium mb-2">Quality</label>
                <select
                  value={quality}
                  onChange={(e) => setQuality(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-white/20 dark:bg-gray-700/50 text-white border border-white/20 focus:outline-none focus:ring-2 focus:ring-purple-400"
                >
                  <option value="worst">Lowest</option>
                  <option value="360p">360p</option>
                  <option value="720p">720p</option>
                  <option value="1080p">1080p</option>
                  <option value="best">Best</option>
                </select>
              </div>
              <div>
                <label className="block text-white text-sm font-medium mb-2">Format</label>
                <select
                  value={format}
                  onChange={(e) => setFormat(e.target.value)}
                  className="w-full px-4 py-3 rounded-lg bg-white/20 dark:bg-gray-700/50 text-white border border-white/20 focus:outline-none focus:ring-2 focus:ring-purple-400"
                >
                  <option value="mp4">MP4</option>
                  <option value="mp3">MP3</option>
                  <option value="webm">WebM</option>
                  <option value="mkv">MKV</option>
                </select>
              </div>
              <div className="flex items-center">
                <label className="flex items-center text-white text-sm font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={audioOnly}
                    onChange={(e) => setAudioOnly(e.target.checked)}
                    className="mr-2 w-5 h-5 rounded"
                  />
                  Audio Only
                </label>
              </div>
            </div>
          )}

          {/* Download Button */}
          {videoInfo && (
            <button
              onClick={handleDownload}
              disabled={loading}
              className="w-full py-4 bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white rounded-lg font-bold text-lg transition-all transform hover:scale-[1.02] disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
            >
              {loading ? 'Starting Download...' : 'Download Video'}
            </button>
          )}

          {/* Batch Download Toggle */}
          <div className="mt-6">
            <button
              onClick={() => setShowBatch(!showBatch)}
              className="text-white/80 hover:text-white text-sm underline"
            >
              {showBatch ? 'Hide' : 'Show'} Batch Download
            </button>
          </div>

          {showBatch && (
            <div className="mt-4">
              <label className="block text-white text-sm font-medium mb-2">
                Multiple URLs (one per line)
              </label>
              <textarea
                value={batchUrls}
                onChange={(e) => setBatchUrls(e.target.value)}
                placeholder="https://youtube.com/watch?v=...\nhttps://youtube.com/watch?v=..."
                rows={4}
                className="w-full px-4 py-3 rounded-lg bg-white/20 dark:bg-gray-700/50 text-white placeholder-gray-300 border border-white/20 focus:outline-none focus:ring-2 focus:ring-purple-400"
              />
              <button
                onClick={handleBatchDownload}
                disabled={loading || !batchUrls}
                className="mt-4 w-full py-3 bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-700 hover:to-blue-700 text-white rounded-lg font-bold transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Start Batch Download
              </button>
            </div>
          )}

          {/* Download Progress */}
          {downloadProgress && (
            <div className="mt-6 p-4 bg-white/10 dark:bg-gray-700/30 rounded-lg">
              <div className="flex justify-between items-center mb-2">
                <span className="text-white font-medium">Download Progress</span>
                <span className="text-white text-sm">
                  {downloadProgress.status.charAt(0).toUpperCase() + downloadProgress.status.slice(1)}
                </span>
              </div>
              <div className="w-full bg-white/20 rounded-full h-4 mb-2">
                <div
                  className="bg-gradient-to-r from-purple-600 to-blue-600 h-4 rounded-full transition-all duration-300"
                  style={{ width: `${downloadProgress.progress}%` }}
                />
              </div>
              <div className="flex justify-between text-sm text-gray-300">
                <span>{downloadProgress.progress.toFixed(1)}%</span>
                {downloadProgress.speed && <span>Speed: {downloadProgress.speed}</span>}
                {downloadProgress.eta && <span>ETA: {downloadProgress.eta}</span>}
              </div>
              {downloadProgress.error && (
                <p className="mt-2 text-red-300 text-sm">Error: {downloadProgress.error}</p>
              )}
              {downloadProgress.status === 'completed' && (
                <button
                  onClick={handleDownloadFile}
                  className="mt-4 w-full py-3 bg-green-600 hover:bg-green-700 text-white rounded-lg font-bold transition-colors"
                >
                  Download File
                </button>
              )}
            </div>
          )}
        </div>

        {/* Mobile Bottom Navigation */}
        <div className="fixed bottom-0 left-0 right-0 bg-white/10 dark:bg-gray-800/80 backdrop-blur-lg md:hidden">
          <div className="flex justify-around py-4">
            <button className="text-white text-sm font-medium">Home</button>
            <button className="text-white/60 text-sm">History</button>
            <button className="text-white/60 text-sm">Settings</button>
          </div>
        </div>
      </div>
    </div>
  );
}
