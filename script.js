// ===================================================================
// POKÉDEX — script.js (Final Clean Version)
// ✅ Canvas animation REMOVED completely
// ✅ Loading screen dismisses after EXACTLY 2 seconds
//    regardless of how many API calls are done
// ✅ Data continues loading in background after loader dismisses
// ===================================================================

const container = document.getElementById("pokemon-container");
const searchInput = document.getElementById("search");
const suggestions = document.getElementById("suggestions");
const statsBar = document.getElementById("statsBar");
const filterBtns = document.querySelectorAll(".filter-btn");
const loadBarFill = document.getElementById("loadBarFill");
const loadInfo = document.getElementById("loadInfo");
const loadPct = document.getElementById("loadPct");
const loadingScreen = document.getElementById("loading-screen");
const app = document.getElementById("app");

let allPokemon = [];
let currentType = "all";
let currentSearch = "";

const TOTAL = 1025;

// ── Loading bar fills in exactly 2000ms then auto-dismisses ─────────
// NO dependency on dataReady — dismisses on timer alone.
const startTime = Date.now();
let fakeProgress = 0;

function updateLoadingUI(pct) {
  const count = Math.round((pct / 100) * TOTAL);
  loadBarFill.style.width = pct + "%";
  loadInfo.textContent = `${count} / ${TOTAL}`;
  loadPct.textContent = `${Math.round(pct)}%`;
}

// Tick the bar every 40ms so it feels smooth
const barTick = setInterval(() => {
  const elapsed = Date.now() - startTime;
  // Use easeOut curve so bar slows near the end (feels natural)
  const t = Math.min(elapsed / 2000, 1);
  const eased = 1 - Math.pow(1 - t, 2); // ease-out quad
  fakeProgress = eased * 100;
  updateLoadingUI(fakeProgress);
  if (t >= 1) clearInterval(barTick);
}, 40);

// Hard dismiss at exactly 2000ms — does NOT wait for API calls
setTimeout(() => {
  clearInterval(barTick);
  updateLoadingUI(100); // snap bar to 100%
  setTimeout(() => {
    loadingScreen.classList.add("fade-out");
    app.classList.remove("app-hidden");
  }, 250); // 250ms fade then show app
}, 2000);

// ── Fetch all 1025 Pokémon (runs in background) ─────────────────────
fetch("https://pokeapi.co/api/v2/pokemon?limit=1025")
  .then((r) => r.json())
  .then((data) => {
    const promises = data.results.map((p) =>
      fetch(p.url)
        .then((r) => r.json())
        .then((d) => {
          allPokemon.push({
            id: d.id,
            name: d.name,
            image:
              d.sprites.other["official-artwork"]?.front_default ||
              d.sprites.front_default,
            sprite: d.sprites.front_default,
            types: d.types.map((t) => t.type.name),
            height: (d.height / 10).toFixed(1) + "m",
            weight: (d.weight / 10).toFixed(1) + "kg",
            hp: d.stats[0].base_stat,
            atk: d.stats[1].base_stat,
            def: d.stats[2].base_stat,
            spd: d.stats[5].base_stat,
          });
        })
        .catch(() => {}),
    );

    Promise.allSettled(promises).then(() => {
      allPokemon.sort((a, b) => a.id - b.id);
      renderFiltered();
      statsBar.innerHTML = `Showing <span>${allPokemon.length}</span> of <span>${TOTAL}</span> Pokémon`;
    });
  })
  .catch(() => {
    container.innerHTML =
      '<div class="no-results">⚠️ Failed to load. Check your internet connection.</div>';
  });

// ── Render ─────────────────────────────────────────────────────────
function renderFiltered() {
  let list = allPokemon;
  if (currentType !== "all")
    list = list.filter((p) => p.types.includes(currentType));
  if (currentSearch) list = list.filter((p) => p.name.includes(currentSearch));

  container.innerHTML = "";

  if (list.length === 0) {
    container.innerHTML = '<div class="no-results">😢 No Pokémon found.</div>';
    statsBar.innerHTML = "No results found.";
    return;
  }

  statsBar.innerHTML = `Showing <span>${list.length}</span> Pokémon`;

  list.forEach((p, idx) => {
    const card = document.createElement("div");
    card.className = "card";
    card.style.animationDelay = Math.min(idx * 0.025, 0.6) + "s";

    const typeBadges = p.types
      .map(
        (t) =>
          `<span class="type-badge t-${t}" style="${
            t === "dragon" || t === "ghost" || t === "dark" ? "color:white" : ""
          }">${t}</span>`,
      )
      .join("");

    card.innerHTML = `
      <div class="card-num">#${String(p.id).padStart(3, "0")}</div>
      <img
        src="${p.image || p.sprite}"
        alt="${p.name}"
        loading="lazy"
        onerror="this.src='${p.sprite || ""}'"
      />
      <h3>${p.name}</h3>
      <div class="type-badges">${typeBadges}</div>
      <div class="info-overlay">
        <div class="poke-name">${p.name}</div>
        <div class="info-row">
          <span class="info-label">Type</span>
          <span class="info-value">${p.types.join(" / ")}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Height</span>
          <span class="info-value">${p.height}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Weight</span>
          <span class="info-value">${p.weight}</span>
        </div>
        <div class="stat-bar-wrap">
          ${statLine("HP", p.hp, 200, "#e74c3c")}
          ${statLine("ATK", p.atk, 200, "#f39c12")}
          ${statLine("DEF", p.def, 200, "#3498db")}
          ${statLine("SPD", p.spd, 200, "#2ecc71")}
        </div>
      </div>
    `;
    container.appendChild(card);
  });
}

function statLine(name, val, max, color) {
  const pct = Math.round((val / max) * 100);
  return `
    <div class="stat-line">
      <span class="stat-name">${name}</span>
      <div class="stat-track">
        <div class="stat-fill" style="width:${pct}%;background:${color};"></div>
      </div>
      <span class="stat-num">${val}</span>
    </div>`;
}

// ── Search + Suggestions ───────────────────────────────────────────
searchInput.addEventListener("input", (e) => {
  currentSearch = e.target.value.toLowerCase().trim();
  renderFiltered();

  suggestions.innerHTML = "";
  if (!currentSearch) {
    suggestions.classList.remove("open");
    return;
  }

  const matches = allPokemon
    .filter((p) => p.name.startsWith(currentSearch))
    .slice(0, 7);
  if (matches.length === 0) {
    suggestions.classList.remove("open");
    return;
  }

  matches.forEach((p) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <img src="${p.sprite}" alt="${p.name}" />
      <span style="text-transform:capitalize;">${p.name}</span>
      <span style="color:#888;font-size:11px;margin-left:auto;">#${String(p.id).padStart(3, "0")}</span>
    `;
    li.addEventListener("click", () => {
      searchInput.value = p.name;
      currentSearch = p.name;
      suggestions.classList.remove("open");
      renderFiltered();
    });
    suggestions.appendChild(li);
  });

  suggestions.classList.add("open");
});

document.addEventListener("click", (e) => {
  if (!e.target.closest(".search-wrap")) suggestions.classList.remove("open");
});

// ── Type Filter ────────────────────────────────────────────────────
filterBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterBtns.forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    currentType = btn.dataset.type;
    renderFiltered();
  });
});
