from __future__ import annotations

import logging
from logging.handlers import RotatingFileHandler
from flask import Flask, jsonify

from acidmart_ad_studio.config import Config
from acidmart_ad_studio.database.db import init_db
from acidmart_ad_studio.routes import api_bp, pages_bp


def create_app(test_config: dict | None = None) -> Flask:
    Config.ensure_directories()
    app = Flask(
        __name__,
        template_folder=str(Config.BASE_DIR / "templates"),
        static_folder=str(Config.STATIC_DIR),
    )
    app.config.from_object(Config)
    if test_config:
        app.config.update(test_config)

    init_db(app.config.get("DATABASE_PATH"))

    if not app.debug and not app.testing:
        log_path = Config.LOG_DIR / "acidmart_studio.log"
        handler = RotatingFileHandler(str(log_path), maxBytes=1_000_000, backupCount=3)
        handler.setLevel(logging.INFO)
        app.logger.addHandler(handler)

    app.register_blueprint(pages_bp)
    app.register_blueprint(api_bp)

    @app.errorhandler(413)
    def payload_too_large(_err):
        return jsonify({"error": "Upload exceeds 16 MB limit."}), 413

    return app


if __name__ == "__main__":
    application = create_app()
    application.run(host="127.0.0.1", port=5000, debug=Config.DEBUG)
