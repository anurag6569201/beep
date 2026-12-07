/* ==========================================================================
   PerspectiveRow Component & Nonlinear 3D Curved Trajectory Math
   Calculates continuous quadratic/cubic 3D depth transforms for each row
   and symmetrical left/right columns so the stream bends along a true
   curved 3D surface (not a rigid tilted plane or straight V-trapezoid).
   ========================================================================== */
(function (global) {
  "use strict";

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  /**
   * Computes nonlinear vertical progress v in [0, 1] from normalized depth d in [0, 1].
   * Rows are generously spaced near the bottom foreground (d = 0) and compress
   * smoothly as they ascend toward the distant horizon (d = 1).
   */
  function verticalCurveProgress(d) {
    const dc = clamp(d, 0, 1.25);
    if (dc <= 1) {
      return 1 - Math.pow(1 - dc, 1.56);
    }
    return 1 + (dc - 1) * 0.28;
  }

  /**
   * Computes the nonlinear outward-bowed half-width ratio (concave-down curve):
   * Wide and gently sloped near foreground (v=0), accelerating smoothly inward
   * via quadratic + cubic curvature terms as v -> 1.
   */
  function curvedWidthFactor(v, curvature, isMobile) {
    const vc = clamp(v, 0, 1.15);
    const k = clamp(curvature, 0.2, 1.8);
    if (isMobile) {
      return Math.max(0.68, 1 - 0.08 * vc - 0.16 * Math.pow(vc, 2.0) * k);
    }
    /* Concave-down curve: d2/dv2 < 0 everywhere -> unmistakable curved arch */
    const linearDrop = 0.10 * vc;
    const quadCurve = 0.22 * Math.pow(vc, 2.0) * k;
    const cubicCurve = 0.16 * Math.pow(vc, 3.0) * k;
    return Math.max(0.44, 1 - linearDrop - quadCurve - cubicCurve);
  }

  /**
   * Computes exact screen-space outer boundary point for the subtle glowing curved
   * side rails so they hug the outer edges of the left/right card columns seamlessly.
   */
  function sampleOuterCurve(side, d, metrics, config) {
    const cx = metrics.width * 0.5;
    const isTablet = metrics.isTablet;
    const baseHalfW = metrics.rowBaseWidth * 0.5;
    const railPad = isTablet ? 20 : 28;
    const pose = computeRowPose(d, metrics, config);
    const visualHalfSpan = Math.max(120, (baseHalfW - pose.colShiftX) * pose.scale);
    const centerY = pose.y + (metrics.isMobile ? 76 : 64) * pose.scale;

    return {
      x: cx + side * (visualHalfSpan + railPad * (0.55 + 0.45 * pose.scale)),
      y: centerY
    };
  }

  /**
   * Computes nonlinear 3D transforms, opacity, and depth blur for a row at depth d.
   * - d = 0.00 : bottom foreground (large, sharp, nearly straight, 100% readable)
   * - d < 0.00 : smoothly entering from below into foreground
   * - d = 1.00 : distant horizon (small, curved back, dissolved into atmosphere)
   */
  function computeRowPose(d, metrics, config) {
    const isMobile = metrics.isMobile;
    const isTablet = metrics.isTablet;
    const anim = config.animationIntensity;
    const curv = config.curvature;
    const perspScale = (config.perspectiveIntensity / 1120) * anim;
    const fadeDist = clamp(config.fadeDistance, 0.15, 0.55);

    /* Smooth bottom-foreground entry when d < 0 */
    if (d < 0) {
      const entry = clamp(-d / 0.34, 0, 1);
      const easeOut = 1 - Math.pow(1 - entry, 2);
      const y = metrics.frontY + easeOut * metrics.entryDrop;
      const scale = 1 + easeOut * (isMobile ? 0.03 : 0.065) * anim;
      const rotX = (isMobile ? 4 : 11) * (1 - easeOut * 0.65) * perspScale;
      const tz = easeOut * (isMobile ? 28 : 65) * perspScale;
      const opacity = clamp(1 - Math.pow(entry, 1.35) * 1.12, 0, 1);
      return {
        y: y,
        z: tz,
        scale: scale,
        rotX: rotX,
        opacity: opacity,
        blur: 0,
        colShiftX: -easeOut * (isMobile ? 0 : 20) * curv,
        colRotY: 0,
        colRotZ: 0,
        zIndex: entry > 0.35 ? 36 : 45,
        interactive: opacity > 0.25
      };
    }

    const v = verticalCurveProgress(d);
    const y = metrics.frontY - v * metrics.verticalSpan;

    /* Nonlinear scale along curved surface */
    const widthRatio = curvedWidthFactor(v, curv, isMobile);
    const scale = isMobile
      ? 1 - (1 - widthRatio) * 0.85
      : 1 - (1 - widthRatio) * 0.94;

    /* Individual row vertical angle ramps smoothly along convex curve */
    const baseFrontRotX = isMobile ? 4 : isTablet ? 9 : 12;
    const maxHorizonRotX = isMobile ? 16 : isTablet ? 32 : 42;
    const rotX = (baseFrontRotX + (maxHorizonRotX - baseFrontRotX) * Math.pow(v, 1.32)) * perspScale;

    /* Nonlinear Z recession away from viewer */
    const maxZ = isMobile ? 110 : isTablet ? 280 : 380;
    const tz = -maxZ * Math.pow(v, 1.48) * perspScale;

    /* Symmetrical per-column curved inward pull + 3D yaw (keeping center seam clean) */
    const colCurveFactor = Math.pow(v, 1.95) * curv * anim;
    const colShiftX = isMobile ? 0 : (isTablet ? 28 : 46) * colCurveFactor;
    const colRotY = isMobile ? 0 : (isTablet ? 6.0 : 9.5) * Math.pow(v, 1.55) * curv * anim;
    const colRotZ = isMobile ? 0 : (isTablet ? 0.5 : 0.8) * Math.pow(v, 1.85) * curv * anim;

    /* Atmospheric fading progression matching Section 6:
       Bottom ~40% (d <= 0.38): crisp & fully opaque
       Middle ~30% (0.38..0.68): gradually softer opacity & micro-blur
       Upper ~20% (0.68..0.88): increasingly transparent & blurred
       Top ~10% (0.88..1.00): dissolves smoothly into white-lavender background */
    const sharpEnd = clamp(1 - fadeDist * 1.9, 0.28, 0.44);
    let opacity = 1;
    let blur = 0;

    if (d > sharpEnd) {
      const t = clamp((d - sharpEnd) / (1.0 - sharpEnd), 0, 1);
      opacity = Math.pow(1 - t, 1.75);
      blur = t > 0.25 ? Math.pow((t - 0.25) / 0.75, 1.5) * (isMobile ? 1.6 : 2.6) : 0;
    }

    if (d > 1.0) {
      opacity = 0;
    }

    return {
      y: y,
      z: tz,
      scale: scale,
      rotX: rotX,
      opacity: opacity,
      blur: blur,
      colShiftX: colShiftX,
      colRotY: colRotY,
      colRotZ: colRotZ,
      zIndex: Math.round(42 - d * 34),
      interactive: opacity > 0.04
    };
  }

  /**
   * Builds a PerspectiveRow DOM node containing 1 or 2 JobCard slots.
   */
  function createPerspectiveRow(jobsPair, isMobile, isSingleTotal, cardActions, rowMeta) {
    const isStartRow = Boolean(rowMeta && rowMeta.isStartRow);
    const isLooping = Boolean(rowMeta && rowMeta.isLooping);

    const rowEl = document.createElement("div");
    rowEl.className =
      "perspective-row" +
      (isMobile ? " perspective-row--single" : "") +
      (!isMobile && isSingleTotal ? " perspective-row--centered-one" : "") +
      (isStartRow ? " perspective-row--start" : "");

    if (isStartRow && isLooping) {
      const seam = document.createElement("div");
      seam.className = "loop-start-seam";
      seam.setAttribute("aria-hidden", "true");
      seam.innerHTML =
        "<span class='loop-start-seam-line'></span>" +
        "<span class='loop-start-seam-pill'>" +
          "<span class='loop-start-seam-dot'></span>" +
          "Start of loop" +
        "</span>" +
        "<span class='loop-start-seam-line'></span>";
      rowEl.appendChild(seam);
    }

    const slots = [];
    for (let idx = 0; idx < jobsPair.length; idx++) {
      const job = jobsPair[idx];
      const side = isMobile || isSingleTotal ? 0 : idx === 0 ? -1 : 1;
      const slot = document.createElement("div");
      slot.className = "card-depth-slot";
      slot.dataset.side = String(side);

      const cardEl = global.JobCard.create(job, cardActions, {
        isStartCard: isStartRow && idx === 0,
        isStartRow: isStartRow
      });
      slot.appendChild(cardEl);
      rowEl.appendChild(slot);
      slots.push({ el: slot, side: side });
    }

    return {
      el: rowEl,
      slots: slots,
      applyPose: function (pose) {
        rowEl.style.transform =
          "translate3d(0px, " + pose.y.toFixed(2) + "px, " + pose.z.toFixed(1) + "px) " +
          "rotateX(" + pose.rotX.toFixed(2) + "deg) " +
          "scale(" + pose.scale.toFixed(4) + ")";
        rowEl.style.opacity = pose.opacity.toFixed(3);
        rowEl.style.filter = pose.blur > 0.08 ? "blur(" + pose.blur.toFixed(2) + "px)" : "none";
        rowEl.style.zIndex = String(pose.zIndex);

        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          if (s.side !== 0) {
            const tx = -s.side * pose.colShiftX;
            const ry = -s.side * pose.colRotY;
            const rz = -s.side * pose.colRotZ;
            s.el.style.transform =
              "translate3d(" + tx.toFixed(2) + "px, 0px, 0px) " +
              "rotateY(" + ry.toFixed(2) + "deg) " +
              "rotateZ(" + rz.toFixed(2) + "deg)";
          } else {
            s.el.style.transform = "none";
          }
          s.el.style.pointerEvents = pose.interactive ? "auto" : "none";
        }
      }
    };
  }

  global.PerspectiveRow = {
    create: createPerspectiveRow,
    computePose: computeRowPose,
    sampleOuterCurve: sampleOuterCurve
  };
})(window);
