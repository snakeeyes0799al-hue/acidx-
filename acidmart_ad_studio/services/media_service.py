from __future__ import annotations

import shutil
import subprocess
import textwrap
import uuid
from pathlib import Path
from typing import Any

from acidmart_ad_studio.config import Config

EXPORT_DIMENSIONS: dict[str, tuple[int, int]] = {
    "1080x1920": (1080, 1920),
    "1080x1080": (1080, 1080),
    "1920x1080": (1920, 1080),
    "1200x628": (1200, 628),
}


def _hex_to_rgb(hex_color: str, fallback: tuple[int, int, int]) -> tuple[int, int, int]:
    cleaned = (hex_color or "").strip().lstrip("#")
    if len(cleaned) == 6:
        try:
            return tuple(int(cleaned[i : i + 2], 16) for i in (0, 2, 4))  # type: ignore[return-value]
        except ValueError:
            return fallback
    return fallback


def render_image_ad(
    *,
    product_image_path: Path | None,
    headline: str,
    supporting_text: str,
    cta_text: str,
    website_url: str,
    brand_name: str = "ACIDMART",
    aspect_key: str = "1080x1080",
    primary_color: str = "#B6FF00",
    background_color: str = "#000000",
    text_color: str = "#FFFFFF",
    output_dir: Path | None = None,
) -> Path:
    """
    Render an ACIDMART advertisement PNG via Pillow while strictly preserving
    original uploaded garment pixels (no recoloring, logo edits, or distortion).
    """
    from PIL import Image, ImageDraw, ImageFont

    dims = EXPORT_DIMENSIONS.get(aspect_key, (1080, 1080))
    width, height = dims
    bg_rgb = _hex_to_rgb(background_color, (0, 0, 0))
    accent_rgb = _hex_to_rgb(primary_color, (182, 255, 0))
    txt_rgb = _hex_to_rgb(text_color, (255, 255, 255))

    canvas = Image.new("RGB", (width, height), bg_rgb)
    draw = ImageDraw.Draw(canvas)
    pad = max(44, int(width * 0.05))

    # Reserve generous garment frame area preserving original aspect ratio cleanly
    header_h = 84
    footer_h = int(height * 0.30) if height >= width else int(height * 0.36)
    img_box_w = width - (pad * 2)
    img_box_h = max(240, height - header_h - footer_h - pad)

    if product_image_path and product_image_path.exists():
        with Image.open(product_image_path) as garment:
            garment_rgb = garment.convert("RGB")
            garment_rgb.thumbnail((img_box_w, img_box_h), Image.Resampling.LANCZOS)
            paste_x = (width - garment_rgb.width) // 2
            paste_y = header_h + ((img_box_h - garment_rgb.height) // 2)
            canvas.paste(garment_rgb, (paste_x, paste_y))

    font_title = ImageFont.load_default()
    font_body = ImageFont.load_default()

    draw.text((pad, 34), brand_name.upper(), fill=accent_rgb, font=font_body)
    draw.rectangle([(pad, height - footer_h), (width - pad, height - footer_h + 2)], fill=accent_rgb)

    y_cursor = height - footer_h + 24
    for line in textwrap.wrap(headline or "ACIDMART DROP", width=28)[:2]:
        draw.text((pad, y_cursor), line, fill=txt_rgb, font=font_title)
        y_cursor += 34

    if supporting_text:
        for line in textwrap.wrap(supporting_text, width=48)[:2]:
            draw.text((pad, y_cursor + 6), line, fill=(180, 180, 180), font=font_body)
            y_cursor += 24

    btn_y = height - pad - 56
    draw.rectangle([(pad, btn_y), (pad + 280, btn_y + 46)], fill=accent_rgb)
    draw.text((pad + 20, btn_y + 16), (cta_text or "SHOP NOW").upper(), fill=(0, 0, 0), font=font_body)
    if website_url:
        draw.text((width - pad - 240, btn_y + 16), website_url[:34], fill=(136, 136, 136), font=font_body)

    out_folder = output_dir or Config.EXPORT_FOLDER
    out_folder.mkdir(parents=True, exist_ok=True)
    out_path = out_folder / f"acidmart_ad_{aspect_key}_{uuid.uuid4().hex[:8]}.png"
    canvas.save(out_path, format="PNG", optimize=True)
    return out_path


def render_video_ad(
    *,
    image_paths: list[Path],
    scenes: list[dict[str, Any]],
    aspect_ratio: str = "9:16",
    audio_path: Path | None = None,
    audio_license_confirmed: bool = False,
    output_dir: Path | None = None,
) -> Path:
    """
    Render MP4 video advertisement via FFmpeg using selected product images and scene durations.
    Rejects unconfirmed audio tracks to enforce commercial licensing hygiene.
    """
    if audio_path and not audio_license_confirmed:
        raise ValueError("Confirm commercial license rights before attaching audio.")

    ffmpeg_exe = shutil.which(Config.FFMPEG_BIN)
    if not ffmpeg_exe:
        raise RuntimeError("FFmpeg executable not found on system PATH.")

    valid_images = [p for p in image_paths if p.exists()]
    if not valid_images:
        raise ValueError("At least one valid product image is required to render a video.")

    size_map = {"9:16": "1080:1920", "1:1": "1080:1080", "16:9": "1920:1080"}
    target_wh = size_map.get(aspect_ratio, "1080:1920")

    out_folder = output_dir or Config.EXPORT_FOLDER
    out_folder.mkdir(parents=True, exist_ok=True)
    out_file = out_folder / f"acidmart_reel_{uuid.uuid4().hex[:8]}.mp4"

    concat_list = out_folder / f"_concat_{uuid.uuid4().hex[:8]}.txt"
    try:
        lines: list[str] = []
        active_scenes = scenes or [{"duration": 2.5} for _ in valid_images]
        for idx, scene in enumerate(active_scenes):
            img = valid_images[idx % len(valid_images)]
            dur = max(1.0, min(15.0, float(scene.get("duration") or 2.5)))
            escaped = str(img.resolve()).replace("'", "'\\''")
            lines.append(f"file '{escaped}'")
            lines.append(f"duration {dur:.2f}")
        last_escaped = str(valid_images[(len(active_scenes) - 1) % len(valid_images)].resolve()).replace("'", "'\\''")
        lines.append(f"file '{last_escaped}'")
        concat_list.write_text("\n".join(lines), encoding="utf-8")

        vf = (
            f"scale={target_wh}:force_original_aspect_ratio=decrease,"
            f"pad={target_wh}:(ow-iw)/2:(oh-ih)/2:color=black,format=yuv420p"
        )
        cmd = [
            ffmpeg_exe,
            "-y",
            "-f",
            "concat",
            "-safe",
            "0",
            "-i",
            str(concat_list),
        ]
        if audio_path and audio_path.exists():
            cmd.extend(["-i", str(audio_path), "-shortest", "-c:a", "aac"])

        cmd.extend(["-vf", vf, "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", str(out_file)])
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
        if proc.returncode != 0:
            raise RuntimeError(f"FFmpeg render failed: {proc.stderr[-300:]}")
        return out_file
    finally:
        if concat_list.exists():
            concat_list.unlink(missing_ok=True)
