# ACIDMART AD STUDIO

**CREATE. PROMOTE. CONVERT.**

Dedicated advertising production and marketing intelligence platform for **ACIDMART**, built with Python, Flask, SQLite, Pillow, FFmpeg, MoviePy, Chart.js, HTML5, CSS3, and JavaScript. Runs locally on Windows 11 with zero paid AI API subscriptions required.

## Windows 11 + PyCharm Startup Guide

1. **Open Project in PyCharm**:
   Open the `acidmart_ad_studio/` folder in PyCharm (`File -> Open`).
2. **Create Virtual Environment**:
   In PyCharm Settings -> `Project: acidmart_ad_studio -> Python Interpreter -> Add Interpreter -> Add Local Interpreter -> Virtualenv Environment` (Python 3.11+).
3. **Install Python Packages**:
   Open PyCharm's Terminal and run:
   ```powershell
   pip install -r requirements.txt
   ```
4. **Install FFmpeg (for Video Ad Creator MP4 rendering)**:
   Download FFmpeg Essentials from https://www.gyan.dev/ffmpeg/builds/ (or run `winget install Gyan.FFmpeg` in PowerShell) and ensure `ffmpeg.exe` is on your Windows `PATH`, or set `FFMPEG_PATH=C:\ffmpeg\bin\ffmpeg.exe` in `.env`.
5. **Run the Application**:
   Run `app.py` directly inside PyCharm (right-click `app.py -> Run 'app'`), or via terminal:
   ```powershell
   python app.py
   ```
   Open **http://127.0.0.1:5000** in your browser.

## Run Automated Tests

```powershell
python -m unittest discover -s tests -v
```
