from __future__ import annotations

from flask import Blueprint, render_template, send_from_directory, abort
from acidmart_ad_studio.config import Config
from acidmart_ad_studio.utils.security import resolve_safe_path

pages_bp = Blueprint("pages", __name__)


@pages_bp.route("/")
def index():
    return render_template("studio.html", app_name=Config.APP_NAME, tagline=Config.TAGLINE)


@pages_bp.route("/exports/<path:filename>")
def download_export(filename: str):
    try:
        safe = resolve_safe_path(Config.EXPORT_FOLDER, filename)
        if not safe.exists():
            abort(404)
        return send_from_directory(Config.EXPORT_FOLDER, safe.name, as_attachment=True)
    except ValueError:
        abort(400)
