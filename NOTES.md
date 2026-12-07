# Notes
- **What broke:** `min_years` returned `nums[-1]` instead of the minimum, dropping `0-2 yrs` and `1-3 years` posts from `is_fresher`.
- **What broke:** `normalize_city` checked `CITY_ALIASES` before lowercasing, and `dedupe` matched raw `(company, title, city)` case-sensitively without normalizing aliases or tracking URLs.
- **What changed:** Updated `min_years` to return `min(...)`, normalized whitespace/case in `normalize_city`, and made `dedupe` case-, city-alias-, and UTM-insensitive.
- **What changed (Backend):** Added `search(jobs, city=None, role_contains=None, fresher_only=True)` sorted newest-first (`posted_on` desc) and served `GET /jobs?city=Pune&q=analyst` via Flask (`app.py`).
- **What changed (Frontend):** Built a mobile-first fresher feed (`index.html`) reading `data/jobs.json` with city filter + instant search, deployed on GitHub Pages.
- **What I threw away:** Dropped URL-only deduplication (breaks when posts lack URLs or test fixtures reuse a dummy URL) and skipped heavy frontend build tooling for zero-build vanilla HTML/CSS/JS.
