from __future__ import annotations

import logging
from logging.handlers import RotatingFileHandler
from acidmart_ad_studio.config import Config


def get_studio_logger(name: str = "acidmart_studio") -> logging.Logger:
    """Return a lightweight rotating file logger safe for Windows 11 8GB RAM systems."""
    logger = logging.getLogger(name)
    if logger.handlers:
        return logger

    Config.ensure_directories()
    logger.setLevel(logging.INFO)
    log_path = Config.LOG_DIR / "studio.log"
    handler = RotatingFileHandler(
        str(log_path), maxBytes=1_048_576, backupCount=3, encoding="utf-8"
    )
    formatter = logging.Formatter(
        "%(asctime)s [%(levelname)s] %(name)s: %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )
    handler.setFormatter(formatter)
    logger.addHandler(handler)
    logger.propagate = False
    return logger
