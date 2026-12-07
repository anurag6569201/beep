/* ==========================================================================
   CurvedJobStream Component
   Virtualized, scroll-driven 3D curved job stream:
   - Scrolling down moves existing cards smoothly UP along curved trajectories
     toward the distant horizon while new cards enter from the bottom foreground.
   - Scrolling up reverses naturally.
   - Only renders visible rows in the DOM for smooth 60 FPS on large datasets.
   - Keyboard focus automatically brings focused cards into crisp foreground.
   ========================================================================== */
(function (global) {
  "use strict";

  const DEFAULT_CONFIG = {
    perspectiveIntensity: 1120,
    curvature: 1.0,
    fadeDistance: 0.32,
    rowSpacing: 1.0,
    maxVisibleRows: 6,
    animationIntensity: 1.0
  };

  function createCurvedJobStream(options) {
    const config = Object.assign({}, DEFAULT_CONFIG, options && options.config);
    const trackEl = options.trackEl;
    const viewportEl = options.viewportEl;
    const shellEl = options.shellEl;
    const stageEl = options.stageEl;
    const railsController = options.railsController;
    const sectionEl = options.sectionEl;
    const onResetFilters = options.onResetFilters;
    const onProgress = options.onProgress || null;
    const cardActions = options.cardActions || null;

    const reducedMotionMQ =
      window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");

    let jobs = [];
    let rows = [];
    let activeNodes = new Map();
    let isMobile = false;
    let isTablet = false;
    let renderedMobile = null;
    let isReducedMotion = Boolean(reducedMotionMQ && reducedMotionMQ.matches);

    let metrics = {
      width: 1440,
      height: 680,
      rowBaseWidth: 1220,
      frontY: 500,
      verticalSpan: 440,
      entryDrop: 210,
      pixelsPerRow: 210,
      isMobile: false,
      isTablet: false
    };

    let currentScrollRow = 0;
    let targetScrollRow = 0;
    let rafId = null;
    let needsRender = true;
    let trackTopDoc = 0;
    let hasInitializedLoop = false;
    let lastLoopProgress = null;

    function chunkJobsIntoRows(list, perRow) {
      const out = [];
      for (let i = 0; i < list.length; i += perRow) {
        out.push(list.slice(i, i + perRow));
      }
      return out;
    }

    function computeMetrics() {
      const vw = window.innerWidth || 1440;
      const shellRect = shellEl.getBoundingClientRect();
      const sw = Math.max(320, shellRect.width || vw);
      const sh = Math.max(420, shellRect.height || window.innerHeight * 0.72);

      isMobile = vw < 720;
      isTablet = vw >= 720 && vw < 1100;

      /* Full-width immersive row width matching desktop reference without cramped side margins */
      const rowBaseWidth = isMobile
        ? Math.min(sw - 28, 520)
        : isTablet
          ? Math.min(sw - 56, 940)
          : Math.min(sw * 0.88, 1520);

      const cardApproxH = isMobile ? 168 : isTablet ? 124 : 132;
      const frontY = Math.max(cardApproxH * 1.15, sh - cardApproxH - (isMobile ? 28 : 34));
      const horizonY = isMobile ? 22 : 18;
      const verticalSpan = Math.max(220, frontY - horizonY);

      metrics = {
        width: sw,
        height: sh,
        rowBaseWidth: rowBaseWidth,
        frontY: frontY,
        verticalSpan: verticalSpan,
        entryDrop: Math.max(150, cardApproxH * 1.45),
        pixelsPerRow: Math.round((isMobile ? 210 : 230) * config.rowSpacing),
        isMobile: isMobile,
        isTablet: isTablet
      };

      stageEl.style.setProperty("--row-base-width", Math.round(rowBaseWidth) + "px");
      const effectivePerspective = isMobile
        ? Math.round(config.perspectiveIntensity * 0.82)
        : isTablet
          ? Math.round(config.perspectiveIntensity * 0.92)
          : Math.round(config.perspectiveIntensity);
      stageEl.style.setProperty("--stream-perspective", effectivePerspective + "px");

      const trackRect = trackEl.getBoundingClientRect();
      trackTopDoc = trackRect.top + (window.scrollY || window.pageYOffset || 0);

      if (railsController) {
        railsController.updateRails(metrics, config, global.PerspectiveRow.sampleOuterCurve);
      }
    }

    function getVisibleCount() {
      return isMobile
        ? Math.min(4, Math.max(3, Math.round(config.maxVisibleRows) - 2))
        : Math.max(3, Math.round(config.maxVisibleRows));
    }

    function isLoopEnabled() {
      return !isReducedMotion && rows.length >= getVisibleCount() + 2;
    }

    function getLoopGeometry() {
      const totalRows = rows.length;
      const cycleHeight = Math.max(1, totalRows * metrics.pixelsPerRow);
      /* Keep generous bidirectional buffer even on medium-sized filtered feeds */
      const minLaps = Math.max(3, Math.ceil(6000 / cycleHeight));
      const loopLaps = minLaps % 2 === 0 ? minLaps + 1 : minLaps;
      const anchorLap = Math.floor(loopLaps / 2);
      return {
        cycleHeight: cycleHeight,
        loopLaps: loopLaps,
        anchorLap: anchorLap,
        anchorScrollY: trackTopDoc + anchorLap * cycleHeight
      };
    }

    function updateTrackHeight() {
      if (isReducedMotion) {
        trackEl.style.height = "auto";
        return;
      }
      const vh = viewportEl.getBoundingClientRect().height || window.innerHeight || 800;
      if (isLoopEnabled()) {
        const geom = getLoopGeometry();
        trackEl.style.height = Math.ceil(vh + geom.loopLaps * geom.cycleHeight) + "px";
        return;
      }
      const scrollableRows = Math.max(0, rows.length - 1);
      const totalHeight = Math.ceil(vh + scrollableRows * metrics.pixelsPerRow);
      trackEl.style.height = totalHeight + "px";
    }

    function clearStage() {
      activeNodes.clear();
      stageEl.innerHTML = "";
    }

    function emitProgress(progress, activeRowIndex, looping) {
      if (railsController && railsController.updateProgress) {
        railsController.updateProgress(progress);
      }
      if (onProgress) {
        onProgress({
          progress: progress,
          activeRowIndex: activeRowIndex,
          totalRows: rows.length,
          totalJobs: jobs.length,
          perRow: isMobile ? 1 : 2,
          isLooping: looping
        });
      }
    }

    function renderEmptyState() {
      clearStage();
      emitProgress(0, 0, false);
      const empty = document.createElement("div");
      empty.className = "stream-empty";

      const h2 = document.createElement("h2");
      h2.textContent = "No matching fresher roles";

      const p = document.createElement("p");
      p.textContent = "Try clearing your search or selecting another city.";

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "stream-empty-btn";
      btn.textContent = "Reset filters";
      btn.addEventListener("click", function () {
        if (onResetFilters) onResetFilters();
      });

      empty.appendChild(h2);
      empty.appendChild(p);
      empty.appendChild(btn);
      stageEl.appendChild(empty);
    }

    function renderReducedMotionGrid() {
      clearStage();
      if (!jobs.length) {
        renderEmptyState();
        return;
      }
      const frag = document.createDocumentFragment();
      for (let i = 0; i < rows.length; i++) {
        const rowComp = global.PerspectiveRow.create(
          rows[i],
          isMobile,
          jobs.length === 1,
          cardActions,
          { isStartRow: i === 0, isLooping: false }
        );
        frag.appendChild(rowComp.el);
      }
      stageEl.appendChild(frag);
      emitProgress(0, 0, false);
    }

    function wrapScrollIfNeeded() {
      if (!isLoopEnabled()) return;
      const geom = getLoopGeometry();
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const elapsed = scrollY - trackTopDoc;
      const lowEdge = geom.cycleHeight * 0.35;
      const highEdge = geom.cycleHeight * (geom.loopLaps - 0.35);

      let targetY = null;
      if (elapsed < lowEdge) {
        targetY = scrollY + geom.cycleHeight;
      } else if (elapsed > highEdge) {
        targetY = scrollY - geom.cycleHeight;
      }

      if (targetY !== null) {
        window.scrollTo(0, targetY);
        const appliedDelta = (window.scrollY || window.pageYOffset || 0) - scrollY;
        if (Math.abs(appliedDelta) > 1) {
          const rowShift = appliedDelta / metrics.pixelsPerRow;
          currentScrollRow += rowShift;
          targetScrollRow += rowShift;
        }
      }
    }

    function readScrollTarget() {
      if (rows.length <= 1) return 0;
      if (isLoopEnabled()) {
        wrapScrollIfNeeded();
        const scrollY = window.scrollY || window.pageYOffset || 0;
        const elapsed = Math.max(0, scrollY - trackTopDoc);
        return elapsed / metrics.pixelsPerRow;
      }
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const elapsed = Math.max(0, scrollY - trackTopDoc);
      const maxScroll = Math.max(0, rows.length - 1);
      return Math.min(maxScroll, elapsed / metrics.pixelsPerRow);
    }

    function renderFrame(scrollRow) {
      if (isReducedMotion) return;
      if (!rows.length) return;

      const totalRows = rows.length;
      const visibleCount = getVisibleCount();
      const looping = isLoopEnabled();
      /* Depth step between consecutive rows (e.g. 5 visible steps on desktop, 3 on mobile) */
      const depthStep = 1.0 / ((visibleCount - 1) * config.rowSpacing);

      const minSlotOffset = -1; /* 1 row smoothly entering below foreground */
      const maxSlotOffset = visibleCount; /* rows receding up to horizon */
      const baseIndex = Math.floor(scrollRow);
      const frac = scrollRow - baseIndex;

      const neededKeys = new Set();

      for (let offset = minSlotOffset; offset <= maxSlotOffset; offset++) {
        /* Exact continuous depth value d for this row slot */
        const d = (offset + frac) * depthStep;
        if (d < -0.34 || d > 1.05) continue;

        /* When scrolling down (scrollRow increases):
           - existing rows move UP (d increases -> toward distant horizon)
           - new rows (offset = -1 -> 0) enter smoothly from bottom foreground
           - in closed-loop mode, indices wrap continuously 0..N-1 -> 0..N-1 */
        const rawSlotIdx = baseIndex - offset;
        let rawIdx;
        if (looping) {
          rawIdx = ((rawSlotIdx % totalRows) + totalRows) % totalRows;
        } else {
          if (rawSlotIdx < 0 || rawSlotIdx >= totalRows) continue;
          rawIdx = rawSlotIdx;
        }

        /* Stable unique key per virtual stream position */
        const key = String(rawIdx);
        if (neededKeys.has(key)) continue;
        neededKeys.add(key);

        let entry = activeNodes.get(key);
        if (!entry) {
          const isSingleTotal = totalRows === 1 && rows[rawIdx].length === 1;
          const rowComp = global.PerspectiveRow.create(
            rows[rawIdx],
            isMobile,
            isSingleTotal,
            cardActions,
            { isStartRow: rawIdx === 0, isLooping: looping }
          );
          rowComp.el.dataset.streamIndex = key;
          stageEl.appendChild(rowComp.el);
          entry = { comp: rowComp, rawIdx: rawIdx };
          activeNodes.set(key, entry);
        }

        const pose = global.PerspectiveRow.computePose(d, metrics, config);
        entry.comp.applyPose(pose);
      }

      /* Recycle rows that left the visible depth window */
      activeNodes.forEach(function (entry, key) {
        if (!neededKeys.has(key)) {
          if (entry.comp.el.parentNode) {
            entry.comp.el.parentNode.removeChild(entry.comp.el);
          }
          activeNodes.delete(key);
        }
      });

      /* Compute loop/scroll progress for side-rail darkening & UI readout */
      let progress = 0;
      let activeRowIndex = 0;
      if (looping) {
        const loopPos = ((scrollRow % totalRows) + totalRows) % totalRows;
        progress = loopPos / totalRows;
        activeRowIndex = Math.round(loopPos) % totalRows;

        /* Subtle shimmer pulse on the side rails when completing a full loop */
        if (lastLoopProgress !== null && lastLoopProgress > 0.85 && progress < 0.15) {
          if (railsController && railsController.triggerLapPulse) {
            railsController.triggerLapPulse();
          }
        }
        lastLoopProgress = progress;
      } else {
        progress = totalRows <= 1 ? 0 : Math.max(0, Math.min(1, scrollRow / (totalRows - 1)));
        activeRowIndex = Math.max(0, Math.min(totalRows - 1, Math.round(scrollRow)));
        lastLoopProgress = null;
      }

      emitProgress(progress, activeRowIndex, looping);
    }

    function tick() {
      rafId = null;
      if (isReducedMotion) return;

      targetScrollRow = readScrollTarget();
      const diff = targetScrollRow - currentScrollRow;

      /* Responsive smoothing without lag or jitter */
      if (Math.abs(diff) > 0.0008) {
        currentScrollRow += diff * 0.24;
        renderFrame(currentScrollRow);
        rafId = window.requestAnimationFrame(tick);
      } else if (needsRender || Math.abs(diff) > 0) {
        currentScrollRow = targetScrollRow;
        needsRender = false;
        renderFrame(currentScrollRow);
      }
    }

    function scheduleRender() {
      needsRender = true;
      if (!rafId && !isReducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      }
    }

    function scrollToStart() {
      if (isReducedMotion || !rows.length) {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (isLoopEnabled()) {
        const totalRows = rows.length;
        const loopPos = ((currentScrollRow % totalRows) + totalRows) % totalRows;
        /* Shortest path around the closed loop back to Row 0 */
        let deltaRows = -loopPos;
        if (loopPos > totalRows * 0.5) {
          deltaRows = totalRows - loopPos;
        }
        const currY = window.scrollY || window.pageYOffset || 0;
        const targetY = Math.max(0, currY + deltaRows * metrics.pixelsPerRow);
        window.scrollTo({ top: targetY, behavior: "smooth" });
        return;
      }
      window.scrollTo({ top: Math.max(0, trackTopDoc), behavior: "smooth" });
    }

    function handleFocusIn(e) {
      if (isReducedMotion || !rows.length) return;
      const rowEl = e.target && e.target.closest ? e.target.closest(".perspective-row") : null;
      if (!rowEl || rowEl.dataset.streamIndex === undefined) return;
      const rawIdx = Number(rowEl.dataset.streamIndex);
      if (!Number.isFinite(rawIdx) || rawIdx < 0) return;

      /* Bring keyboard-focused row cleanly into the sharp foreground zone */
      if (isLoopEnabled()) {
        const totalRows = rows.length;
        const loopPos = ((currentScrollRow % totalRows) + totalRows) % totalRows;
        let delta = rawIdx - loopPos;
        if (delta > totalRows * 0.5) delta -= totalRows;
        if (delta < -totalRows * 0.5) delta += totalRows;
        if (Math.abs(delta) > 0.45) {
          const currY = window.scrollY || window.pageYOffset || 0;
          window.scrollTo({ top: Math.max(0, currY + delta * metrics.pixelsPerRow), behavior: "smooth" });
        }
        return;
      }

      const desiredScrollY = trackTopDoc + rawIdx * metrics.pixelsPerRow;
      if (Math.abs((window.scrollY || 0) - desiredScrollY) > metrics.pixelsPerRow * 0.45) {
        window.scrollTo({ top: Math.max(0, desiredScrollY), behavior: "smooth" });
      }
    }

    function rebuildLayout(resetScroll) {
      const prevRowsLen = rows.length;
      const prevLoopPos =
        prevRowsLen > 0
          ? ((currentScrollRow % prevRowsLen) + prevRowsLen) % prevRowsLen
          : 0;

      computeMetrics();
      const layoutModeChanged = renderedMobile !== isMobile;
      renderedMobile = isMobile;

      const perRow = isMobile ? 1 : 2;
      rows = chunkJobsIntoRows(jobs, perRow);
      sectionEl.classList.toggle("is-reduced-motion", isReducedMotion);
      updateTrackHeight();

      if (isReducedMotion) {
        if (resetScroll) window.scrollTo(0, 0);
        renderReducedMotionGrid();
        return;
      }

      if (!rows.length) {
        if (resetScroll) window.scrollTo(0, 0);
        renderEmptyState();
        return;
      }

      if (layoutModeChanged || resetScroll || activeNodes.size === 0) {
        clearStage();
      }

      if (isLoopEnabled()) {
        const geom = getLoopGeometry();
        if (resetScroll || !hasInitializedLoop) {
          hasInitializedLoop = true;
          lastLoopProgress = null;
          window.scrollTo(0, geom.anchorScrollY);
          currentScrollRow = geom.anchorLap * rows.length;
          targetScrollRow = currentScrollRow;
        } else if (layoutModeChanged) {
          const preservedRow = Math.min(rows.length - 1, Math.round(prevLoopPos));
          window.scrollTo(0, geom.anchorScrollY + preservedRow * metrics.pixelsPerRow);
          currentScrollRow = geom.anchorLap * rows.length + preservedRow;
          targetScrollRow = currentScrollRow;
        } else {
          currentScrollRow = readScrollTarget();
          targetScrollRow = currentScrollRow;
        }
      } else {
        hasInitializedLoop = false;
        lastLoopProgress = null;
        if (resetScroll) {
          window.scrollTo(0, 0);
        }
        currentScrollRow = readScrollTarget();
        targetScrollRow = currentScrollRow;
      }

      renderFrame(currentScrollRow);
    }

    function setJobs(nextJobs, resetScroll) {
      jobs = Array.isArray(nextJobs) ? nextJobs : [];
      clearStage();
      rebuildLayout(Boolean(resetScroll));
    }

    function updateConfig(patch) {
      Object.assign(config, patch || {});
      rebuildLayout(false);
    }

    /* Listeners */
    window.addEventListener("scroll", scheduleRender, { passive: true });
    stageEl.addEventListener("focusin", handleFocusIn);

    let resizeTimer = null;
    function onResize() {
      if (resizeTimer) window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        rebuildLayout(false);
      }, 60);
    }
    window.addEventListener("resize", onResize, { passive: true });

    if (typeof ResizeObserver !== "undefined") {
      const ro = new ResizeObserver(function () {
        const nextMobile = (window.innerWidth || 1440) < 720;
        if (nextMobile !== renderedMobile) {
          rebuildLayout(false);
          return;
        }
        computeMetrics();
        if (!isReducedMotion && rows.length) {
          renderFrame(currentScrollRow);
        }
      });
      ro.observe(shellEl);
    }

    if (reducedMotionMQ && reducedMotionMQ.addEventListener) {
      reducedMotionMQ.addEventListener("change", function (ev) {
        isReducedMotion = Boolean(ev.matches);
        rebuildLayout(false);
      });
    }

    return {
      setJobs: setJobs,
      updateConfig: updateConfig,
      scrollToStart: scrollToStart,
      getConfig: function () {
        return Object.assign({}, config);
      },
      refresh: function () {
        rebuildLayout(false);
      }
    };
  }

  global.CurvedJobStream = {
    DEFAULT_CONFIG: DEFAULT_CONFIG,
    create: createCurvedJobStream
  };
})(window);
