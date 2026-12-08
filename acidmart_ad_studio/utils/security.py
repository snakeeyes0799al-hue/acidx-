from __future__ import annotations

import re
import uuid
from pathlib import Path
from typing import Iterable

try:
    from werkzeug.utils import secure_filename
except ImportError:
    def secure_filename(filename: str) -> str:
        name = Path(filename).name
        return re.sub(r"[^A-Za-z0-9_.-]+", "_", name).strip("._")

ALLOWED_IMAGE_SIGNATURES = {
    b"\xff\xd8\xff": "jpg",
    b"\x89PNG\r\n\x1a\n": "png",
    b"RIFF": "webp",
}


def sanitize_filename(original_name: str, allowed_extensions: Iterable[str]) -> str:
    """Validate extension and return a collision-safe, path-safe filename."""
    cleaned = secure_filename(original_name or "")
    if "." not in cleaned:
        raise ValueError("File must include a valid extension.")
    ext = cleaned.rsplit(".", 1)[1].lower()
    allowed = {e.lower().lstrip(".") for e in allowed_extensions}
    if ext not in allowed:
        raise ValueError(f"Unsupported file type '.{ext}'. Allowed: {', '.join(sorted(allowed))}.")
    stem = re.sub(r"[^a-zA-Z0-9_-]+", "_", cleaned.rsplit(".", 1)[0]).strip("_") or "asset"
    return f"{stem[:48]}_{uuid.uuid4().hex[:10]}.{ext}"


def validate_image_magic_bytes(header: bytes) -> bool:
    """Verify file header matches JPEG, PNG, or WEBP magic bytes."""
    if not header or len(header) < 12:
        return False
    if header.startswith(b"\xff\xd8\xff") or header.startswith(b"\x89PNG\r\n\x1a\n"):
        return True
    if header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return True
    return False


def resolve_safe_path(base_dir: Path, target_name: str) -> Path:
    """Prevent directory traversal when reading or exporting files."""
    base_resolved = base_dir.resolve()
    candidate = (base_resolved / Path(target_name).name).resolve()
    if candidate != base_resolved and base_resolved not in candidate.parents:
        raise ValueError("Unsafe file path detected.")
    return candidate


def safe_csv_cell(value: object) -> str:
    """Neutralize CSV formula injection (Excel/Sheets) while keeping numbers clean."""
    text = "" if value is None else str(value)
    if text and text[0] in ("=", "+", "-", "@", "\t", "\r"):
        if re.match(r"^-\d+(\.\d+)?$", text):
            return text
        return "'" + text
    return text
