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
        "<linearGradient id='curvedRailStrokeGrad' x1='0' y1='1' x2='0' y2='0'>" +
          "<stop offset='0%' stop-color='#ffffff' stop-opacity='0.0'/>" +
          "<stop offset='6%' stop-color='#ffffff' stop-opacity='0.92'/>" +
          "<stop offset='28%' stop-color='#d8ccff' stop-opacity='0.85'/>" +
          "<stop offset='64%' stop-color='#c4b0ff' stop-opacity='0.32'/>" +
          "<stop offset='92%' stop-color='#eae5ff' stop-opacity='0.0'/>" +
        "</linearGradient>" +
        "<linearGradient id='curvedRailGlowGrad' x1='0' y1='1' x2='0' y2='0'>" +
          "<stop offset='0%' stop-color='#a78bfa' stop-opacity='0.0'/>" +
          "<stop offset='7%' stop-color='#a78bfa' stop-opacity='0.48'/>" +
          "<stop offset='40%' stop-color='#c4b5fd' stop-opacity='0.34'/>" +
          "<stop offset='78%' stop-color='#d8ccff' stop-opacity='0.06'/>" +
          "<stop offset='100%' stop-color='#eae5ff' stop-opacity='0.0'/>" +
        "</linearGradient>" +
        "<filter id='curvedRailSoftBlur' x='-30%' y='-15%' width='160%' height='130%'>" +
          "<feGaussianBlur stdDeviation='7'/>" +
        "</filter>" +
      "</defs>" +
      "<path id='rail-glow-left' fill='none' stroke='url(#curvedRailGlowGrad)' stroke-width='10' stroke-linecap='round' filter='url(#curvedRailSoftBlur)'/>" +
      "<path id='rail-glow-right' fill='none' stroke='url(#curvedRailGlowGrad)' stroke-width='10' stroke-linecap='round' filter='url(#curvedRailSoftBlur)'/>" +
      "<path id='rail-core-left' fill='none' stroke='url(#curvedRailStrokeGrad)' stroke-width='2' stroke-linecap='round'/>" +
      "<path id='rail-core-right' fill='none' stroke='url(#curvedRailStrokeGrad)' stroke-width='2' stroke-linecap='round'/>";

    const glowLeft = svg.querySelector("#rail-glow-left");
    const glowRight = svg.querySelector("#rail-glow-right");
    const coreLeft = svg.querySelector("#rail-core-left");
    const coreRight = svg.querySelector("#rail-core-right");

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

    function updateRails(metrics, config, sampleOuterCurve) {
      if (!metrics || metrics.width <= 0 || metrics.height <= 0) return;
      svg.setAttribute("viewBox", "0 0 " + metrics.width + " " + metrics.height);

      if (metrics.isMobile) {
        glowLeft.setAttribute("d", "");
        glowRight.setAttribute("d", "");
        coreLeft.setAttribute("d", "");
        coreRight.setAttribute("d", "");
        return;
      }

      const samples = 28;
      const leftPts = [];
      const rightPts = [];

      for (let i = 0; i <= samples; i++) {
        /* Trace from slightly below foreground (-0.08) up to horizon (0.94) */
        const depth = -0.08 + (i / samples) * 1.02;
        leftPts.push(sampleOuterCurve(-1, depth, metrics, config));
        rightPts.push(sampleOuterCurve(1, depth, metrics, config));
      }

      const dLeft = buildPathData(leftPts);
      const dRight = buildPathData(rightPts);

      glowLeft.setAttribute("d", dLeft);
      coreLeft.setAttribute("d", dLeft);
      glowRight.setAttribute("d", dRight);
      coreRight.setAttribute("d", dRight);
    }

    return {
      el: svg,
      updateRails: updateRails
    };
  }

  global.AtmosphericBackground = {
    createBackdrop: createAtmosphericBackground,
    createRails: createCurvedRailsOverlay
  };
})(window);
