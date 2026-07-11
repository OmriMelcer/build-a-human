// app.js — BUILD-A-HUMAN state, render loop, interaction wiring.
// Plain script (no ES modules); ATTRIBUTES / RESULTS / COVER_COPY / HYPE_BANDS
// are globals defined in data.js, loaded before this file.

(function () {
  "use strict";

  // ---------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------
  // One numeric field per attribute key, all starting at baseline (5).
  var state = {};
  ATTRIBUTES.forEach(function (a) {
    state[a.key] = a.baseline;
  });

  // remaining = 100 - sum(current values). Starts at 70 (100 - 6*5).
  var TOTAL_BUDGET = 100;
  var remaining = TOTAL_BUDGET - sumValues();

  var overspendTimeout = null;

  function sumValues() {
    var sum = 0;
    ATTRIBUTES.forEach(function (a) {
      sum += state[a.key];
    });
    return sum;
  }

  // ---------------------------------------------------------------------
  // Derived values
  // ---------------------------------------------------------------------
  function humanityScore() {
    return Math.floor(
      40 +
        state.charisma +
        state.commonSense +
        state.chill +
        state.mainChar -
        state.anxiety -
        state.ego / 2
    );
  }

  // ---------------------------------------------------------------------
  // Result selection — generic against RESULTS[].rule, per spec precedence:
  // 1. combo (G)  2. balanced (H)  3. dominant (A-F) with tie-break order.
  // ---------------------------------------------------------------------
  var DOMINANT_TIEBREAK_ORDER = [
    "anxiety",
    "ego",
    "mainChar",
    "charisma",
    "commonSense",
    "chill",
  ];

  function selectResult() {
    // 1. combo rules first
    var combo = RESULTS.find(function (r) {
      if (r.rule.kind !== "combo") return false;
      return r.rule.attrs.every(function (attrKey) {
        return state[attrKey] >= r.rule.threshold;
      });
    });
    if (combo) return combo;

    // 2. balanced fallback: true when NO attribute >= threshold
    var balanced = RESULTS.find(function (r) {
      if (r.rule.kind !== "balanced") return false;
      return ATTRIBUTES.every(function (a) {
        return state[a.key] < r.rule.threshold;
      });
    });
    if (balanced) return balanced;

    // 3. dominant: highest value wins; ties broken by DOMINANT_TIEBREAK_ORDER
    var maxValue = -Infinity;
    ATTRIBUTES.forEach(function (a) {
      if (state[a.key] > maxValue) maxValue = state[a.key];
    });
    var winner = DOMINANT_TIEBREAK_ORDER.find(function (attrKey) {
      return state[attrKey] === maxValue;
    });
    return RESULTS.find(function (r) {
      return r.rule.kind === "dominant" && r.rule.attr === winner;
    });
  }

  // ---------------------------------------------------------------------
  // Render — single source of truth, called after every state change.
  // ---------------------------------------------------------------------
  function render() {
    // Attribute rows (builder screen only — result rows are populated once
    // at confirm time by populateResultScreen()).
    ATTRIBUTES.forEach(function (a) {
      var row = document.querySelector(
        '#screen-builder .attr-row[data-attr="' + a.key + '"]'
      );
      if (!row) return;
      var value = state[a.key];
      var fill = row.querySelector(".bar-fill");
      var valueEl = row.querySelector(".attr-value");
      if (fill) fill.style.width = (value / a.max) * 100 + "%";
      if (valueEl) valueEl.textContent = value;

      var minusBtn = row.querySelector(".stepper-minus");
      var plusBtn = row.querySelector(".stepper-plus");
      setDisabled(minusBtn, value <= 0);
      setDisabled(plusBtn, remaining <= 0 || value >= a.max);
    });

    // Budget badge
    var budgetValue = document.getElementById("budget-value");
    if (budgetValue) budgetValue.textContent = remaining;

    var budgetBadge = document.getElementById("budget-badge");
    if (budgetBadge) {
      budgetBadge.classList.remove("band-ready", "band-low", "band-ok");
      if (remaining === 0) {
        budgetBadge.classList.add("band-ready");
      } else if (remaining >= 1 && remaining <= 20) {
        budgetBadge.classList.add("band-low");
      } else {
        budgetBadge.classList.add("band-ok");
      }
    }

    // OVR badge
    var ovrValue = document.getElementById("ovr-value");
    if (ovrValue) ovrValue.textContent = humanityScore();

    // Hype line
    var hypeLine = document.getElementById("hype-line");
    if (hypeLine) {
      if (remaining === 0) {
        hypeLine.textContent = HYPE_BANDS.ready;
      } else if (remaining >= 1 && remaining <= 40) {
        hypeLine.textContent = HYPE_BANDS.mid;
      } else {
        hypeLine.textContent = HYPE_BANDS.high;
      }
    }

    // Confirm button
    var confirmBtn = document.getElementById("confirm-btn");
    if (confirmBtn) {
      confirmBtn.disabled = remaining !== 0;
    }
  }

  function setDisabled(btn, isDisabled) {
    if (!btn) return;
    btn.disabled = isDisabled;
    btn.classList.toggle("disabled", isDisabled);
  }

  // ---------------------------------------------------------------------
  // Overspend flash
  // ---------------------------------------------------------------------
  function triggerOverspendFlash() {
    var budgetBadge = document.getElementById("budget-badge");
    var hypeLine = document.getElementById("hype-line");

    if (budgetBadge) {
      budgetBadge.classList.remove("flash-overspend");
      // force reflow so the animation restarts if triggered again quickly
      void budgetBadge.offsetWidth;
      budgetBadge.classList.add("flash-overspend");
    }
    if (hypeLine) {
      hypeLine.textContent = HYPE_BANDS.overspend;
    }

    if (overspendTimeout) clearTimeout(overspendTimeout);
    overspendTimeout = setTimeout(function () {
      if (budgetBadge) budgetBadge.classList.remove("flash-overspend");
      render(); // restores the correct hype line for current state
      overspendTimeout = null;
    }, 300);
  }

  // ---------------------------------------------------------------------
  // Stepper click handlers — event delegation on the builder screen.
  // ---------------------------------------------------------------------
  function initStepperDelegation() {
    var builder = document.getElementById("screen-builder");
    if (!builder) return;

    builder.addEventListener("click", function (evt) {
      var plusBtn = evt.target.closest(".stepper-plus");
      var minusBtn = evt.target.closest(".stepper-minus");
      if (!plusBtn && !minusBtn) return;

      var row = evt.target.closest(".attr-row");
      if (!row) return;
      var key = row.getAttribute("data-attr");
      if (!(key in state)) return;

      var attrDef = ATTRIBUTES.find(function (a) {
        return a.key === key;
      });
      if (!attrDef) return;

      if (plusBtn) {
        if (plusBtn.disabled) return;
        if (remaining > 0 && state[key] < attrDef.max) {
          state[key] += 5;
          remaining -= 5;
          render();
        } else {
          triggerOverspendFlash();
        }
      } else if (minusBtn) {
        if (minusBtn.disabled) return;
        if (state[key] > 0) {
          state[key] -= 5;
          remaining += 5;
          render();
        }
      }
    });
  }

  // ---------------------------------------------------------------------
  // Result screen population
  // ---------------------------------------------------------------------
  function populateResultScreen() {
    var result = selectResult();
    if (!result) return; // should never happen if RESULTS covers all cases

    var portrait = document.getElementById("result-portrait");
    if (portrait) {
      portrait.src = "assets/" + result.portrait;
    }

    var ovrEl = document.getElementById("result-ovr");
    if (ovrEl) ovrEl.textContent = humanityScore();

    var titleEl = document.getElementById("result-title");
    if (titleEl) titleEl.textContent = result.title;

    var copyEl = document.getElementById("result-copy");
    if (copyEl) copyEl.textContent = result.copy;

    ATTRIBUTES.forEach(function (a) {
      var row = document.querySelector(
        '#result-bars .attr-row[data-attr="' + a.key + '"]'
      );
      if (!row) return;
      var value = state[a.key];
      var fill = row.querySelector(".bar-fill");
      var valueEl = row.querySelector(".attr-value");
      if (fill) fill.style.width = (value / a.max) * 100 + "%";
      if (valueEl) valueEl.textContent = value;
    });
  }

  // ---------------------------------------------------------------------
  // Screen routing
  // ---------------------------------------------------------------------
  function showScreen(id) {
    ["screen-cover", "screen-builder", "screen-result"].forEach(function (
      screenId
    ) {
      var el = document.getElementById(screenId);
      if (!el) return;
      el.classList.toggle("active", screenId === id);
    });
  }

  function resetToBaseline() {
    ATTRIBUTES.forEach(function (a) {
      state[a.key] = a.baseline;
    });
    remaining = TOTAL_BUDGET - sumValues();
    render();
  }

  // ---------------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------------
  function init() {
    var startBtn = document.getElementById("start-btn");
    if (startBtn) {
      startBtn.addEventListener("click", function () {
        showScreen("screen-builder");
      });
    }

    var confirmBtn = document.getElementById("confirm-btn");
    if (confirmBtn) {
      confirmBtn.addEventListener("click", function () {
        if (remaining !== 0) return;
        populateResultScreen();
        showScreen("screen-result");
      });
    }

    var againBtn = document.getElementById("again-btn");
    if (againBtn) {
      againBtn.addEventListener("click", function () {
        resetToBaseline();
        showScreen("screen-builder");
      });
    }

    var shareBtn = document.getElementById("share-btn");
    if (shareBtn) {
      shareBtn.addEventListener("click", function () {
        // Stub only — no browser dialogs. Real share flow is out of scope.
        console.log("share stub: would share result card here");
      });
    }

    initStepperDelegation();
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
