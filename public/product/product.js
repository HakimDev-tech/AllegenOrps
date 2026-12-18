/* AllergenOps — Product Landing Page Interactions
 * Zero external dependencies. CSP-safe (no eval, no inline handlers).
 * All demonstration records are strictly synthetic illustrative data.
 */
(function () {
  "use strict";

  /* Integration point: set a verified business email address when configured. */
  var CONTACT_EMAIL = "";

  var prefersReducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── 1. Mobile Navigation Drawer ────────────────────────────────────── */
  var navToggle = document.getElementById("nav-toggle");
  var mobileDrawer = document.getElementById("mobile-drawer");

  function closeDrawer() {
    if (!navToggle || !mobileDrawer) return;
    navToggle.setAttribute("aria-expanded", "false");
    mobileDrawer.classList.remove("is-open");
    mobileDrawer.setAttribute("aria-hidden", "true");
  }

  if (navToggle && mobileDrawer) {
    navToggle.addEventListener("click", function () {
      var expanded = navToggle.getAttribute("aria-expanded") === "true";
      navToggle.setAttribute("aria-expanded", String(!expanded));
      mobileDrawer.classList.toggle("is-open", !expanded);
      mobileDrawer.setAttribute("aria-hidden", String(expanded));
    });

    var drawerLinks = mobileDrawer.querySelectorAll("a");
    for (var i = 0; i < drawerLinks.length; i++) {
      drawerLinks[i].addEventListener("click", closeDrawer);
    }

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeDrawer();
    });
  }

  /* ── 2. Scroll-Triggered Reveals ────────────────────────────────────── */
  var revealEls = document.querySelectorAll("[data-reveal]");
  if (prefersReducedMotion || typeof IntersectionObserver === "undefined") {
    for (var r = 0; r < revealEls.length; r++) {
      revealEls[r].classList.add("is-visible");
    }
  } else {
    var observer = new IntersectionObserver(
      function (entries) {
        for (var j = 0; j < entries.length; j++) {
          if (entries[j].isIntersecting) {
            entries[j].target.classList.add("is-visible");
            observer.unobserve(entries[j].target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    for (var k = 0; k < revealEls.length; k++) {
      observer.observe(revealEls[k]);
    }
  }

  /* ── 3. Interactive 6-Stage Product Mechanism ───────────────────────── */
  var MECHANISM_STEPS = [
    {
      num: "01",
      title: "Ingredient record",
      summary:
        "Register each purchased ingredient with its brand, internal reference, and active revision. Every subsequent recipe calculation references an explicit ingredient revision rather than free-text names.",
      input: "Ingredient identity, brand name, supplier reference, batch notes",
      output: "Versioned ingredient record ready for allergen evidence entry",
      boundary: "Does not verify physical contents or analyse food composition."
    },
    {
      num: "02",
      title: "Supplier evidence",
      summary:
        "Attach structured references to supplier specification sheets, delivery labels, or written confirmations. When a document is missing or incomplete, the relevant allergen stays explicitly marked UNKNOWN.",
      input: "Specification reference ID, date received, operator review notes",
      output: "Traceable evidence citation linked to each of the 14 categories",
      boundary: "Does not authenticate supplier PDFs or contact suppliers automatically."
    },
    {
      num: "03",
      title: "Recipe composition",
      summary:
        "Assemble versioned recipes and nested sub-recipes from registered ingredients. Updating a supplier ingredient flags dependent recipes so stale assumptions never linger silently.",
      input: "Linked ingredient revisions and nested sub-recipe revisions",
      output: "Structured formulation tree tied to a specific revision number",
      boundary: "Recipe changes require recalculation before a new human review."
    },
    {
      num: "04",
      title: "14-category England matrix",
      summary:
        "A deterministic calculation rolls up ingredient assertions across the 14 England regulated allergen categories. Any unresolved input propagates UNKNOWN rather than collapsing to absent.",
      input: "Current assertions across all ingredients and sub-recipes",
      output: "Deterministic 14-category profile (CONTAINS, MAY CONTAIN, UNKNOWN, ABSENT VERIFIED)",
      boundary: "Software calculation is an operational aid, not regulatory approval."
    },
    {
      num: "05",
      title: "Human review gate",
      summary:
        "An operator reviews the evidence, rejects incomplete records with written reasons, and records an explicit verification or approval decision before using internal matrices.",
      input: "Evidence coverage summary + 14-category calculated snapshot",
      output: "Workflow state with operator attribution label and timestamp",
      boundary: "Local attribution label is self-declared, not authenticated SSO identity."
    },
    {
      num: "06",
      title: "Revision history & exports",
      summary:
        "Preserve prior revisions and change tracking locally. Export structured CSV datasets or print clean internal matrices while keeping cross-contact records strictly separate.",
      input: "Approved or draft revisions and separate cross-contact register",
      output: "Audit timeline, UTF-8 CSV exports, printable internal matrix",
      boundary: "Not intended as PPDS, prepacked, or consumer-facing legal labels."
    }
  ];

  var mechButtons = document.querySelectorAll("[data-mech-index]");
  var mechBadge = document.getElementById("mech-badge");
  var mechTitle = document.getElementById("mech-title");
  var mechSummary = document.getElementById("mech-summary");
  var mechInput = document.getElementById("mech-input");
  var mechOutput = document.getElementById("mech-output");
  var mechBoundary = document.getElementById("mech-boundary");

  function renderMechanism(idx) {
    var step = MECHANISM_STEPS[idx];
    if (!step) return;
    for (var m = 0; m < mechButtons.length; m++) {
      var selected = m === idx;
      mechButtons[m].setAttribute("aria-selected", String(selected));
      mechButtons[m].setAttribute("tabindex", selected ? "0" : "-1");
    }
    if (mechBadge) mechBadge.textContent = "STEP " + step.num + " / 06";
    if (mechTitle) mechTitle.textContent = step.title;
    if (mechSummary) mechSummary.textContent = step.summary;
    if (mechInput) mechInput.textContent = step.input;
    if (mechOutput) mechOutput.textContent = step.output;
    if (mechBoundary) mechBoundary.textContent = step.boundary;
  }

  for (var b = 0; b < mechButtons.length; b++) {
    mechButtons[b].addEventListener("click", function () {
      var idx = parseInt(this.getAttribute("data-mech-index"), 10);
      renderMechanism(idx);
    });
    mechButtons[b].addEventListener("keydown", function (event) {
      var current = parseInt(this.getAttribute("data-mech-index"), 10);
      var next = current;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        next = (current + 1) % MECHANISM_STEPS.length;
      } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        next = (current - 1 + MECHANISM_STEPS.length) % MECHANISM_STEPS.length;
      } else {
        return;
      }
      event.preventDefault();
      renderMechanism(next);
      mechButtons[next].focus();
    });
  }

  /* ── 4. Interactive Synthetic 14-Category Demo ──────────────────────── */
  var STATE_META = {
    CONTAINS: { label: "Contains", cls: "state--contains" },
    MAY_CONTAIN: { label: "May contain", cls: "state--may" },
    UNKNOWN: { label: "Unknown", cls: "state--unknown" },
    ABSENT_VERIFIED: { label: "Absent (verified)", cls: "state--absent" }
  };

  var DEMO_CATEGORIES = [
    { id: "01", name: "Celery", base: "ABSENT_VERIFIED", rev2: "ABSENT_VERIFIED", src: "All 3 ingredients", ref: "SYN-SPEC-204 / 209 / 311", note: "No celery derivatives declared on reviewed synthetic specifications." },
    { id: "02", name: "Cereals containing gluten", base: "CONTAINS", rev2: "CONTAINS", src: "Strong White Flour (Wheat)", ref: "SYN-SPEC-204 (Rev 01)", note: "Wheat flour is a primary recipe ingredient in the brioche bun base." },
    { id: "03", name: "Crustaceans", base: "ABSENT_VERIFIED", rev2: "ABSENT_VERIFIED", src: "All 3 ingredients", ref: "SYN-SPEC-204 / 209 / 311", note: "Confirmed absent on reviewed synthetic ingredient sheets." },
    { id: "04", name: "Eggs", base: "CONTAINS", rev2: "CONTAINS", src: "Free-Range Liquid Whole Egg", ref: "SYN-SPEC-209 (Rev 02)", note: "Declared present in dough enrichment and glaze." },
    { id: "05", name: "Fish", base: "ABSENT_VERIFIED", rev2: "ABSENT_VERIFIED", src: "All 3 ingredients", ref: "SYN-SPEC-204 / 209 / 311", note: "Confirmed absent on reviewed synthetic ingredient sheets." },
    { id: "06", name: "Lupin", base: "ABSENT_VERIFIED", rev2: "ABSENT_VERIFIED", src: "All 3 ingredients", ref: "SYN-SPEC-204 / 209 / 311", note: "Confirmed absent on reviewed synthetic ingredient sheets." },
    { id: "07", name: "Milk", base: "CONTAINS", rev2: "CONTAINS", src: "Cultured Unsalted Butter", ref: "SYN-SPEC-311 (Rev 01)", note: "Declared milk allergen in butter used in the brioche dough." },
    { id: "08", name: "Molluscs", base: "ABSENT_VERIFIED", rev2: "ABSENT_VERIFIED", src: "All 3 ingredients", ref: "SYN-SPEC-204 / 209 / 311", note: "Confirmed absent on reviewed synthetic ingredient sheets." },
    { id: "09", name: "Mustard", base: "ABSENT_VERIFIED", rev2: "ABSENT_VERIFIED", src: "All 3 ingredients", ref: "SYN-SPEC-204 / 209 / 311", note: "Confirmed absent on reviewed synthetic ingredient sheets." },
    { id: "10", name: "Nuts", base: "MAY_CONTAIN", rev2: "MAY_CONTAIN", src: "Strong White Flour (mill note)", ref: "SYN-SPEC-204 (Rev 01)", note: "Supplier advisory notes possible shared milling line; retained separately from direct presence." },
    { id: "11", name: "Peanuts", base: "ABSENT_VERIFIED", rev2: "ABSENT_VERIFIED", src: "All 3 ingredients", ref: "SYN-SPEC-204 / 209 / 311", note: "Confirmed absent on reviewed synthetic ingredient sheets." },
    { id: "12", name: "Sesame", base: "ABSENT_VERIFIED", rev2: "CONTAINS", src: "Bakery Seeded Glaze (Rev 02)", ref: "SYN-SPEC-418 (Rev 02)", note: "REV 02 replaces plain glaze with a sesame-seeded batch. Matrix immediately recalculates from Absent (verified) to Contains." },
    { id: "13", name: "Soya", base: "UNKNOWN", rev2: "UNKNOWN", src: "Bakery Glaze emulsifier", ref: "MISSING — pending supplier sheet", note: "Emulsifier source sheet not yet uploaded. AllergenOps keeps Soya visibly UNKNOWN rather than assuming absence." },
    { id: "14", name: "Sulphur dioxide & sulphites", base: "ABSENT_VERIFIED", rev2: "ABSENT_VERIFIED", src: "Rapeseed Oil / Glaze", ref: "SYN-SPEC-311 (Rev 01)", note: "Synthetic supplier sheet confirms below 10 mg/kg." }
  ];

  var demoState = {
    rev: "REV_01",
    tab: "MATRIX",
    missingSpec: false,
    selectedId: "13"
  };

  var matrixContainer = document.getElementById("demo-matrix-grid");
  var demoSummary = document.getElementById("demo-summary-bar");
  var demoDiffBanner = document.getElementById("demo-diff-banner");
  var demoMatrixPane = document.getElementById("demo-matrix-pane");
  var demoCcPane = document.getElementById("demo-cc-pane");

  var inspCode = document.getElementById("insp-code");
  var inspName = document.getElementById("insp-name");
  var inspBadge = document.getElementById("insp-badge");
  var inspSrc = document.getElementById("insp-src");
  var inspRef = document.getElementById("insp-ref");
  var inspNote = document.getElementById("insp-note");

  function computeCategoryStatus(cat) {
    var val = demoState.rev === "REV_02" ? cat.rev2 : cat.base;
    if (demoState.missingSpec && cat.id === "14") {
      return "UNKNOWN";
    }
    return val;
  }

  function renderInspector(catId) {
    var cat = null;
    for (var i = 0; i < DEMO_CATEGORIES.length; i++) {
      if (DEMO_CATEGORIES[i].id === catId) {
        cat = DEMO_CATEGORIES[i];
        break;
      }
    }
    if (!cat) return;
    var status = computeCategoryStatus(cat);
    var meta = STATE_META[status];
    if (inspCode) inspCode.textContent = "CATEGORY " + cat.id + " / 14 · " + demoState.rev.replace("_", " ");
    if (inspName) inspName.textContent = cat.name;
    if (inspBadge) {
      inspBadge.className = "state-badge " + meta.cls;
      inspBadge.textContent = meta.label;
    }
    if (inspSrc) inspSrc.textContent = cat.src;
    if (inspRef) {
      inspRef.textContent =
        demoState.missingSpec && cat.id === "14"
          ? "MISSING — simulated unverified batch sheet"
          : cat.ref;
    }
    if (inspNote) {
      inspNote.textContent =
        demoState.missingSpec && cat.id === "14"
          ? "Because the simulated supplier sheet for Sulphites is missing, AllergenOps refuses to mark this category Absent (verified) and propagates UNKNOWN."
          : cat.note;
    }
  }

  function renderDemo() {
    if (!matrixContainer) return;

    if (demoMatrixPane) demoMatrixPane.hidden = demoState.tab !== "MATRIX";
    if (demoCcPane) demoCcPane.hidden = demoState.tab !== "CC";

    var counts = { CONTAINS: 0, MAY_CONTAIN: 0, UNKNOWN: 0, ABSENT_VERIFIED: 0 };
    matrixContainer.innerHTML = "";

    for (var i = 0; i < DEMO_CATEGORIES.length; i++) {
      var cat = DEMO_CATEGORIES[i];
      var status = computeCategoryStatus(cat);
      counts[status]++;

      var isChanged =
        (demoState.rev === "REV_02" && cat.rev2 !== cat.base) ||
        (demoState.missingSpec && cat.id === "14");

      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "matrix-btn" + (isChanged ? " matrix-btn--changed" : "");
      btn.setAttribute("role", "option");
      btn.setAttribute("aria-selected", String(cat.id === demoState.selectedId));
      btn.setAttribute("data-cat-id", cat.id);

      var left = document.createElement("span");
      left.className = "matrix-btn-left";

      var idxSpan = document.createElement("span");
      idxSpan.className = "matrix-idx";
      idxSpan.textContent = cat.id;

      var nameSpan = document.createElement("span");
      nameSpan.className = "matrix-name";
      nameSpan.textContent = cat.name;

      left.appendChild(idxSpan);
      left.appendChild(nameSpan);

      var badge = document.createElement("span");
      badge.className = "state-badge " + STATE_META[status].cls;
      badge.textContent = status === "ABSENT_VERIFIED" ? "Absent" : STATE_META[status].label;

      btn.appendChild(left);
      btn.appendChild(badge);

      btn.addEventListener("click", function () {
        demoState.selectedId = this.getAttribute("data-cat-id");
        renderDemo();
      });

      matrixContainer.appendChild(btn);
    }

    if (demoSummary) {
      demoSummary.innerHTML =
        "<span>CONTAINS: <strong>" + counts.CONTAINS + "</strong></span>" +
        "<span>MAY CONTAIN: <strong>" + counts.MAY_CONTAIN + "</strong></span>" +
        "<span>UNKNOWN: <strong>" + counts.UNKNOWN + "</strong></span>" +
        "<span>ABSENT (VERIFIED): <strong>" + counts.ABSENT_VERIFIED + "</strong></span>";
    }

    if (demoDiffBanner) {
      if (demoState.rev === "REV_02" && demoState.missingSpec) {
        demoDiffBanner.textContent =
          "REV 02 active + missing Sulphites spec simulated: 2 cells changed (12 Sesame -> Contains, 14 Sulphites -> Unknown). Re-review required.";
        demoDiffBanner.hidden = false;
      } else if (demoState.rev === "REV_02") {
        demoDiffBanner.textContent =
          "REV 02 active (Sesame-glazed batch): Category 12 (Sesame) changed from Absent (verified) to Contains. Approval status reset to Draft.";
        demoDiffBanner.hidden = false;
      } else if (demoState.missingSpec) {
        demoDiffBanner.textContent =
          "Simulated missing supplier sheet: Category 14 (Sulphites) moved to UNKNOWN. Missing evidence is never rendered as absence.";
        demoDiffBanner.hidden = false;
      } else {
        demoDiffBanner.hidden = true;
      }
    }

    renderInspector(demoState.selectedId);
  }

  var revButtons = document.querySelectorAll("[data-demo-rev]");
  for (var rv = 0; rv < revButtons.length; rv++) {
    revButtons[rv].addEventListener("click", function () {
      demoState.rev = this.getAttribute("data-demo-rev");
      for (var n = 0; n < revButtons.length; n++) {
        revButtons[n].setAttribute("aria-pressed", String(revButtons[n] === this));
      }
      if (demoState.rev === "REV_02") {
        demoState.selectedId = "12";
      }
      renderDemo();
    });
  }

  var tabButtons = document.querySelectorAll("[data-demo-tab]");
  for (var tb = 0; tb < tabButtons.length; tb++) {
    tabButtons[tb].addEventListener("click", function () {
      demoState.tab = this.getAttribute("data-demo-tab");
      for (var n = 0; n < tabButtons.length; n++) {
        tabButtons[n].setAttribute("aria-pressed", String(tabButtons[n] === this));
      }
      renderDemo();
    });
  }

  var missingSpecBtn = document.getElementById("toggle-missing-spec");
  if (missingSpecBtn) {
    missingSpecBtn.addEventListener("click", function () {
      demoState.missingSpec = !demoState.missingSpec;
      this.setAttribute("aria-pressed", String(demoState.missingSpec));
      this.textContent = demoState.missingSpec
        ? "Missing Sulphites spec: ON"
        : "Simulate missing Sulphites spec";
      if (demoState.missingSpec) {
        demoState.selectedId = "14";
      }
      renderDemo();
    });
  }

  renderDemo();

  /* ── 5. Copyable Pre-Launch Inquiry Brief (Zero fake submissions) ───── */
  var copyBtn = document.getElementById("copy-inquiry-btn");
  var briefEl = document.getElementById("inquiry-brief");
  var feedbackEl = document.getElementById("copy-feedback");
  var mailtoBtn = document.getElementById("mailto-inquiry-btn");

  if (mailtoBtn && CONTACT_EMAIL) {
    mailtoBtn.setAttribute(
      "href",
      "mailto:" +
        CONTACT_EMAIL +
        "?subject=" +
        encodeURIComponent("AllergenOps V1 — Product Information Request")
    );
    mailtoBtn.hidden = false;
  }

  if (copyBtn && briefEl) {
    copyBtn.addEventListener("click", function () {
      var text = briefEl.textContent || "";
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard
          .writeText(text)
          .then(function () {
            if (feedbackEl) {
              feedbackEl.textContent =
                "Inquiry brief copied to clipboard. No personal data was submitted by this page.";
            }
          })
          .catch(function () {
            if (feedbackEl) {
              feedbackEl.textContent =
                "Copy unavailable in this browser context. Please select and copy the template text above.";
            }
          });
      } else if (feedbackEl) {
        feedbackEl.textContent =
          "Clipboard API unavailable. Select and copy the inquiry template manually.";
      }
    });
  }
})();
