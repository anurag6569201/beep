/* ==========================================================================
   JobCard Component
   Accessible HTML card inside a nested hover wrapper so hover scale/lift
   never overwrites outer 3D perspective row/column transformations.
   ========================================================================== */
(function (global) {
  "use strict";

  function formatPostedDate(isoDate) {
    if (!isoDate) return "";
    const parts = String(isoDate).split("-");
    if (parts.length !== 3) return isoDate;
    const dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(dt.getTime())) return isoDate;
    return dt.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric"
    });
  }

  function inferEmploymentType(job) {
    if (job.employment_type) return String(job.employment_type);
    const title = String(job.title || "").toLowerCase();
    const exp = String(job.experience || "").toLowerCase();
    if (title.includes("intern") || exp.includes("intern")) {
      return exp.includes("intern") ? "" : "Internship";
    }
    return "";
  }

  function getCategoryIcon(title) {
    const t = String(title || "").toLowerCase();

    if (t.includes("designer")) {
      return {
        bg: "#f9f3ff",
        svg:
          "<svg viewBox='0 0 24 24' fill='none' aria-hidden='true'>" +
            "<path d='M9.5 3.5h2.5v5.5H9.5a2.75 2.75 0 0 1 0-5.5Z' fill='#f24e1e'/>" +
            "<path d='M12 3.5h2.5a2.75 2.75 0 0 1 0 5.5H12V3.5Z' fill='#ff7262'/>" +
            "<path d='M9.5 9h2.5v5.5H9.5a2.75 2.75 0 0 1 0-5.5Z' fill='#a259ff'/>" +
            "<circle cx='14.75' cy='11.75' r='2.75' fill='#1abcfe'/>" +
            "<path d='M9.5 14.5H12v2.75a2.75 2.75 0 1 1-2.5-2.75Z' fill='#0acf83'/>" +
          "</svg>"
      };
    }

    if (t.includes("business") || t.includes("sales") || t.includes("marketing")) {
      return {
        bg: "#eefbf4",
        svg:
          "<svg viewBox='0 0 24 24' fill='none' aria-hidden='true'>" +
            "<path d='M18.8 4.4C12.2 4.9 6.6 8.3 5.5 15.2c-.2 1.2.1 2.2.7 3 6.8.6 12.1-3.1 13.1-10.3.2-1.3.1-2.5-.5-3.5Z' fill='#34d399' fill-opacity='0.28' stroke='#10b981' stroke-width='1.8' stroke-linejoin='round'/>" +
            "<path d='M5 19.5c2.2-3 5.7-6.1 10.6-8.6' stroke='#059669' stroke-width='1.9' stroke-linecap='round'/>" +
          "</svg>"
      };
    }

    if (t.includes("analyst") || t.includes("data") || t.includes("ml")) {
      return {
        bg: "#eef4ff",
        svg:
          "<svg viewBox='0 0 24 24' fill='none' stroke='#4f46e5' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>" +
            "<polygon points='12 3.2 19.5 7.6 19.5 16.4 12 20.8 4.5 16.4 4.5 7.6' fill='#6366f1' fill-opacity='0.14'/>" +
            "<circle cx='12' cy='12' r='2.6' fill='#6538f5' fill-opacity='0.28'/>" +
          "</svg>"
      };
    }

    if (t.includes("product") || t.includes("backend")) {
      return {
        bg: "#f2efff",
        svg:
          "<svg viewBox='0 0 24 24' fill='none' stroke='#6538f5' stroke-width='1.9' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>" +
            "<polygon points='12 3.5 20.5 8 12 12.5 3.5 8' fill='#7c3aed' fill-opacity='0.24'/>" +
            "<polyline points='3.5 12.2 12 16.7 20.5 12.2'/>" +
            "<polyline points='3.5 16.4 12 20.9 20.5 16.4'/>" +
          "</svg>"
      };
    }

    return {
      bg: "#f1efff",
      svg:
        "<svg viewBox='0 0 24 24' fill='none' stroke='#5b35d5' stroke-width='2.1' stroke-linecap='round' stroke-linejoin='round' aria-hidden='true'>" +
          "<polyline points='15.5 17.5 20.5 12 15.5 6.5'/>" +
          "<polyline points='8.5 6.5 3.5 12 8.5 17.5'/>" +
          "<line x1='13.5' y1='5.5' x2='10.5' y2='18.5'/>" +
        "</svg>"
    };
  }

  function createJobCard(job, actions, meta) {
    const isStartCard = Boolean(meta && meta.isStartCard);
    const hoverShell = document.createElement("div");
    hoverShell.className = "card-hover-shell" + (isStartCard ? " card-hover-shell--start" : "");

    const targetUrl = job.cleanUrl || job.url || "#";

    const article = document.createElement("article");
    article.className = "job-card" + (isStartCard ? " job-card--start" : "");
    article.dataset.jobId = job.id || "";
    if (isStartCard) {
      article.dataset.startCard = "true";
    }

    /* Clicking anywhere on the card (outside city/company filter buttons or link) opens the job post */
    article.addEventListener("click", function (e) {
      if (e.target && e.target.closest && e.target.closest("a, button")) {
        return;
      }
      if (targetUrl && targetUrl !== "#") {
        window.open(targetUrl, "_blank", "noopener,noreferrer");
      }
    });

    const left = document.createElement("div");
    left.className = "job-card-left";

    const iconSpec = getCategoryIcon(job.title);
    const iconTile = document.createElement("div");
    iconTile.className = "job-icon-tile";
    iconTile.style.backgroundColor = iconSpec.bg;
    iconTile.innerHTML = iconSpec.svg;

    const info = document.createElement("div");
    info.className = "job-info";

    const title = document.createElement("h3");
    title.className = "job-title";
    title.textContent = job.title;

    const company = document.createElement("button");
    company.type = "button";
    company.className = "job-company";
    company.textContent = job.company;
    company.title = "Filter by " + job.company;
    company.addEventListener("click", function (e) {
      e.stopPropagation();
      if (actions && actions.onCompanyClick) {
        actions.onCompanyClick(job.company);
      }
    });

    const tags = document.createElement("div");
    tags.className = "job-tags";

    const cityTag = document.createElement("button");
    cityTag.type = "button";
    cityTag.className =
      "job-tag job-tag--interactive " +
      (job.city === "Remote" ? "job-tag--remote" : "job-tag--city");
    cityTag.textContent = job.city;
    cityTag.title = "Filter by " + job.city;
    cityTag.addEventListener("click", function (e) {
      e.stopPropagation();
      if (actions && actions.onCityClick) {
        actions.onCityClick(job.city);
      }
    });
    tags.appendChild(cityTag);

    const expTag = document.createElement("span");
    expTag.className = "job-tag job-tag--exp";
    expTag.textContent = job.experience;
    tags.appendChild(expTag);

    const empType = inferEmploymentType(job);
    if (empType) {
      const typeTag = document.createElement("span");
      typeTag.className = "job-tag job-tag--type";
      typeTag.textContent = empType;
      tags.appendChild(typeTag);
    }

    info.appendChild(title);
    info.appendChild(company);
    info.appendChild(tags);

    left.appendChild(iconTile);
    left.appendChild(info);

    const right = document.createElement("div");
    right.className = "job-card-right";

    const metaTop = document.createElement("div");
    metaTop.className = "job-card-meta";

    if (isStartCard) {
      const startBadge = document.createElement("span");
      startBadge.className = "job-start-badge";
      startBadge.innerHTML = "<span class='job-start-dot' aria-hidden='true'></span>Start · #1";
      metaTop.appendChild(startBadge);
    }

    const dateEl = document.createElement("span");
    dateEl.className = "job-date";
    dateEl.textContent = "Posted " + formatPostedDate(job.posted_on);
    metaTop.appendChild(dateEl);

    const actionBtn = document.createElement("a");
    actionBtn.className = "job-action-btn";
    actionBtn.href = targetUrl;
    actionBtn.target = "_blank";
    actionBtn.rel = "noopener noreferrer";
    actionBtn.textContent = "View post";
    actionBtn.setAttribute(
      "aria-label",
      "View post for " + job.title + " at " + job.company + " in " + job.city
    );

    right.appendChild(metaTop);
    right.appendChild(actionBtn);

    article.appendChild(left);
    article.appendChild(right);
    hoverShell.appendChild(article);

    return hoverShell;
  }

  global.JobCard = {
    create: createJobCard
  };
})(window);
