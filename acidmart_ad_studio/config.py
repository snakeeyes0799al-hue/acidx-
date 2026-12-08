from __future__ import annotations

import os
from pathlib import Path

try:
    from dotenv import load_dotenv
except ImportError:
    def load_dotenv(*_args, **_kwargs) -> bool:
        return False

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


class Config:
    """Centralized configuration for ACIDMART AD STUDIO."""

    APP_NAME = "ACIDMART AD STUDIO"
    TAGLINE = "CREATE. PROMOTE. CONVERT."
    SECRET_KEY = os.environ.get("ACIDMART_SECRET_KEY", "acidmart-local-dev-change-in-prod")
    DEBUG = os.environ.get("FLASK_DEBUG", "false").lower() == "true"

    DATABASE_DIR = BASE_DIR / "database"
    DATABASE_PATH = Path(
        os.environ.get("ACIDMART_DB_PATH", str(DATABASE_DIR / "acidmart.db"))
    )
    BACKUP_DIR = DATABASE_DIR / "backups"

    STATIC_DIR = BASE_DIR / "static"
    UPLOAD_FOLDER = STATIC_DIR / "uploads"
    EXPORT_FOLDER = STATIC_DIR / "exports"
    AUDIO_FOLDER = STATIC_DIR / "audio"
    TEMPLATES_ASSET_FOLDER = STATIC_DIR / "templates"
    LOG_DIR = BASE_DIR / "logs"

    MAX_CONTENT_LENGTH = 16 * 1024 * 1024  # 16 MB upload cap
    ALLOWED_IMAGE_EXTENSIONS = {"jpg", "jpeg", "png", "webp"}
    ALLOWED_AUDIO_EXTENSIONS = {"mp3", "wav", "aac", "m4a", "ogg"}

    FFMPEG_BIN = os.environ.get("FFMPEG_PATH", "ffmpeg")

    @classmethod
    def ensure_directories(cls) -> None:
        for folder in (
            cls.DATABASE_DIR,
            cls.BACKUP_DIR,
            cls.UPLOAD_FOLDER,
            cls.EXPORT_FOLDER,
            cls.AUDIO_FOLDER,
            cls.TEMPLATES_ASSET_FOLDER,
            cls.LOG_DIR,
        ):
            folder.mkdir(parents=True, exist_ok=True)
