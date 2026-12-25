from pydantic import BaseModel, HttpUrl
from typing import Optional, List
from enum import Enum


class FormatType(str, Enum):
    MP4 = "mp4"
    MP3 = "mp3"
    WEBM = "webm"
    MKV = "mkv"


class VideoQuality(str, Enum):
    LOWEST = "worst"
    LOW = "360p"
    MEDIUM = "720p"
    HIGH = "1080p"
    HIGHEST = "best"


class DownloadRequest(BaseModel):
    url: str
    quality: VideoQuality = VideoQuality.HIGH
    format: FormatType = FormatType.MP4
    audio_only: bool = False


class BatchDownloadRequest(BaseModel):
    urls: List[str]
    quality: VideoQuality = VideoQuality.HIGH
    format: FormatType = FormatType.MP4
    audio_only: bool = False


class VideoInfo(BaseModel):
    title: str
    description: Optional[str] = None
    duration: Optional[int] = None
    thumbnail: Optional[str] = None
    uploader: Optional[str] = None
    available_formats: List[dict]
    available_qualities: List[str]


class DownloadStatus(str, Enum):
    PENDING = "pending"
    DOWNLOADING = "downloading"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class DownloadProgress(BaseModel):
    job_id: str
    status: DownloadStatus
    progress: float = 0.0
    speed: Optional[str] = None
    eta: Optional[str] = None
    filename: Optional[str] = None
    error: Optional[str] = None
