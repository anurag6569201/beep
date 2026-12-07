/* ==========================================================================
   AtmosphericBackground Component
   Pure CSS atmospheric dome + subtle curved outer boundary perspective rails
   synced to the exact nonlinear curvature of PerspectiveRow.
   ========================================================================== */
(function (global) {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function createAtmosphericBackground() {
    const bg = document.createElement("div");
    bg.className = "atmospheric-bg";
    bg.setAttribute("aria-hidden", "true");

    const leftArc = document.createElement("div");
    leftArc.className = "atmo-dome-arc atmo-dome-arc--left";

    const rightArc = document.createElement("div");
    rightArc.className = "atmo-dome-arc atmo-dome-arc--right";

    bg.appendChild(leftArc);
    bg.appendChild(rightArc);
    return bg;
  }

  function createCurvedRailsOverlay() {
    const svg = document.createElementNS(SVG_NS, "svg");
    svg.setAttribute("class", "curved-rails-svg");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("preserveAspectRatio", "none");

    svg.innerHTML =
      "<defs>" +
        "<linearGradient id='curvedRailStrokeGrad' x1='0' y1='0' x2='0' y2='1'>" +
          "<stop offset='0%' stop-color='#eae5ff' stop-opacity='0.08'/>" +
          "<stop offset='18%' stop-color='#d2c4ff' stop-opacity='0.42'/>" +
          "<stop offset='64%' stop-color='#cfc0ff' stop-opacity='0.78'/>" +
          "<stop offset='93%' stop-color='#ffffff' stop-opacity='0.9'/>" +
          "<stop offset='100%' stop-color='#ffffff' stop-opacity='0.0'/>" +
        "</linearGradient>" +
        "<linearGradient id='curvedRailGlowGrad' x1='0' y1='0' x2='0' y2='1'>" +
          "<stop offset='0%' stop-color='#eae5ff' stop-opacity='0.0'/>" +
          "<stop offset='22%' stop-color='#d8ccff' stop-opacity='0.14'/>" +
          "<stop offset='60%' stop-color='#c4b5fd' stop-opacity='0.32'/>" +
          "<stop offset='93%' stop-color='#a78bfa' stop-opacity='0.44'/>" +
          "<stop offset='100%' stop-color='#a78bfa' stop-opacity='0.0'/>" +
        "</linearGradient>" +
        "<linearGradient id='curvedRailProgressGrad' x1='0' y1='0' x2='0' y2='1'>" +
          "<stop offset='0%' stop-color='#8b5cf6' stop-opacity='0.35'/>" +
          "<stop offset='14%' stop-color='#6d3cf6' stop-opacity='0.88'/>" +
          "<stop offset='58%' stop-color='#5424e3' stop-opacity='0.96'/>" +
          "<stop offset='94%' stop-color='#3712a8' stop-opacity='1.0'/>" +
          "<stop offset='100%' stop-color='#2a0c85' stop-opacity='0.85'/>" +
        "</linearGradient>" +
        "<linearGradient id='curvedRailProgressGlowGrad' x1='0' y1='0' x2='0' y2='1'>" +
          "<stop offset='0%' stop-color='#7c3aed' stop-opacity='0.12'/>" +
          "<stop offset='30%' stop-color='#6538f5' stop-opacity='0.48'/>" +
          "<stop offset='85%' stop-color='#4c1d95' stop-opacity='0.58'/>" +
          "<stop offset='100%' stop-color='#3b0764' stop-opacity='0.25'/>" +
        "</linearGradient>" +
        "<filter id='curvedRailSoftBlur' x='-30%' y='-15%' width='160%' height='130%'>" +
          "<feGaussianBlur stdDeviation='7'/>" +
        "</filter>" +
        "<filter id='curvedRailDotGlow' x='-120%' y='-120%' width='340%' height='340%'>" +
          "<feGaussianBlur stdDeviation='3.5' result='blur'/>" +
          "<feMerge><feMergeNode in='blur'/><feMergeNode in='SourceGraphic'/></feMerge>" +
        "</filter>" +
      "</defs>" +
      "<path id='rail-glow-left' fill='none' stroke='url(#curvedRailGlowGrad)' stroke-width='10' stroke-linecap='round' filter='url(#curvedRailSoftBlur)'/>" +
      "<path id='rail-glow-right' fill='none' stroke='url(#curvedRailGlowGrad)' stroke-width='10' stroke-linecap='round' filter='url(#curvedRailSoftBlur)'/>" +
      "<path id='rail-core-left' fill='none' stroke='url(#curvedRailStrokeGrad)' stroke-width='2.2' stroke-linecap='round'/>" +
      "<path id='rail-core-right' fill='none' stroke='url(#curvedRailStrokeGrad)' stroke-width='2.2' stroke-linecap='round'/>" +
      "<path id='rail-prog-glow-left' fill='none' stroke='url(#curvedRailProgressGlowGrad)' stroke-width='11' stroke-linecap='round' filter='url(#curvedRailSoftBlur)' opacity='0'/>" +
      "<path id='rail-prog-glow-right' fill='none' stroke='url(#curvedRailProgressGlowGrad)' stroke-width='11' stroke-linecap='round' filter='url(#curvedRailSoftBlur)' opacity='0'/>" +
      "<path id='rail-prog-left' fill='none' stroke='url(#curvedRailProgressGrad)' stroke-width='3.2' stroke-linecap='round' opacity='0'/>" +
      "<path id='rail-prog-right' fill='none' stroke='url(#curvedRailProgressGrad)' stroke-width='3.2' stroke-linecap='round' opacity='0'/>" +
      "<circle id='rail-dot-left' r='4.2' fill='#4c1d95' stroke='#ffffff' stroke-width='1.8' filter='url(#curvedRailDotGlow)' opacity='0'/>" +
      "<circle id='rail-dot-right' r='4.2' fill='#4c1d95' stroke='#ffffff' stroke-width='1.8' filter='url(#curvedRailDotGlow)' opacity='0'/>";

    const glowLeft = svg.querySelector("#rail-glow-left");
    const glowRight = svg.querySelector("#rail-glow-right");
    const coreLeft = svg.querySelector("#rail-core-left");
    const coreRight = svg.querySelector("#rail-core-right");
    const progGlowLeft = svg.querySelector("#rail-prog-glow-left");
    const progGlowRight = svg.querySelector("#rail-prog-glow-right");
    const progLeft = svg.querySelector("#rail-prog-left");
    const progRight = svg.querySelector("#rail-prog-right");
    const dotLeft = svg.querySelector("#rail-dot-left");
    const dotRight = svg.querySelector("#rail-dot-right");

    let leftLen = 0;
    let rightLen = 0;
    let isHidden = false;
    let lastProgress = -1;
    let currentProgress = 0;
    let pulseTimer = null;

    function buildPathData(points) {
      if (!points.length) return "";
      let d = "M " + points[0].x.toFixed(1) + " " + points[0].y.toFixed(1);
      for (let i = 1; i < points.length; i++) {
        const prev = points[i - 1];
        const curr = points[i];
        const midX = (prev.x + curr.x) * 0.5;
        const midY = (prev.y + curr.y) * 0.5;
        d += " Q " + prev.x.toFixed(1) + " " + prev.y.toFixed(1) + " " + midX.toFixed(1) + " " + midY.toFixed(1);
      }
      const last = points[points.length - 1];
      d += " L " + last.x.toFixed(1) + " " + last.y.toFixed(1);
      return d;
    }

    function applyProgressVisual(progress, force) {
      const clamped = progress < 0 ? 0 : progress > 1 ? 1 : progress;
      currentProgress = clamped;

      if (isHidden || leftLen <= 0 || rightLen <= 0) {
        progLeft.setAttribute("opacity", "0");
        progRight.setAttribute("opacity", "0");
        progGlowLeft.setAttribute("opacity", "0");
        progGlowRight.setAttribute("opacity", "0");
        dotLeft.setAttribute("opacity", "0");
        dotRight.setAttribute("opacity", "0");
        return;
      }

      if (!force && Math.abs(clamped - lastProgress) < 0.0004) return;
      lastProgress = clamped;

      const visibleProg = clamped > 0.002;
      const lineOpacity = visibleProg ? Math.min(1, 0.35 + clamped * 0.65).toFixed(3) : "0";
      const glowOpacity = visibleProg ? Math.min(0.95, 0.25 + clamped * 0.7).toFixed(3) : "0";
      const leftOffset = (leftLen * (1 - clamped)).toFixed(2);
      const rightOffset = (rightLen * (1 - clamped)).toFixed(2);

      progLeft.style.strokeDashoffset = leftOffset;
      progRight.style.strokeDashoffset = rightOffset;
      progGlowLeft.style.strokeDashoffset = leftOffset;
      progGlowRight.style.strokeDashoffset = rightOffset;

      progLeft.setAttribute("opacity", lineOpacity);
      progRight.setAttribute("opacity", lineOpacity);
      progGlowLeft.setAttribute("opacity", glowOpacity);
      progGlowRight.setAttribute("opacity", glowOpacity);

      /* Deepen stroke slightly as progress grows so the rail visibly darkens */
      const strokeW = (2.6 + clamped * 1.4).toFixed(2);
      progLeft.setAttribute("stroke-width", strokeW);
      progRight.setAttribute("stroke-width", strokeW);

      if (visibleProg && typeof progLeft.getPointAtLength === "function") {
        const ptL = progLeft.getPointAtLength(leftLen * clamped);
        const ptR = progRight.getPointAtLength(rightLen * clamped);
        dotLeft.setAttribute("cx", ptL.x.toFixed(1));
        dotLeft.setAttribute("cy", ptL.y.toFixed(1));
        dotRight.setAttribute("cx", ptR.x.toFixed(1));
        dotRight.setAttribute("cy", ptR.y.toFixed(1));
        const dotOpacity = Math.min(1, 0.45 + clamped * 0.55).toFixed(3);
        dotLeft.setAttribute("opacity", dotOpacity);
        dotRight.setAttribute("opacity", dotOpacity);
      } else {
        dotLeft.setAttribute("opacity", "0");
        dotRight.setAttribute("opacity", "0");
      }
    }

    function triggerLapPulse() {
      if (isHidden) return;
      svg.classList.remove("is-lap-pulse");
      /* Reflow to restart subtle lap shimmer */
      void svg.getBoundingClientRect();
      svg.classList.add("is-lap-pulse");
      if (pulseTimer) window.clearTimeout(pulseTimer);
      pulseTimer = window.setTimeout(function () {
        svg.classList.remove("is-lap-pulse");
      }, 650);
    }

    function updateRails(metrics, config, sampleOuterCurve) {
      if (!metrics || metrics.width <= 0 || metrics.height <= 0) return;
      svg.setAttribute("viewBox", "0 0 " + metrics.width + " " + metrics.height);

      if (metrics.isMobile) {
        isHidden = true;
        leftLen = 0;
        rightLen = 0;
        glowLeft.setAttribute("d", "");
        glowRight.setAttribute("d", "");
        coreLeft.setAttribute("d", "");
        coreRight.setAttribute("d", "");
        progGlowLeft.setAttribute("d", "");
        progGlowRight.setAttribute("d", "");
        progLeft.setAttribute("d", "");
        progRight.setAttribute("d", "");
        applyProgressVisual(currentProgress, true);
        return;
      }

      isHidden = false;
      const samples = 28;
      const leftPts = [];
      const rightPts = [];

      /* Trace from TOP horizon (0.94) down to BOTTOM foreground (-0.08)
         so stroke-dashoffset fills and darkens naturally top-to-bottom */
      for (let i = 0; i <= samples; i++) {
        const depth = 0.94 - (i / samples) * 1.02;
        leftPts.push(sampleOuterCurve(-1, depth, metrics, config));
        rightPts.push(sampleOuterCurve(1, depth, metrics, config));
      }

      const dLeft = buildPathData(leftPts);
      const dRight = buildPathData(rightPts);

      glowLeft.setAttribute("d", dLeft);
      coreLeft.setAttribute("d", dLeft);
      glowRight.setAttribute("d", dRight);
      coreRight.setAttribute("d", dRight);

      progGlowLeft.setAttribute("d", dLeft);
      progLeft.setAttribute("d", dLeft);
      progGlowRight.setAttribute("d", dRight);
      progRight.setAttribute("d", dRight);

      leftLen = typeof progLeft.getTotalLength === "function" ? progLeft.getTotalLength() : 0;
      rightLen = typeof progRight.getTotalLength === "function" ? progRight.getTotalLength() : 0;

      if (leftLen > 0) {
        const dl = leftLen.toFixed(2);
        progLeft.style.strokeDasharray = dl;
        progGlowLeft.style.strokeDasharray = dl;
      }
      if (rightLen > 0) {
        const dr = rightLen.toFixed(2);
        progRight.style.strokeDasharray = dr;
        progGlowRight.style.strokeDasharray = dr;
      }

      applyProgressVisual(currentProgress, true);
    }

    return {
      el: svg,
      updateRails: updateRails,
      updateProgress: function (progress) {
        applyProgressVisual(progress, false);
      },
      triggerLapPulse: triggerLapPulse
    };
  }

  global.AtmosphericBackground = {
    createBackdrop: createAtmosphericBackground,
    createRails: createCurvedRailsOverlay
  };
})(window);
