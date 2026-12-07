# Fresher Job Feed

A small Python fresher job feed that cleans and deduplicates `data/jobs.json` (325 fictional posts), exposes a Flask `GET /jobs` endpoint, and serves a mobile-first frontend on GitHub Pages.

- **Live Frontend:** https://anurag6569201.github.io/beep/
- **Repository:** https://github.com/anurag6569201/beep

## Setup & Tests

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python -m pytest -q
```

## Run Backend API

```bash
.venv/bin/python app.py
curl "http://127.0.0.1:8000/jobs?city=Pune&q=analyst"
```

Supported query parameters on `GET /jobs`:
- `city`: city name or alias (e.g. `Pune`, `bangalore`)
- `q` (or `role_contains`): case-insensitive title substring (e.g. `analyst`)
- `fresher_only`: `true` by default; pass `false` to include experienced roles
