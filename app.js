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

  // Tracks the attribute key most recently bumped with '+'. Used as a
  // secondary tie-breaker in selectResult() — see comment there for why
  // this is necessary (not just a nice-to-have).
  var lastIncreasedKey = null;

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
  // 1. balanced (H)  2. combo (G)  3. dominant (A-F) with tie-break order.
  //
  // BUG FIX NOTES (found during Wave 3 QA, see screenshots/README context):
  //
  // (a) H's original rule ("no attribute >= 15") is mathematically IMPOSSIBLE
  //     to reach: with budget=100 spent exactly across 6 attrs (step 5, cap
  //     20), the maximum attribute value is ALWAYS exactly 20 for every one
  //     of the 126 valid full allocations (proof: 6 attrs * max-under-15 of
  //     10 = 60 < 100, and even allowing 15 the four highest-priority attrs
  //     would all have to sit at exactly 15, which itself always trips combo
  //     G). H is redefined here as "spread between the highest and lowest
  //     attribute is small (<=5)" — the closest a fully-spent board can ever
  //     get to "balanced", and now genuinely reachable. H is also checked
  //     BEFORE combo G (spec listed G first, but G's charisma/ego>=15 check
  //     swallows nearly every tight-spread board too, making H unreachable
  //     under G-first ordering; checking H first fixes that without
  //     meaningfully changing when G fires — G is still about a *specific*
  //     charisma+ego spike, not overall spread).
  //
  // (b) Deeper issue: because sum is fixed at exactly 100, EVERY valid full
  //     allocation has at least two attributes tied at the maximum value
  //     (proved exhaustively — zero of the 126 valid boards have a unique
  //     max). A tie-break using only a fixed global priority order can
  //     therefore make at most 5 of the 6 single-attribute results (A-F)
  //     reachable: whichever attribute sits last in the priority order can
  //     mathematically never win, because every time it's at the max it's
  //     tied with something ranked above it. With the documented order
  //     (anxiety > ego > mainChar > charisma > commonSense > chill),
  //     commonSense (E) and chill (F) are the two low-priority attributes,
  //     and testing confirms they are BOTH permanently unreachable together
  //     under a pure fixed-order tie-break, regardless of how the order is
  //     rearranged (exhaustively verified: any single fixed order locks out
  //     exactly 2 of 6, and G/H eat further into the reachable set).
  //
  //     Fix: track `lastIncreasedKey`, the attribute most recently bumped
  //     with '+'. When there's a tie at the max value, the last-increased
  //     attribute wins IF it's part of the tied group (this is the natural
  //     reading of "which stat did the player just push to define this
  //     build" and puts the player in control of which of several tied
  //     dominant traits gets picked). If the last-increased attribute is
  //     NOT part of the tied group (e.g. player's last click was a '−', or
  //     they haven't touched the tied attributes most recently), fall back
  //     to the documented fixed priority order exactly as specified. This
  //     fallback path is what the console precedence test (Wave 3 QA)
  //     exercises directly, since crafted state objects have no click
  //     history.
  // ---------------------------------------------------------------------
  var DOMINANT_TIEBREAK_ORDER = [
    "anxiety",
    "ego",
    "mainChar",
    "charisma",
    "commonSense",
    "chill",
  ];

  function selectResult(overrideState, overrideLastIncreased) {
    var s = overrideState || state;
    var lastKey =
      overrideLastIncreased !== undefined
        ? overrideLastIncreased
        : lastIncreasedKey;

    // 1. balanced (H): closest-to-flat board, checked first (see note above).
    var balanced = RESULTS.find(function (r) {
      if (r.rule.kind !== "balanced") return false;
      var max = -Infinity,
        min = Infinity;
      ATTRIBUTES.forEach(function (a) {
        if (s[a.key] > max) max = s[a.key];
        if (s[a.key] < min) min = s[a.key];
      });
      return max - min <= 5;
    });
    if (balanced) return balanced;

    // 2. combo (G)
    var combo = RESULTS.find(function (r) {
      if (r.rule.kind !== "combo") return false;
      return r.rule.attrs.every(function (attrKey) {
        return s[attrKey] >= r.rule.threshold;
      });
    });
    if (combo) return combo;

    // 3. dominant: highest value wins. Tie-break: the attribute most
    // recently increased wins if it's part of the tied-max group;
    // otherwise fall back to DOMINANT_TIEBREAK_ORDER (documented precedence).
    var maxValue = -Infinity;
    ATTRIBUTES.forEach(function (a) {
      if (s[a.key] > maxValue) maxValue = s[a.key];
    });
    var tiedKeys = ATTRIBUTES.filter(function (a) {
      return s[a.key] === maxValue;
    }).map(function (a) {
      return a.key;
    });

    var winner;
    if (lastKey && tiedKeys.indexOf(lastKey) !== -1) {
      winner = lastKey;
    } else {
      winner = DOMINANT_TIEBREAK_ORDER.find(function (attrKey) {
        return tiedKeys.indexOf(attrKey) !== -1;
      });
    }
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
      // BUG FIX (Wave 3 QA): the '+' stepper must stay clickable when
      // remaining === 0 but this attribute is NOT yet maxed, so the click
      // handler's own guard (initStepperDelegation) can run and trigger the
      // overspend flash (spec §4 "Overspend-prevented" edge state). Only
      // disable '+' once the attribute itself hits its cap — a maxed
      // attribute has nowhere left to put points regardless of budget, so
      // disabling it there still matches spec §4 Stepper ("disabled when...
      // on a maxed attribute"). Previously this also disabled '+' whenever
      // remaining<=0 for EVERY attribute, which made the button natively
      // disabled and un-clickable, so the overspend flash could never
      // actually fire from a real user click.
      setDisabled(plusBtn, value >= a.max);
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
          lastIncreasedKey = key;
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
    lastIncreasedKey = null;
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

  // ---------------------------------------------------------------------
  // QA hook — read-only-ish introspection for automated testing (Wave 3).
  // Not used by the app itself; safe to leave in place.
  // ---------------------------------------------------------------------
  window.__buildAHuman = {
    selectResult: selectResult,
    getState: function () {
      return {
        state: Object.assign({}, state),
        remaining: remaining,
        lastIncreasedKey: lastIncreasedKey,
      };
    },
  };
})();
