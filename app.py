"""HTTP API and static server for the fresher job feed."""
import os
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory

from jobfeed.feed import load, search

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"
DATA_PATH = DATA_DIR / "jobs.json"
ASSETS_DIR = ROOT_DIR / "assets"

app = Flask(__name__)


@app.get("/jobs")
def get_jobs():
    """Return filtered jobs as JSON sorted newest first."""
    city = request.args.get("city")
    q = request.args.get("q") if "q" in request.args else request.args.get("role_contains")
    fresher_raw = request.args.get("fresher_only")
    fresher_only = not (fresher_raw is not None and fresher_raw.strip().lower() in {"0", "false", "no"})

    results = search(load(DATA_PATH), city=city, role_contains=q, fresher_only=fresher_only)
    response = jsonify(results)
    response.headers["Access-Control-Allow-Origin"] = "*"
    return response


@app.get("/")
def serve_index():
    """Serve the mobile-first frontend page."""
    return send_from_directory(ROOT_DIR, "index.html")


@app.get("/data/jobs.json")
def serve_jobs_data():
    """Serve jobs.json locally with the same relative path as GitHub Pages."""
    return send_from_directory(DATA_DIR, "jobs.json")


@app.get("/assets/<path:filename>")
def serve_assets(filename):
    """Serve static frontend assets locally."""
    return send_from_directory(ASSETS_DIR, filename)


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 8000)))
