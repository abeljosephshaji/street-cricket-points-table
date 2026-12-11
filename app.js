(function () {
  "use strict";

  const DATA_URL = "matches.json";
  const STORAGE_KEY = "street_cricket_visitor_v1";
  const POINTS = {
    WIN: 2,
    TIE: 1,
    LOSS: 0,
  };

  const state = {
    tournamentName: "Street Cricket Tournament",
    subtitle: "",
    teams: [],
    matches: [],
    standings: [],
    filter: "all",
    visitor: {
      nickname: "",
      favouriteTeam: "",
    },
    draftNickname: "",
  };

  const els = {
    title: document.getElementById("tournament-title"),
    subtitle: document.getElementById("tournament-subtitle"),
    loadError: document.getElementById("load-error"),
    visitorBanner: document.getElementById("visitor-banner"),
    visitorNameDisplay: document.getElementById("visitor-name-display"),
    visitorTeamDisplay: document.getElementById("visitor-team-display"),
    editProfileBtn: document.getElementById("edit-profile-btn"),
    statTeams: document.getElementById("stat-teams"),
    statCounted: document.getElementById("stat-counted"),
    statNoData: document.getElementById("stat-nodata"),
    statLeader: document.getElementById("stat-leader"),
    tableBody: document.getElementById("points-table-body"),
    matchesList: document.getElementById("matches-list"),
    filterBtns: document.querySelectorAll(".filter-btn"),
    modal: document.getElementById("visitor-modal"),
    modalStepLabel: document.getElementById("modal-step-label"),
    dot1: document.getElementById("dot-1"),
    dot2: document.getElementById("dot-2"),
    step1Form: document.getElementById("step-1-form"),
    step2Form: document.getElementById("step-2-form"),
    nicknameInput: document.getElementById("nickname-input"),
    nicknameError: document.getElementById("nickname-error"),
    step2Nickname: document.getElementById("step2-nickname"),
    teamPickerList: document.getElementById("team-picker-list"),
    teamError: document.getElementById("team-error"),
    backStepBtn: document.getElementById("back-step-btn"),
  };

  /**
   * Parses a score value strictly. Empty values (null, undefined, "", whitespace)
   * return null and are never coerced to 0.
   */
  function parseScore(value) {
    if (value === null || value === undefined || typeof value === "boolean") {
      return null;
    }
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed === "") {
        return null;
      }
      const parsed = Number(trimmed);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
    }
    if (typeof value === "number") {
      return Number.isFinite(value) && value >= 0 ? value : null;
    }
    return null;
  }

  function normalizeTeamName(name) {
    return typeof name === "string" ? name.trim() : "";
  }

  function formatRunDiff(diff) {
    if (diff > 0) return "+" + diff;
    return String(diff);
  }

  function loadVisitorFromStorage() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed.nickname === "string" &&
        typeof parsed.favouriteTeam === "string"
      ) {
        return {
          nickname: parsed.nickname.trim(),
          favouriteTeam: parsed.favouriteTeam.trim(),
        };
      }
    } catch (_err) {
      // Ignore storage errors (e.g., private browsing restrictions).
    }
    return null;
  }

  function saveVisitorToStorage(visitor) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(visitor));
    } catch (_err) {
      // Keep working in memory if localStorage is unavailable.
    }
  }

  function processTournamentData(data) {
    const teamSet = new Set();

    if (Array.isArray(data.teams)) {
      data.teams.forEach(function (entry) {
        const name =
          typeof entry === "string"
            ? normalizeTeamName(entry)
            : normalizeTeamName(entry && entry.name);
        if (name) teamSet.add(name);
      });
    }

    const rawMatches = Array.isArray(data.matches) ? data.matches : [];
    const processedMatches = rawMatches.map(function (m, index) {
      const teamA = normalizeTeamName(m && m.teamA);
      const teamB = normalizeTeamName(m && m.teamB);
      if (teamA) teamSet.add(teamA);
      if (teamB) teamSet.add(teamB);

      const scoreA = parseScore(m && m.scoreA);
      const scoreB = parseScore(m && m.scoreB);
      const isComplete = Boolean(
        teamA && teamB && scoreA !== null && scoreB !== null
      );

      return {
        id: m && m.id !== undefined ? m.id : index + 1,
        date: typeof (m && m.date) === "string" ? m.date.trim() : "",
        venue: typeof (m && m.venue) === "string" ? m.venue.trim() : "",
        teamA: teamA || "Unknown Team",
        scoreA: scoreA,
        teamB: teamB || "Unknown Team",
        scoreB: scoreB,
        isComplete: isComplete,
      };
    });

    const statsByTeam = new Map();
    teamSet.forEach(function (name) {
      statsByTeam.set(name, {
        name: name,
        played: 0,
        won: 0,
        lost: 0,
        tied: 0,
        points: 0,
        runsScored: 0,
        runsConceded: 0,
        runDiff: 0,
      });
    });

    processedMatches.forEach(function (match) {
      if (!match.isComplete) {
        return;
      }
      const a = statsByTeam.get(match.teamA);
      const b = statsByTeam.get(match.teamB);
      if (!a || !b) return;

      a.played += 1;
      b.played += 1;
      a.runsScored += match.scoreA;
      a.runsConceded += match.scoreB;
      b.runsScored += match.scoreB;
      b.runsConceded += match.scoreA;

      if (match.scoreA > match.scoreB) {
        a.won += 1;
        a.points += POINTS.WIN;
        b.lost += 1;
        b.points += POINTS.LOSS;
      } else if (match.scoreB > match.scoreA) {
        b.won += 1;
        b.points += POINTS.WIN;
        a.lost += 1;
        a.points += POINTS.LOSS;
      } else {
        a.tied += 1;
        b.tied += 1;
        a.points += POINTS.TIE;
        b.points += POINTS.TIE;
      }
    });

    const standings = Array.from(statsByTeam.values()).map(function (team) {
      team.runDiff = team.runsScored - team.runsConceded;
      return team;
    });

    standings.sort(function (a, b) {
      // Teams with no matches ("no data") are placed after active teams.
      const aHasMatches = a.played > 0;
      const bHasMatches = b.played > 0;
      if (aHasMatches !== bHasMatches) {
        return aHasMatches ? -1 : 1;
      }

      if (aHasMatches && bHasMatches) {
        if (b.points !== a.points) {
          return b.points - a.points;
        }
        if (b.runDiff !== a.runDiff) {
          return b.runDiff - a.runDiff;
        }
      }

      return a.name.localeCompare(b.name, undefined, { sensitivity: "base" });
    });

    state.tournamentName =
      typeof data.tournamentName === "string" && data.tournamentName.trim()
        ? data.tournamentName.trim()
        : "Street Cricket Tournament";
    state.subtitle =
      typeof data.subtitle === "string" && data.subtitle.trim()
        ? data.subtitle.trim()
        : "Street Cricket Points Table";
    state.teams = Array.from(teamSet).sort(function (a, b) {
      return a.localeCompare(b, undefined, { sensitivity: "base" });
    });
    state.matches = processedMatches;
    state.standings = standings;
  }

  function renderHeaderAndStats() {
    els.title.textContent = state.tournamentName;
    els.subtitle.textContent = state.subtitle;
    document.title = state.tournamentName + " — Points Table";

    const countedCount = state.matches.filter(function (m) {
      return m.isComplete;
    }).length;
    const noDataCount = state.matches.length - countedCount;
    const leader = state.standings.find(function (t) {
      return t.played > 0;
    });

    els.statTeams.textContent = String(state.teams.length);
    els.statCounted.textContent = String(countedCount);
    els.statNoData.textContent = String(noDataCount);
    els.statLeader.textContent = leader ? leader.name : "no data";

    if (state.visitor.nickname && state.visitor.favouriteTeam) {
      els.visitorNameDisplay.textContent = state.visitor.nickname;
      els.visitorTeamDisplay.textContent = state.visitor.favouriteTeam;
      els.visitorBanner.classList.remove("hidden");
    } else {
      els.visitorBanner.classList.add("hidden");
    }
  }

  function renderPointsTable() {
    els.tableBody.textContent = "";

    if (state.standings.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 8;
      td.className = "loading-cell";
      td.textContent = "No teams found in matches.json.";
      tr.appendChild(td);
      els.tableBody.appendChild(tr);
      return;
    }

    let activeRank = 0;

    state.standings.forEach(function (team) {
      const tr = document.createElement("tr");
      const isFav =
        state.visitor.favouriteTeam &&
        team.name.toLowerCase() === state.visitor.favouriteTeam.toLowerCase();
      const hasMatches = team.played > 0;

      if (isFav) {
        tr.classList.add("is-favourite");
      }
      if (!hasMatches) {
        tr.classList.add("is-nodata-team");
      }

      // Rank
      const rankTd = document.createElement("td");
      rankTd.className = "col-rank";
      if (hasMatches) {
        activeRank += 1;
        rankTd.textContent = String(activeRank);
      } else {
        rankTd.textContent = "—";
      }
      tr.appendChild(rankTd);

      // Team Name
      const teamTd = document.createElement("td");
      teamTd.className = "col-team";
      const teamInner = document.createElement("div");
      teamInner.className = "team-cell-inner";

      const nameSpan = document.createElement("span");
      nameSpan.className = "team-name";
      nameSpan.textContent = team.name;
      teamInner.appendChild(nameSpan);

      if (isFav) {
        const badge = document.createElement("span");
        badge.className = "fav-badge";
        badge.textContent = "★ Your Pick";
        teamInner.appendChild(badge);
      }

      teamTd.appendChild(teamInner);
      tr.appendChild(teamTd);

      if (!hasMatches) {
        const noDataTd = document.createElement("td");
        noDataTd.colSpan = 6;
        noDataTd.className = "no-data-cell";
        const pill = document.createElement("span");
        pill.className = "no-data-badge";
        pill.textContent = "no data";
        noDataTd.appendChild(pill);
        tr.appendChild(noDataTd);
      } else {
        const numericCols = [
          { value: String(team.played) },
          { value: String(team.won) },
          { value: String(team.lost) },
          { value: String(team.tied) },
          {
            value: formatRunDiff(team.runDiff),
            className:
              team.runDiff > 0
                ? "rd-pos"
                : team.runDiff < 0
                ? "rd-neg"
                : "rd-zero",
          },
          { value: String(team.points), className: "col-pts" },
        ];

        numericCols.forEach(function (col) {
          const td = document.createElement("td");
          if (col.className) td.className = col.className;
          td.textContent = col.value;
          tr.appendChild(td);
        });
      }

      els.tableBody.appendChild(tr);
    });
  }

  function createMatchRow(teamName, score, isWinner) {
    const row = document.createElement("div");
    row.className = "match-team-row";
    if (isWinner) row.classList.add("is-winner");

    const nameEl = document.createElement("span");
    nameEl.className = "match-team-name";
    nameEl.textContent = teamName;

    const scoreEl = document.createElement("span");
    if (score === null) {
      scoreEl.className = "match-score match-score-empty";
      scoreEl.textContent = "—";
    } else {
      scoreEl.className = "match-score";
      scoreEl.textContent = String(score) + " runs";
    }

    row.appendChild(nameEl);
    row.appendChild(scoreEl);
    return row;
  }

  function getMatchResultText(match) {
    if (!match.isComplete) {
      return "Excluded from table";
    }
    if (match.scoreA > match.scoreB) {
      const margin = match.scoreA - match.scoreB;
      return (
        match.teamA +
        " won by " +
        margin +
        (margin === 1 ? " run" : " runs")
      );
    }
    if (match.scoreB > match.scoreA) {
      const margin = match.scoreB - match.scoreA;
      return (
        match.teamB +
        " won by " +
        margin +
        (margin === 1 ? " run" : " runs")
      );
    }
    return "Match tied";
  }

  function renderMatches() {
    els.matchesList.textContent = "";

    const filtered = state.matches.filter(function (match) {
      if (state.filter === "completed") return match.isComplete;
      if (state.filter === "nodata") return !match.isComplete;
      return true;
    });

    if (filtered.length === 0) {
      const empty = document.createElement("p");
      empty.className = "loading-cell";
      empty.textContent = "No matches in this view.";
      els.matchesList.appendChild(empty);
      return;
    }

    filtered.forEach(function (match) {
      const card = document.createElement("article");
      card.className = "match-card";
      if (!match.isComplete) {
        card.classList.add("match-nodata");
      }

      const fav = state.visitor.favouriteTeam.toLowerCase();
      if (
        fav &&
        (match.teamA.toLowerCase() === fav ||
          match.teamB.toLowerCase() === fav)
      ) {
        card.classList.add("match-fav");
      }

      // Meta header
      const meta = document.createElement("div");
      meta.className = "match-meta";
      const leftMeta = document.createElement("span");
      leftMeta.textContent =
        "Match " + match.id + (match.date ? " · " + match.date : "");
      const rightMeta = document.createElement("span");
      rightMeta.textContent = match.venue || "";
      meta.appendChild(leftMeta);
      meta.appendChild(rightMeta);
      card.appendChild(meta);

      // Teams & Scores
      const teamsWrap = document.createElement("div");
      teamsWrap.className = "match-teams";
      const winnerA = match.isComplete && match.scoreA > match.scoreB;
      const winnerB = match.isComplete && match.scoreB > match.scoreA;
      teamsWrap.appendChild(createMatchRow(match.teamA, match.scoreA, winnerA));
      teamsWrap.appendChild(createMatchRow(match.teamB, match.scoreB, winnerB));
      card.appendChild(teamsWrap);

      // Result Footer
      const footer = document.createElement("div");
      footer.className = "match-result";
      const summary = document.createElement("span");
      summary.textContent = getMatchResultText(match);
      footer.appendChild(summary);

      if (!match.isComplete) {
        const badge = document.createElement("span");
        badge.className = "no-data-badge";
        badge.textContent = "no data";
        footer.appendChild(badge);
      }

      card.appendChild(footer);
      els.matchesList.appendChild(card);
    });
  }

  function renderTeamPicker(preselectedTeam) {
    els.teamPickerList.textContent = "";
    els.teamError.classList.add("hidden");

    state.teams.forEach(function (teamName, idx) {
      const label = document.createElement("label");
      label.className = "team-option";

      const radio = document.createElement("input");
      radio.type = "radio";
      radio.name = "favourite-team";
      radio.value = teamName;
      radio.id = "team-opt-" + idx;

      const isSelected =
        preselectedTeam &&
        teamName.toLowerCase() === preselectedTeam.toLowerCase();
      if (isSelected) {
        radio.checked = true;
        label.classList.add("selected");
      }

      radio.addEventListener("change", function () {
        els.teamError.classList.add("hidden");
        const allOptions = els.teamPickerList.querySelectorAll(".team-option");
        allOptions.forEach(function (opt) {
          opt.classList.remove("selected");
        });
        label.classList.add("selected");
      });

      const span = document.createElement("span");
      span.textContent = teamName;

      label.appendChild(radio);
      label.appendChild(span);
      els.teamPickerList.appendChild(label);
    });
  }

  function showModalStep(step) {
    if (step === 1) {
      els.modalStepLabel.textContent = "Step 1 of 2";
      els.dot1.classList.add("active");
      els.dot2.classList.remove("active");
      els.step1Form.classList.remove("hidden");
      els.step2Form.classList.add("hidden");
      els.nicknameError.classList.add("hidden");
      els.nicknameInput.focus();
    } else {
      els.modalStepLabel.textContent = "Step 2 of 2";
      els.dot1.classList.remove("active");
      els.dot2.classList.add("active");
      els.step1Form.classList.add("hidden");
      els.step2Form.classList.remove("hidden");
      els.step2Nickname.textContent = state.draftNickname + "'s";
      renderTeamPicker(state.visitor.favouriteTeam);
    }
  }

  function openVisitorModal(startStep) {
    state.draftNickname = state.visitor.nickname || "";
    els.nicknameInput.value = state.draftNickname;
    els.modal.classList.remove("hidden");
    document.body.classList.add("modal-open");
    showModalStep(startStep || 1);
  }

  function closeVisitorModal() {
    els.modal.classList.add("hidden");
    document.body.classList.remove("modal-open");
  }

  function setupEventListeners() {
    els.step1Form.addEventListener("submit", function (event) {
      event.preventDefault();
      const entered = els.nicknameInput.value.trim();
      if (!entered) {
        els.nicknameError.classList.remove("hidden");
        els.nicknameInput.focus();
        return;
      }
      state.draftNickname = entered;
      showModalStep(2);
    });

    els.nicknameInput.addEventListener("input", function () {
      if (els.nicknameInput.value.trim()) {
        els.nicknameError.classList.add("hidden");
      }
    });

    els.backStepBtn.addEventListener("click", function () {
      showModalStep(1);
    });

    els.step2Form.addEventListener("submit", function (event) {
      event.preventDefault();
      const selected = els.teamPickerList.querySelector(
        'input[name="favourite-team"]:checked'
      );
      if (!selected) {
        els.teamError.classList.remove("hidden");
        return;
      }

      state.visitor = {
        nickname: state.draftNickname,
        favouriteTeam: selected.value,
      };
      saveVisitorToStorage(state.visitor);
      closeVisitorModal();
      renderHeaderAndStats();
      renderPointsTable();
      renderMatches();
    });

    els.editProfileBtn.addEventListener("click", function () {
      openVisitorModal(1);
    });

    els.filterBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.filter = btn.getAttribute("data-filter") || "all";
        els.filterBtns.forEach(function (b) {
          const active = b === btn;
          b.classList.toggle("active", active);
          b.setAttribute("aria-selected", active ? "true" : "false");
        });
        renderMatches();
      });
    });
  }

  function showLoadError(message) {
    els.loadError.textContent = message;
    els.loadError.classList.remove("hidden");
    els.subtitle.textContent = "Unable to load tournament data";
    els.tableBody.textContent = "";
    els.matchesList.textContent = "";
  }

  async function init() {
    setupEventListeners();

    try {
      const response = await fetch(DATA_URL, { cache: "no-store" });
      if (!response.ok) {
        throw new Error("HTTP " + response.status + " while loading " + DATA_URL);
      }
      const data = await response.json();
      processTournamentData(data);

      const saved = loadVisitorFromStorage();
      const teamStillExists =
        saved &&
        state.teams.some(function (t) {
          return t.toLowerCase() === saved.favouriteTeam.toLowerCase();
        });

      if (saved && saved.nickname && teamStillExists) {
        state.visitor = saved;
      }

      renderHeaderAndStats();
      renderPointsTable();
      renderMatches();

      if (!state.visitor.nickname || !state.visitor.favouriteTeam) {
        openVisitorModal(1);
      }
    } catch (err) {
      const isFileProtocol = window.location.protocol === "file:";
      const hint = isFileProtocol
        ? " Note: Browsers block fetch() on file:// URLs. Serve this folder with a local server (e.g., python -m http.server 8000)."
        : "";
      showLoadError(
        "Could not load matches.json (" +
          (err && err.message ? err.message : "unknown error") +
          ")." +
          hint
      );
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
