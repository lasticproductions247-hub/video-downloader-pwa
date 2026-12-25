import yt_dlp
import os
import uuid
from typing import Optional, Callable, Dict, Any
from models import VideoQuality, FormatType, DownloadStatus


class VideoDownloader:
    def __init__(self, temp_dir: str = "temp"):
        self.temp_dir = temp_dir
        os.makedirs(temp_dir, exist_ok=True)

    def get_video_info(self, url: str) -> Dict[str, Any]:
        """Extract video information without downloading."""
        ydl_opts = {
            'quiet': True,
            'no_warnings': True,
        }

        with yt_dlp.YoutubeDL(ydl_opts) as ydl:
            try:
                info = ydl.extract_info(url, download=False)
                return {
                    'title': info.get('title'),
                    'description': info.get('description'),
                    'duration': info.get('duration'),
                    'thumbnail': info.get('thumbnail'),
                    'uploader': info.get('uploader'),
                    'available_formats': self._parse_formats(info.get('formats', [])),
                    'available_qualities': self._parse_qualities(info.get('formats', [])),
                }
            except Exception as e:
                raise Exception(f"Failed to extract video info: {str(e)}")

    def _parse_formats(self, formats: list) -> list:
        """Parse available formats from yt-dlp."""
        unique_formats = set()
        parsed = []
        for f in formats:
            ext = f.get('ext')
            if ext and ext not in unique_formats:
                unique_formats.add(ext)
                parsed.append({'ext': ext, 'format': f.get('format_note', ext)})
        return parsed

    def _parse_qualities(self, formats: list) -> list:
        """Parse available qualities from yt-dlp."""
        unique_qualities = set()
        qualities = []
        for f in formats:
            height = f.get('height')
            if height:
                quality = f"{height}p"
                if quality not in unique_qualities:
                    unique_qualities.add(quality)
                    qualities.append(quality)
        return sorted(qualities, key=lambda x: int(x.replace('p', '')), reverse=True)

    def download_video(
        self,
        url: str,
        job_id: str,
        quality: VideoQuality = VideoQuality.HIGH,
        format_type: FormatType = FormatType.MP4,
        audio_only: bool = False,
        progress_callback: Optional[Callable[[Dict], None]] = None
    ) -> str:
        """Download video with progress tracking."""
        filename = f"{job_id}.{format_type.value}"
        output_path = os.path.join(self.temp_dir, filename)

        # Build format string based on quality and format
        if audio_only:
            format_selector = 'bestaudio/best'
            postprocessors = [{
                'key': 'FFmpegExtractAudio',
                'preferredcodec': format_type.value,
                'preferredquality': '192',
            }]
        else:
            if quality == VideoQuality.HIGHEST:
                format_selector = f'bestvideo+bestaudio/best'
            elif quality == VideoQuality.LOWEST:
                format_selector = f'worstvideo+worstaudio/worst'
            else:
                # Extract resolution from quality enum
                height = quality.value.replace('p', '')
                format_selector = f'bestvideo[height<={height}]+bestaudio/best[height<={height}]'
            postprocessors = [{
                'key': 'FFmpegVideoConvertor',
                'preferedformat': format_type.value,
            }]

        ydl_opts = {
            'format': format_selector,
            'outtmpl': output_path,
            'quiet': True,
            'no_warnings': True,
            'progress_hooks': [lambda d: self._progress_hook(d, progress_callback)] if progress_callback else [],
            'postprocessors': postprocessors,
            'merge_output_format': format_type.value if not audio_only else None,
        }

        try:
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                ydl.download([url])
            return output_path
        except Exception as e:
            raise Exception(f"Download failed: {str(e)}")

    def _progress_hook(self, d: Dict, callback: Optional[Callable[[Dict], None]]):
        """Progress hook for yt-dlp."""
        if callback and d['status'] == 'downloading':
            progress_data = {
                'status': DownloadStatus.DOWNLOADING,
                'progress': d.get('downloaded_bytes', 0) / d.get('total_bytes', 1) * 100 if d.get('total_bytes') else 0,
                'speed': d.get('_speed_str'),
                'eta': d.get('_eta_str'),
                'filename': d.get('filename'),
            }
            callback(progress_data)
        elif callback and d['status'] == 'finished':
            callback({'status': DownloadStatus.PROCESSING, 'progress': 100})

    def cleanup_file(self, filepath: str):
        """Remove downloaded file."""
        if os.path.exists(filepath):
            os.remove(filepath)
