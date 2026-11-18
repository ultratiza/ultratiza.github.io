// ============================================================================
// KRILLION EN ESPAÑOL - MOTOR DEL JUEGO (MODO INFINITO + 7 RONDAS + HÍBRIDO IA)
// ============================================================================

(function () {
  "use strict";

  const STORAGE_KEYS = {
    STATS: "krillion_es_stats_v1",
    API_KEY: "krillion_es_gemini_key_v1",
    CUSTOM_ANSWERS: "krillion_es_custom_answers_v1",
    SOUND: "krillion_es_sound_v1"
  };

  // Estado global de la sesión
  const state = {
    mode: "survival", // 'survival' (Supervivencia Infinita) | 'classic7' (Inmersión de 7 rondas)
    timerSeconds: 25, // 25 | 40 | 0 (sin tiempo)
    categoryFilter: "all",
    soundEnabled: localStorage.getItem(STORAGE_KEYS.SOUND) !== "false",
    geminiKey: localStorage.getItem(STORAGE_KEYS.API_KEY) || "",

    // Estado de la partida en curso
    inGame: false,
    awaitingNext: false,
    isCheckingAI: false,
    deck: [],
    currentPrompt: null,
    roundIndex: 0,
    totalDepth: 0,
    oxygen: 3,
    maxOxygen: 3,
    streak: 0,
    bestTierInRun: 0,
    history: [], // { prompt, userAnswer, matchedDisplay, valid, tier, depth, aiReason }
    usedAnswersByPrompt: {}, // promptId -> Set de respuestas ya usadas en supervivencia larga
    timerId: null,
    timeLeft: 0
  };

  // Estadísticas persistentes
  function loadStats() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.STATS);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      gamesPlayed: 0,
      bestClassic7Depth: 0,
      bestSurvivalDepth: 0,
      bestSurvivalRounds: 0,
      krillionsFound: 0,
      recentDives: []
    };
  }

  function saveStats(stats) {
    try {
      localStorage.setItem(STORAGE_KEYS.STATS, JSON.stringify(stats));
    } catch (e) {}
  }

  function loadCustomAnswers() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_ANSWERS);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {};
  }

  function saveCustomAnswer(promptId, answerObj) {
    const all = loadCustomAnswers();
    if (!all[promptId]) all[promptId] = [];
    all[promptId].push(answerObj);
    try {
      localStorage.setItem(STORAGE_KEYS.CUSTOM_ANSWERS, JSON.stringify(all));
    } catch (e) {}
  }

  // ==========================================================================
  // SINTETIZADOR DE SONIDO SUBMARINO (WEB AUDIO API)
  // ==========================================================================
  let audioCtx = null;
  function getAudioCtx() {
    if (!state.soundEnabled) return null;
    if (!audioCtx) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (AudioContext) audioCtx = new AudioContext();
    }
    if (audioCtx && audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    return audioCtx;
  }

  function playSound(type, tier = 1) {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === "sonar") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(660, now);
      osc.frequency.exponentialRampToValueAtTime(640, now + 0.35);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.42);
    } else if (type === "dive") {
      // Acorde según el tier (cuanto más profundo, más místico y resonante)
      const baseFreqs = {
        1: [330, 392],
        2: [349, 440],
        3: [392, 493.88, 587.33],
        4: [440, 554.37, 659.25],
        5: [493.88, 622.25, 739.99, 880],
        6: [523.25, 659.25, 783.99, 1046.5, 1318.5]
      };
      const notes = baseFreqs[tier] || baseFreqs[1];
      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = tier >= 5 ? "triangle" : "sine";
        osc.frequency.setValueAtTime(freq, now + i * 0.06);
        gain.gain.setValueAtTime(0.11, now + i * 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.58);
      });
    } else if (type === "error") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sawtooth";
      osc.frequency.setValueAtTime(165, now);
      osc.frequency.linearRampToValueAtTime(115, now + 0.32);
      gain.gain.setValueAtTime(0.12, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    } else if (type === "tick") {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      gain.gain.setValueAtTime(0.05, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  }

  // ==========================================================================
  // NORMALIZACIÓN Y BÚSQUEDA DIFUSA EN ESPAÑOL
  // ==========================================================================
  function normalizeText(str) {
    if (!str) return "";
    let s = str
      .toLowerCase()
      .trim()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "") // Quita tildes y diéresis
      .replace(/[^a-z0-9\s]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    // Quitamos artículos iniciales comunes en español ("el ", "la ", "los ", "las ", "un ", "una ")
    s = s.replace(/^(el|la|los|las|un|una)\s+/i, "");
    return s;
  }

  function levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (m === 0) return n;
    if (n === 0) return m;
    const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
    for (let i = 0; i <= m; i++) dp[i][0] = i;
    for (let j = 0; j <= n; j++) dp[0][j] = j;
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        dp[i][j] = Math.min(
          dp[i - 1][j] + 1,
          dp[i][j - 1] + 1,
          dp[i - 1][j - 1] + cost
        );
      }
    }
    return dp[m][n];
  }

  function findLocalMatch(promptObj, rawInput) {
    const normInput = normalizeText(rawInput);
    if (!normInput) return null;

    // Combinar respuestas base + respuestas personalizadas guardadas por el usuario
    const customMap = loadCustomAnswers();
    const customList = customMap[promptObj.id] || [];
    const allAnswers = [...promptObj.answers, ...customList];

    // 1. Coincidencia exacta normalizada
    for (const ans of allAnswers) {
      for (const alias of ans.aliases) {
        if (normalizeText(alias) === normInput) {
          return ans;
        }
      }
    }

    // 2. Coincidencia difusa (tolerancia de tipeo en palabras medianas/largas)
    if (normInput.length >= 5) {
      let bestMatch = null;
      let bestDist = Infinity;
      const maxAllowed = normInput.length >= 9 ? 2 : 1;

      for (const ans of allAnswers) {
        for (const alias of ans.aliases) {
          const normAlias = normalizeText(alias);
          if (Math.abs(normAlias.length - normInput.length) > maxAllowed) continue;
          const dist = levenshtein(normInput, normAlias);
          if (dist <= maxAllowed && dist < bestDist) {
            bestDist = dist;
            bestMatch = ans;
          }
        }
      }
      if (bestMatch) return bestMatch;
    }

    return null;
  }

  // ==========================================================================
  // EVALUACIÓN CON IA GEMINI (OPCIONAL / HÍBRIDA)
  // ==========================================================================
  async function evaluateWithGemini(promptObj, userInput) {
    if (!state.geminiKey || !state.geminiKey.trim()) return null;

    const systemInstruction = `Eres el juez experto del juego de trivia submarina "Krillion en Español".
El jugador debe responder a una consigna abierta con UNA respuesta válida en español.
En Krillion, las respuestas muy obvias o comunes dan pocos metros (Tier 1: Plancton), mientras que las respuestas válidas pero muy raras, específicas o poco conocidas dan muchos metros (Tier 6: Uno en un Krillión).

Evalúa rigurosamente si la respuesta del jugador cumple de forma factual y directa con la consigna.
Responde ÚNICAMENTE con un objeto JSON válido con este formato exacto:
{
  "valid": true o false,
  "canonicalName": "Nombre bien escrito en español",
  "tier": número entero del 1 al 6 (1=muy obvia, 2=común, 3=intermedia, 4=rara, 5=muy rebuscada, 6=joya oculta/Uno en un Krillión),
  "depth": número entero de metros (Tier 1: 20-85, Tier 2: 110-230, Tier 3: 260-430, Tier 4: 460-680, Tier 5: 710-880, Tier 6: 920-1000; o 0 si valid es false),
  "reason": "Breve explicación de 1 oración en español"
}`;

    const userContent = `Consigna: "${promptObj.prompt}" (${promptObj.hint})
Respuesta del jugador: "${userInput}"`;

    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(state.geminiKey.trim())}`;
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: userContent }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json"
          }
        })
      });

      if (!res.ok) return null;
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) return null;
      const parsed = JSON.parse(text);
      if (typeof parsed.valid !== "boolean") return null;
      return parsed;
    } catch (err) {
      console.warn("Error consultando Gemini API:", err);
      return null;
    }
  }

  // ==========================================================================
  // GESTIÓN DE ZONAS OCEÁNICAS Y PARTÍCULAS
  // ==========================================================================
  function getOceanZone(depth) {
    if (depth < 200) return { id: "zone-epipelagic", name: "Zona Epipelágica (Luz Solar)" };
    if (depth < 1000) return { id: "zone-mesopelagic", name: "Zona Mesopelágica (Crepuscular)" };
    if (depth < 3000) return { id: "zone-bathypelagic", name: "Zona Batipelágica (Medianoche)" };
    if (depth < 5500) return { id: "zone-abyssopelagic", name: "Zona Abisopelágica (El Abismo)" };
    return { id: "zone-hadal", name: "Zona Hadal (Fosa de las Marianas)" };
  }

  function updateOceanAtmosphere(depth) {
    const zone = getOceanZone(depth);
    document.body.className = zone.id;
    const zoneLabel = document.getElementById("current-zone-label");
    if (zoneLabel) zoneLabel.textContent = zone.name;

    // Actualizar posición del submarino en el pozo batimétrico
    const subDiver = document.getElementById("sub-diver");
    const subDepthTag = document.getElementById("sub-depth-tag");
    const bathyCurrent = document.getElementById("bathy-current-depth");
    if (bathyCurrent) bathyCurrent.textContent = `${depth}m`;
    if (subDepthTag) subDepthTag.textContent = `${depth} m`;

    if (subDiver) {
      const maxScale = state.mode === "classic7" ? 6000 : Math.max(7000, depth + 1200);
      const pct = Math.min(93, Math.max(6, 6 + (depth / maxScale) * 87));
      subDiver.style.top = `${pct}%`;
    }
  }

  function initParticles() {
    const container = document.getElementById("particles-container");
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < 20; i++) {
      const b = document.createElement("div");
      b.className = "bubble";
      const size = 4 + Math.random() * 12;
      b.style.width = `${size}px`;
      b.style.height = `${size}px`;
      b.style.left = `${Math.random() * 100}%`;
      b.style.animationDuration = `${8 + Math.random() * 14}s`;
      b.style.animationDelay = `${Math.random() * 10}s`;
      container.appendChild(b);
    }
    const colors = ["#38bdf8", "#2dd4bf", "#a78bfa", "#facc15"];
    for (let i = 0; i < 16; i++) {
      const g = document.createElement("div");
      g.className = "biolum";
      const size = 3 + Math.random() * 5;
      g.style.width = `${size}px`;
      g.style.height = `${size}px`;
      g.style.left = `${Math.random() * 100}%`;
      g.style.top = `${15 + Math.random() * 82}%`;
      g.style.background = colors[i % colors.length];
      g.style.boxShadow = `0 0 10px ${colors[i % colors.length]}`;
      g.style.animationDuration = `${2 + Math.random() * 3.5}s`;
      g.style.animationDelay = `${Math.random() * 3}s`;
      container.appendChild(g);
    }
  }

  // ==========================================================================
  // FLUJO DE PARTIDA
  // ==========================================================================
  function shuffleArray(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function buildDeck() {
    const pool =
      state.categoryFilter === "all"
        ? window.KRILLION_PROMPTS
        : window.KRILLION_PROMPTS.filter(p => p.category === state.categoryFilter);
    return shuffleArray(pool.length > 0 ? pool : window.KRILLION_PROMPTS);
  }

  function startNewGame() {
    const timerSel = document.getElementById("setup-timer");
    const catSel = document.getElementById("setup-category");
    if (timerSel) state.timerSeconds = parseInt(timerSel.value, 10);
    if (catSel) state.categoryFilter = catSel.value;

    state.inGame = true;
    state.awaitingNext = false;
    state.deck = buildDeck();
    state.roundIndex = 0;
    state.totalDepth = 0;
    state.oxygen = 3;
    state.streak = 0;
    state.bestTierInRun = 0;
    state.history = [];
    state.usedAnswersByPrompt = {};

    document.getElementById("screen-home").classList.add("hidden");
    document.getElementById("screen-summary").classList.add("hidden");
    document.getElementById("screen-game").classList.remove("hidden");

    document.getElementById("mini-dive-log").innerHTML =
      `<div style="font-size:0.78rem;color:var(--text-secondary);text-align:center;padding:12px 0;">Aún en la superficie (0m)...</div>`;

    updateOceanAtmosphere(0);
    playSound("sonar");
    loadNextRound();
  }

  function getNextPromptFromDeck() {
    if (state.deck.length === 0) {
      state.deck = buildDeck();
    }
    return state.deck.pop();
  }

  function loadNextRound() {
    stopTimer();
    state.awaitingNext = false;
    state.currentPrompt = getNextPromptFromDeck();
    state.roundIndex += 1;

    // Actualizar HUD
    const roundBadge = document.getElementById("hud-round");
    if (state.mode === "classic7") {
      roundBadge.textContent = `${state.roundIndex} / 7`;
    } else {
      roundBadge.textContent = `#${state.roundIndex} (Racha: ${state.streak})`;
    }

    document.getElementById("hud-depth").textContent = `${state.totalDepth}m`;

    const o2Wrap = document.getElementById("hud-oxygen-wrap");
    if (state.mode === "survival") {
      o2Wrap.classList.remove("hidden");
      renderOxygenTanks();
    } else {
      o2Wrap.classList.add("hidden");
    }

    // Mostrar consigna
    document.getElementById("prompt-category").textContent = state.currentPrompt.category;
    document.getElementById("prompt-question").textContent = state.currentPrompt.prompt;
    document.getElementById("prompt-hint").textContent = state.currentPrompt.hint;

    // Limpiar input y feedback
    const input = document.getElementById("answer-input");
    const submitBtn = document.getElementById("answer-submit");
    const skipBtn = document.getElementById("btn-skip-round");
    input.value = "";
    input.disabled = false;
    submitBtn.disabled = false;
    submitBtn.textContent = "Sumergirse ↓";
    skipBtn.disabled = false;
    input.focus();

    document.getElementById("feedback-container").classList.add("hidden");
    document.getElementById("feedback-container").innerHTML = "";

    startTimer();
  }

  function renderOxygenTanks() {
    const container = document.getElementById("oxygen-tanks");
    container.innerHTML = "";
    for (let i = 1; i <= state.maxOxygen; i++) {
      const span = document.createElement("span");
      span.className = "o2-tank" + (i > state.oxygen ? " lost" : "");
      span.textContent = "🫧";
      span.title = i <= state.oxygen ? "Tanque de Oxígeno activo" : "Tanque agotado";
      container.appendChild(span);
    }
  }

  // ==========================================================================
  // TEMPORIZADOR POR PREGUNTA
  // ==========================================================================
  function startTimer() {
    const track = document.getElementById("timer-track");
    const fill = document.getElementById("timer-fill");
    const timeText = document.getElementById("hud-timer-text");

    if (!state.timerSeconds || state.timerSeconds <= 0) {
      track.classList.add("hidden");
      timeText.textContent = "∞";
      return;
    }

    track.classList.remove("hidden");
    state.timeLeft = state.timerSeconds;
    fill.style.width = "100%";
    fill.classList.remove("warning");
    timeText.textContent = `${state.timeLeft}s`;

    state.timerId = setInterval(() => {
      state.timeLeft -= 1;
      const pct = Math.max(0, (state.timeLeft / state.timerSeconds) * 100);
      fill.style.width = `${pct}%`;
      timeText.textContent = `${state.timeLeft}s`;

      if (state.timeLeft <= 6) {
        fill.classList.add("warning");
        if (state.timeLeft > 0) playSound("tick");
      }

      if (state.timeLeft <= 0) {
        stopTimer();
        handleAnswerSubmission("", true);
      }
    }, 1000);
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  // ==========================================================================
  // PROCESAMIENTO DE RESPUESTA
  // ==========================================================================
  async function handleAnswerSubmission(rawAnswer, isTimeout = false, isSkip = false) {
    if (state.awaitingNext || state.isCheckingAI) return;
    stopTimer();

    const input = document.getElementById("answer-input");
    const submitBtn = document.getElementById("answer-submit");
    const skipBtn = document.getElementById("btn-skip-round");
    input.disabled = true;
    submitBtn.disabled = true;
    skipBtn.disabled = true;

    const promptObj = state.currentPrompt;
    const trimmed = (rawAnswer || "").trim();

    if (!state.usedAnswersByPrompt[promptObj.id]) {
      state.usedAnswersByPrompt[promptObj.id] = new Set();
    }
    const usedSet = state.usedAnswersByPrompt[promptObj.id];

    let match = null;
    let aiReason = null;
    let alreadyUsed = false;

    if (!isTimeout && !isSkip && trimmed.length > 0) {
      // 1. Buscar en base de datos local
      const localHit = findLocalMatch(promptObj, trimmed);
      if (localHit) {
        const keyNorm = normalizeText(localHit.display);
        if (usedSet.has(keyNorm)) {
          alreadyUsed = true;
        } else {
          match = localHit;
          usedSet.add(keyNorm);
        }
      } else if (state.geminiKey && state.geminiKey.trim()) {
        // 2. Si no está en la base local y hay API Key de Gemini, consultar a la IA
        state.isCheckingAI = true;
        submitBtn.textContent = "Consultando Sonar IA...";
        const aiResult = await evaluateWithGemini(promptObj, trimmed);
        state.isCheckingAI = false;
        submitBtn.textContent = "Sumergirse ↓";

        if (aiResult && aiResult.valid) {
          const tier = Math.min(6, Math.max(1, parseInt(aiResult.tier, 10) || 3));
          const tierMeta = window.KRILLION_TIERS[tier];
          const depth = Math.min(
            tierMeta.maxDepth,
            Math.max(tierMeta.minDepth, parseInt(aiResult.depth, 10) || tierMeta.minDepth)
          );
          const display = aiResult.canonicalName || trimmed;
          const keyNorm = normalizeText(display);
          if (usedSet.has(keyNorm)) {
            alreadyUsed = true;
          } else {
            match = { display, aliases: [display, trimmed], tier, depth, fromAI: true };
            aiReason = aiResult.reason || "Validada por IA Gemini";
            usedSet.add(keyNorm);
            // La guardamos localmente para futuras partidas
            saveCustomAnswer(promptObj.id, {
              display,
              aliases: [display, trimmed],
              tier,
              depth
            });
          }
        } else if (aiResult && !aiResult.valid) {
          aiReason = aiResult.reason;
        }
      }
    }

    state.awaitingNext = true;

    if (match) {
      // ¡Respuesta válida!
      state.totalDepth += match.depth;
      state.streak += 1;
      if (match.tier > state.bestTierInRun) state.bestTierInRun = match.tier;

      // En modo Supervivencia, un "Uno en un Krillión" (Tier 6) recupera +1 tanque de oxígeno
      let recoveredO2 = false;
      if (state.mode === "survival" && match.tier === 6 && state.oxygen < state.maxOxygen) {
        state.oxygen += 1;
        recoveredO2 = true;
        renderOxygenTanks();
      }

      if (match.tier === 6) {
        const stats = loadStats();
        stats.krillionsFound = (stats.krillionsFound || 0) + 1;
        saveStats(stats);
      }

      state.history.push({
        prompt: promptObj.prompt,
        promptObj,
        userAnswer: trimmed,
        matchedDisplay: match.display,
        valid: true,
        tier: match.tier,
        depth: match.depth,
        fromAI: !!match.fromAI,
        aiReason
      });

      document.getElementById("hud-depth").textContent = `${state.totalDepth}m`;
      updateOceanAtmosphere(state.totalDepth);
      appendMiniLogItem(match.display, match.depth, match.tier);
      playSound("dive", match.tier);
      renderFeedbackCard({
        valid: true,
        match,
        promptObj,
        recoveredO2,
        aiReason
      });
    } else {
      // Fallo, tiempo agotado o salteo
      state.streak = 0;
      if (state.mode === "survival") {
        state.oxygen = Math.max(0, state.oxygen - 1);
        renderOxygenTanks();
      }

      const failLabel = isTimeout
        ? "⏱️ ¡Se agotó el tiempo!"
        : isSkip
        ? "⏭️ Consigna salteada"
        : alreadyUsed
        ? `⚠️ Ya habías usado "${trimmed}" en esta inmersión`
        : `❌ "${trimmed}" no figura como respuesta válida`;

      state.history.push({
        prompt: promptObj.prompt,
        promptObj,
        userAnswer: trimmed || (isTimeout ? "(Tiempo agotado)" : "(Salteada)"),
        matchedDisplay: null,
        valid: false,
        tier: 0,
        depth: 0,
        aiReason
      });

      appendMiniLogItem(trimmed || "Sin respuesta", 0, 0);
      playSound("error");
      renderFeedbackCard({
        valid: false,
        failLabel,
        userRaw: trimmed,
        isTimeout,
        isSkip,
        alreadyUsed,
        promptObj,
        aiReason
      });
    }
  }

  function appendMiniLogItem(label, depth, tier) {
    const container = document.getElementById("mini-dive-log");
    if (state.history.length === 1) container.innerHTML = "";

    const div = document.createElement("div");
    div.className = "mini-log-item";
    const tierMeta = window.KRILLION_TIERS[tier];
    div.style.borderLeftColor = tierMeta ? tierMeta.color : "#ef4444";

    div.innerHTML = `
      <span class="mini-log-ans">${tierMeta ? tierMeta.icon : "❌"} ${escapeHtml(label)}</span>
      <span class="mini-log-depth" style="color:${tierMeta ? tierMeta.color : "#ef4444"}">+${depth}m</span>
    `;
    container.prepend(div);
  }

  function getSampleAnswers(promptObj) {
    const t1 = promptObj.answers.filter(a => a.tier === 1).slice(0, 3).map(a => a.display);
    const t4 = promptObj.answers.filter(a => a.tier === 4 || a.tier === 5).slice(0, 3).map(a => a.display);
    const t6 = promptObj.answers.filter(a => a.tier === 6);
    const randomKrillions = shuffleArray(t6).slice(0, 3).map(a => a.display);
    return { t1, t4, krillions: randomKrillions };
  }

  function renderFeedbackCard(info) {
    const container = document.getElementById("feedback-container");
    container.classList.remove("hidden");

    const samples = getSampleAnswers(info.promptObj);
    const isGameOver =
      (state.mode === "classic7" && state.roundIndex >= 7) ||
      (state.mode === "survival" && state.oxygen <= 0);

    const nextBtnText = isGameOver
      ? "Ver Reporte de Inmersión 🏁"
      : "Siguiente Consigna (Enter) →";

    if (info.valid) {
      const tierMeta = window.KRILLION_TIERS[info.match.tier];
      container.style.borderColor = tierMeta.color;
      container.innerHTML = `
        <div class="feedback-top">
          <span class="feedback-tier-badge" style="background:${tierMeta.color}22;color:${tierMeta.color};border:1px solid ${tierMeta.color}66;">
            ${tierMeta.icon} ${tierMeta.name} ${info.match.fromAI ? "✨ (IA)" : ""}
          </span>
          <span class="feedback-depth-gain" style="color:${tierMeta.color}">+${info.match.depth} m</span>
        </div>
        <p style="font-size:0.95rem;margin-bottom:6px;">
          <strong>${escapeHtml(info.match.display)}</strong> — ${escapeHtml(info.aiReason || tierMeta.desc)}
        </p>
        ${
          info.recoveredO2
            ? `<p style="color:#facc15;font-size:0.85rem;font-weight:700;margin-top:4px;">🫧 ¡Hazaña Uno en un Krillión! Recuperaste +1 tanque de oxígeno.</p>`
            : ""
        }
        <div class="feedback-samples">
          <div class="sample-line">🦐 <strong>Plancton (obvias):</strong> ${escapeHtml(samples.t1.join(", "))}</div>
          <div class="sample-line">👑 <strong>Uno en un Krillión (920m+):</strong> ${escapeHtml(samples.krillions.join(", "))}</div>
        </div>
        <div style="margin-top:16px;">
          <button id="btn-next-round" class="btn-primary">${nextBtnText}</button>
        </div>
      `;
    } else {
      const canClaimValid =
        info.userRaw && info.userRaw.length >= 2 && !info.isTimeout && !info.isSkip && !info.alreadyUsed;

      container.style.borderColor = "#fb7185";
      container.innerHTML = `
        <div class="feedback-top">
          <span class="feedback-tier-badge" style="background:rgba(251,113,133,0.16);color:#fb7185;border:1px solid rgba(251,113,133,0.4);">
            ${info.failLabel}
          </span>
          <span class="feedback-depth-gain" style="color:#fb7185">+0 m</span>
        </div>
        ${
          info.aiReason
            ? `<p style="font-size:0.86rem;color:var(--text-secondary);margin-bottom:8px;">🤖 Sonar IA: ${escapeHtml(info.aiReason)}</p>`
            : !state.geminiKey && canClaimValid
            ? `<p style="font-size:0.82rem;color:var(--text-secondary);margin-bottom:8px;">💡 Tip: Podés conectar una API Key de Gemini arriba para validar respuestas libres fuera de la lista o agregarla manualmente acá abajo.</p>`
            : ""
        }
        <div class="feedback-samples">
          <div class="sample-line">🦐 <strong>Plancton (comunes):</strong> ${escapeHtml(samples.t1.join(", "))}</div>
          <div class="sample-line">🦈 <strong>Abisales (raras):</strong> ${escapeHtml(samples.t4.join(", "))}</div>
          <div class="sample-line">👑 <strong>Uno en un Krillión (920m+):</strong> ${escapeHtml(samples.krillions.join(", "))}</div>
        </div>
        <div style="margin-top:16px;display:flex;gap:10px;flex-wrap:wrap;">
          <button id="btn-next-round" class="btn-primary" style="flex:1;">${nextBtnText}</button>
          ${
            canClaimValid
              ? `<button id="btn-claim-valid" class="btn-secondary" title="Si tu respuesta es correcta pero no estaba en la base de datos local, sumala y rescatá el turno">✅ ¡Mi respuesta sí existe! (+280m)</button>`
              : ""
          }
        </div>
      `;

      const claimBtn = document.getElementById("btn-claim-valid");
      if (claimBtn) {
        claimBtn.addEventListener("click", () => {
          rescueManualAnswer(info.promptObj, info.userRaw);
        });
      }
    }

    const nextBtn = document.getElementById("btn-next-round");
    if (nextBtn) {
      nextBtn.focus();
      nextBtn.addEventListener("click", advanceOrFinish);
    }
  }

  // Permite al usuario validar e incorporar una respuesta legítima si juega sin API Key
  function rescueManualAnswer(promptObj, userRaw) {
    const customAns = {
      display: userRaw,
      aliases: [userRaw],
      tier: 3,
      depth: 280
    };
    saveCustomAnswer(promptObj.id, customAns);

    // Revertir penalización del último turno
    if (state.mode === "survival" && state.oxygen < state.maxOxygen) {
      state.oxygen += 1;
      renderOxygenTanks();
    }
    state.totalDepth += customAns.depth;
    state.streak += 1;
    const lastHist = state.history[state.history.length - 1];
    if (lastHist) {
      lastHist.valid = true;
      lastHist.matchedDisplay = userRaw;
      lastHist.tier = 3;
      lastHist.depth = 280;
    }

    document.getElementById("hud-depth").textContent = `${state.totalDepth}m`;
    updateOceanAtmosphere(state.totalDepth);
    playSound("dive", 3);
    renderFeedbackCard({
      valid: true,
      match: customAns,
      promptObj,
      recoveredO2: false,
      aiReason: "¡Guardada en tu diccionario local y validada!"
    });
  }

  function advanceOrFinish() {
    if (!state.awaitingNext) return;
    const isGameOver =
      (state.mode === "classic7" && state.roundIndex >= 7) ||
      (state.mode === "survival" && state.oxygen <= 0);

    if (isGameOver) {
      finishGame();
    } else {
      loadNextRound();
    }
  }

  // ==========================================================================
  // FINAL DE PARTIDA Y REPORTE COMPARTIBLE
  // ==========================================================================
  function getDiverRankTitle(depth) {
    if (depth < 400) return "🏖️ Chapoteador de Orilla";
    if (depth < 1200) return "🤿 Buzo de Arrecife";
    if (depth < 2500) return "🐬 Explorador Crepuscular";
    if (depth < 4200) return "🐙 Comandante Batipelágico";
    if (depth < 6000) return "🦈 Leyenda de la Zona Abisal";
    return "👑 Soberano de la Fosa del Krillión";
  }

  function finishGame() {
    stopTimer();
    state.inGame = false;
    state.awaitingNext = false;

    // Guardar récords
    const stats = loadStats();
    stats.gamesPlayed = (stats.gamesPlayed || 0) + 1;
    if (state.mode === "classic7") {
      if (state.totalDepth > (stats.bestClassic7Depth || 0)) {
        stats.bestClassic7Depth = state.totalDepth;
      }
    } else {
      if (state.totalDepth > (stats.bestSurvivalDepth || 0)) {
        stats.bestSurvivalDepth = state.totalDepth;
      }
      const validRounds = state.history.filter(h => h.valid).length;
      if (validRounds > (stats.bestSurvivalRounds || 0)) {
        stats.bestSurvivalRounds = validRounds;
      }
    }

    stats.recentDives = stats.recentDives || [];
    stats.recentDives.unshift({
      date: new Date().toLocaleDateString("es-AR"),
      mode: state.mode === "classic7" ? "7 Rondas" : "Supervivencia",
      depth: state.totalDepth,
      rounds: state.history.length
    });
    stats.recentDives = stats.recentDives.slice(0, 15);
    saveStats(stats);
    updateStatsPills();

    document.getElementById("screen-game").classList.add("hidden");
    const sumScreen = document.getElementById("screen-summary");
    sumScreen.classList.remove("hidden");

    document.getElementById("summary-total-depth").textContent = `${state.totalDepth} m`;
    document.getElementById("summary-rank").textContent = getDiverRankTitle(state.totalDepth);
    document.getElementById("summary-subtitle").textContent =
      state.mode === "classic7"
        ? `Inmersión de 7 Rondas completada • Récord personal: ${stats.bestClassic7Depth}m`
        : `Supervivencia Abisal (${state.history.filter(h => h.valid).length} aciertos) • Récord: ${stats.bestSurvivalDepth}m`;

    const listEl = document.getElementById("summary-list");
    listEl.innerHTML = "";
    state.history.forEach((item, idx) => {
      const tierMeta = window.KRILLION_TIERS[item.tier];
      const krillionExamples = item.promptObj.answers
        .filter(a => a.tier === 6)
        .slice(0, 2)
        .map(a => a.display)
        .join(", ");

      const row = document.createElement("div");
      row.className = "summary-row";
      row.innerHTML = `
        <div class="summary-row-top">
          <span class="summary-prompt">#${idx + 1} • ${escapeHtml(item.prompt)}</span>
          <span style="font-family:var(--font-mono);font-weight:800;color:${tierMeta ? tierMeta.color : "#fb7185"}">
            ${tierMeta ? `${tierMeta.icon} ${tierMeta.name} (+${item.depth}m)` : "❌ +0m"}
          </span>
        </div>
        <div class="summary-answer">${escapeHtml(item.matchedDisplay || item.userAnswer)}</div>
        <div class="summary-krillion-tip">👑 Joyas Uno en un Krillión: ${escapeHtml(krillionExamples)}</div>
      `;
      listEl.appendChild(row);
    });
  }

  function copyShareSummary() {
    const modeLabel = state.mode === "classic7" ? "7 Rondas" : "Supervivencia Infinita";
    const icons = state.history
      .map(h => (window.KRILLION_TIERS[h.tier] ? window.KRILLION_TIERS[h.tier].icon : "❌"))
      .join("");
    const text = `🌊 KRILLION EN ESPAÑOL (${modeLabel})\n🤿 Profundidad alcanzada: ${state.totalDepth}m\n${icons}\n${getDiverRankTitle(state.totalDepth)}`;

    navigator.clipboard.writeText(text).then(() => {
      const btn = document.getElementById("btn-share-result");
      const orig = btn.textContent;
      btn.textContent = "✅ ¡Copiado al portapapeles!";
      setTimeout(() => {
        btn.textContent = orig;
      }, 2200);
    });
  }

  function updateStatsPills() {
    const stats = loadStats();
    const elClassic = document.getElementById("stat-best-classic");
    const elSurv = document.getElementById("stat-best-survival");
    const elSurvCard = document.getElementById("stat-best-survival-card");
    const elKrill = document.getElementById("stat-krillions");
    if (elClassic) elClassic.textContent = `${stats.bestClassic7Depth || 0}m`;
    if (elSurv) elSurv.textContent = `${stats.bestSurvivalDepth || 0}m`;
    if (elSurvCard) elSurvCard.textContent = `${stats.bestSurvivalDepth || 0}m`;
    if (elKrill) elKrill.textContent = `${stats.krillionsFound || 0}`;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ==========================================================================
  // EVENTOS E INICIALIZACIÓN DE INTERFAZ
  // ==========================================================================
  function initUI() {
    initParticles();
    updateStatsPills();

    // Poblar selector de categorías
    const catSelect = document.getElementById("setup-category");
    const categories = Array.from(new Set(window.KRILLION_PROMPTS.map(p => p.category)));
    categories.forEach(cat => {
      const opt = document.createElement("option");
      opt.value = cat;
      const count = window.KRILLION_PROMPTS.filter(p => p.category === cat).length;
      opt.textContent = `${cat} (${count} consignas)`;
      catSelect.appendChild(opt);
    });

    // Selección de tarjetas de modo
    const cardSurvival = document.getElementById("mode-card-survival");
    const cardClassic = document.getElementById("mode-card-classic7");

    function selectMode(m) {
      state.mode = m;
      cardSurvival.classList.toggle("selected", m === "survival");
      cardClassic.classList.toggle("selected", m === "classic7");
    }

    cardSurvival.addEventListener("click", () => selectMode("survival"));
    cardClassic.addEventListener("click", () => selectMode("classic7"));

    // Botón Iniciar Inmersión
    document.getElementById("btn-start-dive").addEventListener("click", startNewGame);

    // Formulario de respuesta
    document.getElementById("answer-form").addEventListener("submit", e => {
      e.preventDefault();
      if (state.awaitingNext) {
        advanceOrFinish();
        return;
      }
      const val = document.getElementById("answer-input").value;
      if (!val.trim()) return;
      handleAnswerSubmission(val, false, false);
    });

    // Atajo global Enter para avanzar a la siguiente pregunta cuando ya se mostró el resultado
    window.addEventListener("keydown", e => {
      if (e.key === "Enter" && state.inGame && state.awaitingNext) {
        const activeModal = document.querySelector(".modal-backdrop:not(.hidden)");
        if (!activeModal) {
          e.preventDefault();
          advanceOrFinish();
        }
      }
    });

    // Botón Saltear / Rendirse en la pregunta actual
    document.getElementById("btn-skip-round").addEventListener("click", () => {
      if (!state.awaitingNext && !state.isCheckingAI) {
        handleAnswerSubmission("", false, true);
      }
    });

    // Botón Terminar inmersión e ir al reporte
    document.getElementById("btn-end-run").addEventListener("click", () => {
      if (state.inGame) finishGame();
    });

    // Botones del resumen final
    document.getElementById("btn-play-again").addEventListener("click", startNewGame);
    document.getElementById("btn-back-home").addEventListener("click", () => {
      stopTimer();
      state.inGame = false;
      document.getElementById("screen-game").classList.add("hidden");
      document.getElementById("screen-summary").classList.add("hidden");
      document.getElementById("screen-home").classList.remove("hidden");
      updateOceanAtmosphere(0);
    });
    document.getElementById("btn-share-result").addEventListener("click", copyShareSummary);

    // Click en el logo vuelve al inicio
    document.getElementById("brand-home").addEventListener("click", () => {
      stopTimer();
      state.inGame = false;
      document.getElementById("screen-game").classList.add("hidden");
      document.getElementById("screen-summary").classList.add("hidden");
      document.getElementById("screen-home").classList.remove("hidden");
      updateOceanAtmosphere(0);
    });

    // Botón de Sonido
    const btnSound = document.getElementById("btn-toggle-sound");
    function refreshSoundBtn() {
      btnSound.textContent = state.soundEnabled ? "🔊 Sonido" : "🔇 Silencio";
    }
    refreshSoundBtn();
    btnSound.addEventListener("click", () => {
      state.soundEnabled = !state.soundEnabled;
      localStorage.setItem(STORAGE_KEYS.SOUND, String(state.soundEnabled));
      refreshSoundBtn();
      if (state.soundEnabled) playSound("sonar");
    });

    // Modal de IA Gemini
    const modalAI = document.getElementById("modal-ai");
    const btnOpenAI = document.getElementById("btn-open-ai");
    const inputApiKey = document.getElementById("input-gemini-key");

    function refreshAIButtonState() {
      const hasKey = !!(state.geminiKey && state.geminiKey.trim());
      btnOpenAI.classList.toggle("ai-active", hasKey);
      btnOpenAI.innerHTML = hasKey ? "✨ IA Activa" : "🤖 Conectar IA";
    }
    refreshAIButtonState();

    btnOpenAI.addEventListener("click", () => {
      inputApiKey.value = state.geminiKey;
      modalAI.classList.remove("hidden");
    });

    document.getElementById("btn-close-ai").addEventListener("click", () => {
      modalAI.classList.add("hidden");
    });

    document.getElementById("btn-save-ai").addEventListener("click", () => {
      state.geminiKey = inputApiKey.value.trim();
      localStorage.setItem(STORAGE_KEYS.API_KEY, state.geminiKey);
      refreshAIButtonState();
      modalAI.classList.add("hidden");
    });

    document.getElementById("btn-clear-ai").addEventListener("click", () => {
      state.geminiKey = "";
      inputApiKey.value = "";
      localStorage.removeItem(STORAGE_KEYS.API_KEY);
      refreshAIButtonState();
    });

    // Modal de Bitácora / Récords
    const modalLog = document.getElementById("modal-log");
    document.getElementById("btn-open-log").addEventListener("click", () => {
      renderLogModal();
      modalLog.classList.remove("hidden");
    });
    document.getElementById("btn-close-log").addEventListener("click", () => {
      modalLog.classList.add("hidden");
    });
  }

  function renderLogModal() {
    const stats = loadStats();
    const container = document.getElementById("log-modal-body");
    const totalPrompts = window.KRILLION_PROMPTS.length;
    const totalLocalAnswers = window.KRILLION_PROMPTS.reduce((acc, p) => acc + p.answers.length, 0);

    const recentHtml =
      stats.recentDives && stats.recentDives.length > 0
        ? stats.recentDives
            .map(
              d => `
          <div style="display:flex;justify-content:space-between;padding:8px 12px;background:rgba(4,15,29,0.7);border-radius:8px;font-size:0.84rem;">
            <span>📅 ${escapeHtml(d.date)} • <strong>${escapeHtml(d.mode)}</strong> (${d.rounds} preg.)</span>
            <span style="font-family:var(--font-mono);color:var(--accent-teal);font-weight:700;">${d.depth} m</span>
          </div>`
            )
            .join("")
        : `<p style="color:var(--text-secondary);font-size:0.85rem;">Aún no registraste inmersiones completadas.</p>`;

    container.innerHTML = `
      <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:18px;">
        <div style="background:rgba(4,15,29,0.75);padding:12px;border-radius:12px;border:1px solid rgba(56,189,248,0.2);">
          <div style="font-size:0.75rem;color:var(--text-secondary);">RÉCORD SUPERVIVENCIA</div>
          <div style="font-size:1.4rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-teal);">${stats.bestSurvivalDepth || 0} m</div>
        </div>
        <div style="background:rgba(4,15,29,0.75);padding:12px;border-radius:12px;border:1px solid rgba(56,189,248,0.2);">
          <div style="font-size:0.75rem;color:var(--text-secondary);">RÉCORD 7 RONDAS</div>
          <div style="font-size:1.4rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-cyan);">${stats.bestClassic7Depth || 0} m</div>
        </div>
        <div style="background:rgba(4,15,29,0.75);padding:12px;border-radius:12px;border:1px solid rgba(56,189,248,0.2);">
          <div style="font-size:0.75rem;color:var(--text-secondary);">UNO EN UN KRILLIÓN</div>
          <div style="font-size:1.4rem;font-weight:800;font-family:var(--font-mono);color:var(--accent-gold);">👑 ${stats.krillionsFound || 0}</div>
        </div>
        <div style="background:rgba(4,15,29,0.75);padding:12px;border-radius:12px;border:1px solid rgba(56,189,248,0.2);">
          <div style="font-size:0.75rem;color:var(--text-secondary);">BASE DE DATOS LOCAL</div>
          <div style="font-size:1.05rem;font-weight:800;color:var(--text-primary);">${totalPrompts} consignas / ${totalLocalAnswers}+ rtas</div>
        </div>
      </div>
      <h4 style="font-size:0.85rem;text-transform:uppercase;color:var(--text-secondary);margin-bottom:8px;">Inmersiones Recientes</h4>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${recentHtml}
      </div>
    `;
  }

  document.addEventListener("DOMContentLoaded", initUI);
})();
