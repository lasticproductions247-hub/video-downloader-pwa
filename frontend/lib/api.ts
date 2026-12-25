import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export interface VideoInfo {
  title: string;
  description?: string;
  duration?: number;
  thumbnail?: string;
  uploader?: string;
  available_formats: { ext: string; format: string }[];
  available_qualities: string[];
}

export interface DownloadRequest {
  url: string;
  quality: 'worst' | '360p' | '720p' | '1080p' | 'best';
  format: 'mp4' | 'mp3' | 'webm' | 'mkv';
  audio_only: boolean;
}

export interface DownloadProgress {
  job_id: string;
  status: 'pending' | 'downloading' | 'processing' | 'completed' | 'failed';
  progress: number;
  speed?: string;
  eta?: string;
  filename?: string;
  error?: string;
}

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

export const getVideoInfo = async (url: string): Promise<VideoInfo> => {
  const response = await api.get<VideoInfo>('/api/info', { params: { url } });
  return response.data;
};

export const startDownload = async (request: DownloadRequest): Promise<{ job_id: string }> => {
  const response = await api.post<{ job_id: string }>('/api/download', request);
  return response.data;
};

export const startBatchDownload = async (urls: string[], request: Omit<DownloadRequest, 'url'>): Promise<{ job_ids: string[] }> => {
  const response = await api.post<{ job_ids: string[] }>('/api/batch-download', {
    urls,
    ...request,
  });
  return response.data;
};

export const getDownloadStatus = async (jobId: string): Promise<DownloadProgress> => {
  const response = await api.get<DownloadProgress>(`/api/status/${jobId}`);
  return response.data;
};

export const downloadFile = (jobId: string): string => {
  return `${API_BASE_URL}/api/download/${jobId}`;
};

export const connectWebSocket = (jobId: string): WebSocket => {
  const wsUrl = API_BASE_URL.replace('http', 'ws') + `/ws/${jobId}`;
  return new WebSocket(wsUrl);
};
