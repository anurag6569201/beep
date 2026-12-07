/* ==========================================================================
   JobFeedSection Component
   Loads & cleans ./data/jobs.json (exact parity with jobfeed/feed.py),
   renders the minimal heading + city/search controls, and mounts
   AtmosphericBackground + CurvedJobStream.
   ========================================================================== */
(function (global) {
  "use strict";

  const CITY_ALIASES = {
    bangalore: "Bengaluru",
    gurgaon: "Gurugram",
    delhi: "New Delhi",
    "navi mumbai": "Mumbai"
  };

  const TRACKING_PARAMS = new Set([
    "fbclid",
    "gclid",
    "igshid",
    "mc_cid",
    "mc_eid",
    "ref"
  ]);

  /* ---------------- Data Parity Pipeline (matches jobfeed/feed.py) ---------------- */

  function collapseSpaces(val) {
    return String(val || "").trim().replace(/\s+/g, " ");
  }

  function toTitleCase(str) {
    return str
      .toLowerCase()
      .replace(/(^|[^a-zA-Z])([a-z])/g, function (_, pre, ch) {
        return pre + ch.toUpperCase();
      });
  }

  function normalizeCity(city) {
    const cleaned = collapseSpaces(city);
    if (!cleaned) return "";
    const key = cleaned.toLowerCase();
    return CITY_ALIASES[key] || toTitleCase(cleaned);
  }

  function minYears(experience) {
    if (!experience) return null;
    const e = String(experience).toLowerCase();
    if (e.includes("fresher") || e.includes("intern")) return 0;
    const nums = e.match(/\d+/g);
    if (!nums || !nums.length) return null;
    return Math.min.apply(null, nums.map(Number));
  }

  function isFresher(job) {
    const y = minYears(job && job.experience);
    return y !== null && y <= 1;
  }

  function cleanUrl(rawUrl) {
    if (!rawUrl) return null;
    const trimmed = String(rawUrl).trim();
    if (!trimmed) return null;
    try {
      const parsed = new URL(trimmed);
      const scheme = parsed.protocol.replace(/:$/, "").toLowerCase();
      const netloc = parsed.host.toLowerCase();
      const path = parsed.pathname.replace(/\/+$/, "");
      const kept = [];
      parsed.searchParams.forEach(function (v, k) {
        const kl = k.toLowerCase();
        if (!kl.startsWith("utm_") && !TRACKING_PARAMS.has(kl)) {
          kept.push([k, v]);
        }
      });
      const qs = new URLSearchParams();
      for (let i = 0; i < kept.length; i++) {
        qs.append(kept[i][0], kept[i][1]);
      }
      const qStr = qs.toString();
      return scheme + "://" + netloc + path + (qStr ? "?" + qStr : "");
    } catch (_) {
      return trimmed;
    }
  }

  function dedupe(jobs) {
    const seenKeys = new Set();
    const seenUrls = new Map();
    const out = [];

    for (let i = 0; i < jobs.length; i++) {
      const job = jobs[i];
      const key = [
        collapseSpaces(job.company).toLowerCase(),
        collapseSpaces(job.title).toLowerCase(),
        normalizeCity(job.city).toLowerCase()
      ].join("\u0000");

      const rawUrl = job.url ? String(job.url).trim() : "";
      const cleaned = rawUrl ? cleanUrl(rawUrl) : null;
      const urlDup = Boolean(cleaned && seenUrls.has(cleaned) && seenUrls.get(cleaned) !== rawUrl);

      if (!seenKeys.has(key) && !urlDup) {
        seenKeys.add(key);
        if (cleaned && !seenUrls.has(cleaned)) {
          seenUrls.set(cleaned, rawUrl);
        }
        out.push(job);
      }
    }
    return out;
  }

  function buildFresherFeed(rawJobs) {
    return dedupe(rawJobs)
      .filter(isFresher)
      .map(function (job) {
        return Object.assign({}, job, {
          city: normalizeCity(job.city),
          cleanUrl: cleanUrl(job.url) || job.url
        });
      })
      .sort(function (a, b) {
        return String(b.posted_on || "").localeCompare(String(a.posted_on || ""));
      });
  }

  /* ---------------- JobFeedSection Mount ---------------- */

  function mountJobFeedSection(rootEl, userConfig) {
    const dataUrl = (userConfig && userConfig.dataUrl) || "./data/jobs.json";

    const sectionEl = document.createElement("section");
    sectionEl.className = "job-feed-section";
    sectionEl.setAttribute("aria-label", "Fresher's Job Feed");

    /* Pure CSS Atmospheric Background */
    const backdropEl = global.AtmosphericBackground.createBackdrop();
    sectionEl.appendChild(backdropEl);

    /* Full-height Scroll Track + Sticky Viewport */
    const trackEl = document.createElement("div");
    trackEl.className = "stream-scroll-track";
    trackEl.id = "stream-scroll-track";

    const viewportEl = document.createElement("div");
    viewportEl.className = "stream-viewport";

    /* Section Heading (Visually separate from 3D perspective stage) */
    const headerEl = document.createElement("header");
    headerEl.className = "feed-header";
    headerEl.innerHTML =
      "<div class='brand-pill'>" +
        "<svg viewBox='0 0 24 24' fill='none' stroke='currentColor' stroke-width='2.2' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>" +
          "<rect x='2' y='7' width='20' height='14' rx='3'/>" +
          "<path d='M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2'/>" +
        "</svg>" +
        "<span>Fresher<span class='brand-pill-accent'>JobFeed</span></span>" +
      "</div>" +
      "<h1 class='feed-title'>" +
        "<span class='feed-title-italic'>Fresher's</span> " +
        "<span class='feed-title-gradient'>Job Feed</span>" +
      "</h1>" +
      "<p class='feed-subtitle'>Curated opportunities for students and recent graduates.</p>" +
      "<div class='feed-divider' aria-hidden='true'></div>" +
      "<div class='minimal-controls' role='search' aria-label='Filter jobs'>" +
        "<div class='control-search-wrap'>" +
          "<svg class='control-search-icon' viewBox='0 0 20 20' fill='none' stroke='currentColor' stroke-width='2' aria-hidden='true'>" +
            "<circle cx='9' cy='9' r='6'/>" +
            "<path d='M13.5 13.5L17 17' stroke-linecap='round'/>" +
          "</svg>" +
          "<input id='search-input' class='control-input' type='search' placeholder='Search role or company...' autocomplete='off' aria-label='Search jobs'/>" +
          "<button id='clear-search' class='control-clear' type='button' aria-label='Clear search'>&times;</button>" +
        "</div>" +
        "<select id='city-select' class='control-select' aria-label='Filter by city'>" +
          "<option value=''>All cities</option>" +
        "</select>" +
        "<span id='results-count' class='control-meta' aria-live='polite'>Loading...</span>" +
        "<button id='jump-start' class='control-jump-start' type='button' title='Back to Start (#1)' hidden>&#8634; Start</button>" +
        "<button id='reset-filters' class='control-reset' type='button' hidden>Reset</button>" +
      "</div>" +
      "<div class='mobile-progress-track' aria-hidden='true'><div id='mobile-progress-fill' class='mobile-progress-fill'></div></div>";

    /* 3D Curved Stream Shell */
    const shellEl = document.createElement("div");
    shellEl.className = "curved-stream-shell";

    const railsController = global.AtmosphericBackground.createRails();
    shellEl.appendChild(railsController.el);

    const maskPlane = document.createElement("div");
    maskPlane.className = "stream-mask-plane";

    const stageEl = document.createElement("div");
    stageEl.className = "curved-stream-stage";
    stageEl.id = "curved-stream-stage";
    stageEl.setAttribute("role", "region");
    stageEl.setAttribute("aria-label", "3D curved job listings");

    maskPlane.appendChild(stageEl);
    shellEl.appendChild(maskPlane);

    viewportEl.appendChild(headerEl);
    viewportEl.appendChild(shellEl);
    trackEl.appendChild(viewportEl);
    sectionEl.appendChild(trackEl);

    rootEl.innerHTML = "";
    rootEl.appendChild(sectionEl);

    /* Control Refs */
    const searchInput = headerEl.querySelector("#search-input");
    const clearSearchBtn = headerEl.querySelector("#clear-search");
    const citySelect = headerEl.querySelector("#city-select");
    const resultsCountEl = headerEl.querySelector("#results-count");
    const jumpStartBtn = headerEl.querySelector("#jump-start");
    const resetFiltersBtn = headerEl.querySelector("#reset-filters");
    const mobileProgressFill = headerEl.querySelector("#mobile-progress-fill");

    let allFresherJobs = [];
    const state = { city: "", q: "" };

    function readUrlParams() {
      const params = new URLSearchParams(window.location.search);
      const rawCity = params.get("city");
      const rawQ = params.get("q");
      state.city = rawCity && rawCity.trim() ? normalizeCity(rawCity) : "";
      state.q = rawQ ? rawQ.trim() : "";
    }

    function syncUrlParams() {
      const params = new URLSearchParams();
      if (state.city) params.set("city", state.city);
      if (state.q) params.set("q", state.q);
      const qs = params.toString();
      const nextUrl = window.location.pathname + (qs ? "?" + qs : "");
      window.history.replaceState(null, "", nextUrl);
    }

    function populateCityDropdown(jobs) {
      const counts = new Map();
      for (let i = 0; i < jobs.length; i++) {
        const c = jobs[i].city;
        counts.set(c, (counts.get(c) || 0) + 1);
      }
      const cities = Array.from(counts.keys()).sort(function (a, b) {
        return a.localeCompare(b);
      });

      citySelect.innerHTML = "";
      const allOpt = document.createElement("option");
      allOpt.value = "";
      allOpt.textContent = "All cities (" + jobs.length + ")";
      citySelect.appendChild(allOpt);

      for (let i = 0; i < cities.length; i++) {
        const opt = document.createElement("option");
        opt.value = cities[i];
        opt.textContent = cities[i] + " (" + counts.get(cities[i]) + ")";
        citySelect.appendChild(opt);
      }

      if (state.city && !counts.has(state.city)) {
        const extra = document.createElement("option");
        extra.value = state.city;
        extra.textContent = state.city + " (0)";
        citySelect.appendChild(extra);
      }
      citySelect.value = state.city;
    }

    const stream = global.CurvedJobStream.create({
      config: userConfig && userConfig.streamConfig,
      sectionEl: sectionEl,
      trackEl: trackEl,
      viewportEl: viewportEl,
      shellEl: shellEl,
      stageEl: stageEl,
      railsController: railsController,
      onResetFilters: function () {
        resetFilters();
      },
      onProgress: function (info) {
        if (mobileProgressFill) {
          const pct = Math.max(0, Math.min(100, (info.progress || 0) * 100));
          mobileProgressFill.style.transform = "scaleX(" + (pct / 100).toFixed(4) + ")";
        }

        if (!info || !info.totalJobs) {
          if (jumpStartBtn) jumpStartBtn.hidden = true;
          return;
        }

        const firstJobNum = info.activeRowIndex * info.perRow + 1;
        const lastJobNum = Math.min(info.totalJobs, firstJobNum + info.perRow - 1);
        const rangeText =
          firstJobNum === lastJobNum
            ? "#" + firstJobNum + " / " + info.totalJobs
            : "#" + firstJobNum + "–" + lastJobNum + " / " + info.totalJobs;

        resultsCountEl.textContent = rangeText;

        if (jumpStartBtn) {
          const awayFromStart = info.activeRowIndex > 0;
          jumpStartBtn.hidden = !awayFromStart;
        }
      },
      cardActions: {
        onCityClick: function (city) {
          state.city = state.city === city ? "" : city;
          citySelect.value = state.city;
          applyFilters(true);
        },
        onCompanyClick: function (company) {
          state.q = state.q.toLowerCase() === company.toLowerCase() ? "" : company;
          searchInput.value = state.q;
          applyFilters(true);
        }
      }
    });

    function applyFilters(resetScroll) {
      syncUrlParams();
      const hasFilter = Boolean(state.city || state.q);
      clearSearchBtn.classList.toggle("visible", Boolean(state.q));
      resetFiltersBtn.hidden = !hasFilter;

      const needle = state.q.toLowerCase();
      const filtered = allFresherJobs.filter(function (job) {
        if (state.city && job.city !== state.city) return false;
        if (needle) {
          const t = String(job.title || "").toLowerCase();
          const c = String(job.company || "").toLowerCase();
          if (!t.includes(needle) && !c.includes(needle)) return false;
        }
        return true;
      });

      resultsCountEl.textContent =
        filtered.length === allFresherJobs.length
          ? allFresherJobs.length + " roles"
          : filtered.length + " / " + allFresherJobs.length;

      stream.setJobs(filtered, resetScroll);
    }

    function resetFilters() {
      state.city = "";
      state.q = "";
      searchInput.value = "";
      citySelect.value = "";
      applyFilters(true);
    }

    searchInput.addEventListener("input", function () {
      state.q = searchInput.value.trim();
      applyFilters(true);
    });

    clearSearchBtn.addEventListener("click", function () {
      state.q = "";
      searchInput.value = "";
      searchInput.focus();
      applyFilters(true);
    });

    citySelect.addEventListener("change", function () {
      state.city = citySelect.value;
      applyFilters(true);
    });

    resetFiltersBtn.addEventListener("click", resetFilters);
    jumpStartBtn.addEventListener("click", function () {
      stream.scrollToStart();
    });

    document.addEventListener("keydown", function (e) {
      const tag = (document.activeElement && document.activeElement.tagName) || "";
      const isField = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (e.key === "/" && !isField && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === "Escape" && document.activeElement === searchInput && state.q) {
        state.q = "";
        searchInput.value = "";
        applyFilters(true);
      }
    });

    readUrlParams();
    searchInput.value = state.q;

    fetch(dataUrl)
      .then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status);
        return res.json();
      })
      .then(function (rawJobs) {
        allFresherJobs = buildFresherFeed(rawJobs);
        populateCityDropdown(allFresherJobs);
        applyFilters(false);
      })
      .catch(function (err) {
        resultsCountEl.textContent = "Load error";
        stageEl.innerHTML =
          "<div class='stream-empty'>" +
            "<h2>Could not load job feed</h2>" +
            "<p>" + String(err && err.message ? err.message : err) + "</p>" +
          "</div>";
      });

    return {
      updateConfig: stream.updateConfig,
      getConfig: stream.getConfig,
      resetFilters: resetFilters
    };
  }

  global.JobFeedSection = {
    mount: mountJobFeedSection
  };
})(window);
