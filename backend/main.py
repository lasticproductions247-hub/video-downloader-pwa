from fastapi import FastAPI, HTTPException, BackgroundTasks, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from typing import Dict
import uuid
import os
from models import DownloadRequest, BatchDownloadRequest, VideoInfo, DownloadProgress, DownloadStatus, VideoQuality, FormatType
from downloader import VideoDownloader
from websocket import manager

app = FastAPI(title="Video Downloader API")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify exact origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize downloader
downloader = VideoDownloader(temp_dir="temp")

# Store download jobs in memory (in production, use a database)
download_jobs: Dict[str, Dict] = {}


@app.get("/")
async def root():
    return {"message": "Video Downloader API"}


@app.get("/api/info")
async def get_video_info(url: str) -> VideoInfo:
    """Get video metadata including available formats and qualities."""
    try:
        info = downloader.get_video_info(url)
        return VideoInfo(**info)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/download")
async def start_download(request: DownloadRequest, background_tasks: BackgroundTasks):
    """Start a video download job."""
    job_id = str(uuid.uuid4())
    download_jobs[job_id] = {
        "status": DownloadStatus.PENDING,
        "progress": 0.0,
        "url": request.url,
        "quality": request.quality,
        "format": request.format,
        "audio_only": request.audio_only,
        "filename": None,
        "error": None,
    }

    background_tasks.add_task(
        download_task,
        job_id,
        request.url,
        request.quality,
        request.format,
        request.audio_only
    )

    return {"job_id": job_id}


@app.post("/api/batch-download")
async def start_batch_download(request: BatchDownloadRequest, background_tasks: BackgroundTasks):
    """Start multiple video download jobs."""
    job_ids = []
    for url in request.urls:
        job_id = str(uuid.uuid4())
        download_jobs[job_id] = {
            "status": DownloadStatus.PENDING,
            "progress": 0.0,
            "url": url,
            "quality": request.quality,
            "format": request.format,
            "audio_only": request.audio_only,
            "filename": None,
            "error": None,
        }
        job_ids.append(job_id)

        background_tasks.add_task(
            download_task,
            job_id,
            url,
            request.quality,
            request.format,
            request.audio_only
        )

    return {"job_ids": job_ids}


@app.get("/api/status/{job_id}")
async def get_download_status(job_id: str) -> DownloadProgress:
    """Get the status of a download job."""
    if job_id not in download_jobs:
        raise HTTPException(status_code=404, detail="Job not found")
    return DownloadProgress(job_id=job_id, **download_jobs[job_id])


@app.get("/api/download/{job_id}")
async def download_file(job_id: str):
    """Download the completed file."""
    if job_id not in download_jobs:
        raise HTTPException(status_code=404, detail="Job not found")

    job = download_jobs[job_id]
    if job["status"] != DownloadStatus.COMPLETED:
        raise HTTPException(status_code=400, detail="Download not completed")

    filepath = job.get("filepath")
    if not filepath or not os.path.exists(filepath):
        raise HTTPException(status_code=404, detail="File not found")

    filename = job.get("filename", f"video.{job['format']}")
    return FileResponse(
        filepath,
        media_type="application/octet-stream",
        filename=filename
    )


@app.websocket("/ws/{job_id}")
async def websocket_endpoint(websocket: WebSocket, job_id: str):
    """WebSocket endpoint for real-time progress updates."""
    await manager.connect(websocket, job_id)
    try:
        # Send current status immediately
        if job_id in download_jobs:
            await websocket.send_json(download_jobs[job_id])

        while True:
            # Keep connection alive
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        manager.disconnect(websocket, job_id)


async def download_task(
    job_id: str,
    url: str,
    quality: VideoQuality,
    format_type: FormatType,
    audio_only: bool
):
    """Background task to handle video download."""
    try:
        download_jobs[job_id]["status"] = DownloadStatus.DOWNLOADING
        await manager.send_progress(job_id, download_jobs[job_id])

        def progress_callback(progress_data: dict):
            download_jobs[job_id].update(progress_data)
            # Use asyncio to send progress asynchronously
            import asyncio
            asyncio.create_task(manager.send_progress(job_id, download_jobs[job_id]))

        filepath = downloader.download_video(
            url=url,
            job_id=job_id,
            quality=quality,
            format_type=format_type,
            audio_only=audio_only,
            progress_callback=progress_callback
        )

        download_jobs[job_id]["status"] = DownloadStatus.COMPLETED
        download_jobs[job_id]["progress"] = 100.0
        download_jobs[job_id]["filepath"] = filepath
        download_jobs[job_id]["filename"] = os.path.basename(filepath)
        await manager.send_progress(job_id, download_jobs[job_id])

    except Exception as e:
        download_jobs[job_id]["status"] = DownloadStatus.FAILED
        download_jobs[job_id]["error"] = str(e)
        await manager.send_progress(job_id, download_jobs[job_id])


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
