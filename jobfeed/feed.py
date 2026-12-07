"""Tiny job feed for freshers. Read data/jobs.json, clean it, and filter it."""
import json
import re
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

CITY_ALIASES = {
    "bangalore": "Bengaluru",
    "gurgaon": "Gurugram",
    "delhi": "New Delhi",
    "navi mumbai": "Mumbai",
}

_TRACKING_PARAMS = {"fbclid", "gclid", "igshid", "mc_cid", "mc_eid", "ref"}


def load(path="data/jobs.json"):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def normalize_city(city):
    c = " ".join((city or "").strip().split())
    return CITY_ALIASES.get(c.lower(), c.title())


def min_years(experience):
    """Smallest number of years a post accepts. 'Fresher'/'Internship' = 0."""
    if not experience:
        return None
    e = experience.lower()
    if "fresher" in e or "intern" in e:
        return 0
    nums = re.findall(r"\d+", e)
    return min(int(n) for n in nums) if nums else None


def is_fresher(job):
    """A post is for freshers if it accepts 0 or 1 years."""
    y = min_years(job.get("experience", ""))
    return y is not None and y <= 1


def _clean_url(url):
    if not url:
        return None
    s = urlsplit(url.strip())
    kept = [
        (k, v)
        for k, v in parse_qsl(s.query, keep_blank_values=True)
        if not k.lower().startswith("utm_") and k.lower() not in _TRACKING_PARAMS
    ]
    return urlunsplit((s.scheme.lower(), s.netloc.lower(), s.path.rstrip("/"), urlencode(kept), ""))


def dedupe(jobs):
    """Remove the same post listed twice (same company + title + city)."""
    seen_keys, seen_urls, out = set(), {}, []
    for j in jobs:
        k = (
            " ".join(j["company"].strip().split()).lower(),
            " ".join(j["title"].strip().split()).lower(),
            normalize_city(j["city"]).lower(),
        )
        raw_url = (j.get("url") or "").strip()
        clean_url = _clean_url(raw_url) if raw_url else None
        url_dup = bool(clean_url and clean_url in seen_urls and seen_urls[clean_url] != raw_url)
        if k not in seen_keys and not url_dup:
            seen_keys.add(k)
            if clean_url and clean_url not in seen_urls:
                seen_urls[clean_url] = raw_url
            out.append(j)
    return out


def fresher_feed(jobs):
    return [dict(j, city=normalize_city(j["city"])) for j in dedupe(jobs) if is_fresher(j)]


def search(jobs, city=None, role_contains=None, fresher_only=True):
    """Filter cleaned jobs by city and role substring, sorted newest first."""
    if fresher_only:
        pool = fresher_feed(jobs)
    else:
        pool = [dict(j, city=normalize_city(j["city"])) for j in dedupe(jobs)]

    if city and city.strip():
        target_city = normalize_city(city)
        pool = [j for j in pool if j["city"] == target_city]

    if role_contains and role_contains.strip():
        needle = role_contains.strip().lower()
        pool = [j for j in pool if needle in j["title"].lower()]

    return sorted(pool, key=lambda j: j.get("posted_on") or "", reverse=True)
