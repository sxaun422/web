let answer = "";
let attempts = 0;
let audioCtx = null;

// --- 延遲初始化音效引擎（避免瀏覽器阻擋報錯） ---
function playTone(freq, duration = 0.08, type = "sine") {
  try {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === "suspended") {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (e) {
    // 靜默忽略不支援音效的環境
  }
}

window.addEventListener("DOMContentLoaded", function () {
  buildInteractiveKeypad();
  bindEvents();
  initGame();
});

function buildInteractiveKeypad() {
  const inputGroup = document.querySelector(".input-group");
  if (!inputGroup || document.querySelector(".keypad")) return;

  const keypad = document.createElement("div");
  keypad.className = "keypad";
  keypad.title = "左鍵點擊輸入數字，右鍵點擊可劃掉排除";

  const layout = [0, 1, 2, 3, 4, "⌫", 5, 6, 7, 8, 9, "C"];

  layout.forEach(item => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.innerText = item;

    if (typeof item === "number") {
      btn.className = "key-btn";
      btn.dataset.digit = String(item);

      btn.addEventListener("click", function () {
        const inputEl = document.getElementById("userGuess");
        if (!inputEl || inputEl.disabled) return;
        if (inputEl.value.length < 3) {
          inputEl.value += item;
          playTone(500 + item * 30, 0.06);
          syncKeypadHighlight();
        }
        inputEl.focus();
      });

      btn.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        this.classList.toggle("crossed");
        playTone(300, 0.05, "triangle");
      });
    } else {
      btn.className = "key-btn fn-key";
      btn.title = item === "⌫" ? "刪除最後一碼" : "全部清空";
      btn.addEventListener("click", function () {
        const inputEl = document.getElementById("userGuess");
        if (!inputEl || inputEl.disabled) return;
        inputEl.value = item === "⌫" ? inputEl.value.slice(0, -1) : "";
        playTone(360, 0.05);
        syncKeypadHighlight();
        inputEl.focus();
      });
    }

    keypad.appendChild(btn);
  });

  inputGroup.insertAdjacentElement("afterend", keypad);
}

function syncKeypadHighlight() {
  const inputEl = document.getElementById("userGuess");
  if (!inputEl) return;
  const currentVal = inputEl.value;
  document.querySelectorAll(".key-btn[data-digit]").forEach(btn => {
    btn.classList.toggle("selected-digit", currentVal.includes(btn.dataset.digit));
  });
}

function initGame() {
  answer = generateAnswer();
  attempts = 0;

  const historyEl = document.getElementById("historyList");
  if (historyEl) historyEl.innerHTML = "";

  const msgEl = document.getElementById("message");
  if (msgEl) {
    msgEl.className = "message";
    msgEl.innerText = "遊戲開始！請猜一個 3 位數字（小鍵盤右鍵可劃掉數字）";
  }

  const inputEl = document.getElementById("userGuess");
  if (inputEl) {
    inputEl.value = "";
    inputEl.disabled = false;
    inputEl.focus();
  }

  document.querySelectorAll(".key-btn").forEach(b => {
    b.classList.remove("crossed", "selected-digit");
  });
  console.log("答案是（除錯用）：", answer);
}

function generateAnswer() {
  const digits = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9"];
  let result = "";
  for (let i = 0; i < 3; i++) {
    const randomIndex = Math.floor(Math.random() * digits.length);
    result += digits[randomIndex];
    digits.splice(randomIndex, 1);
  }
  return result;
}

function triggerInputError(text) {
  const inputEl = document.getElementById("userGuess");
  const msgEl = document.getElementById("message");
  if (msgEl) {
    msgEl.className = "message";
    msgEl.innerText = text;
  }
  playTone(180, 0.18, "triangle");

  if (inputEl) {
    inputEl.classList.remove("shake");
    void inputEl.offsetWidth;
    inputEl.classList.add("shake");
    inputEl.focus();
  }
}

function submitGuess() {
  const inputEl = document.getElementById("userGuess");
  if (!inputEl || inputEl.disabled) return;

  const input = inputEl.value.trim();

  if (!/^\d{3}$/.test(input)) {
    triggerInputError("⚠️ 請輸入恰好 3 位數字！");
    return;
  }

  if (new Set(input).size !== 3) {
    triggerInputError("⚠️ 請輸入 3 位「不重複」的數字！");
    return;
  }

  attempts++;

  let a = 0;
  let b = 0;
  for (let i = 0; i < 3; i++) {
    if (input[i] === answer[i]) {
      a++;
    } else if (answer.includes(input[i])) {
      b++;
    }
  }

  addHistory(input, a, b);

  const msgEl = document.getElementById("message");
  if (!msgEl) return;

  if (a === 3) {
    msgEl.className = "message win";
    msgEl.innerHTML = `<span>🎉 恭喜答對！一共猜了 <strong>${attempts}</strong> 次！</span>`;

    const shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.className = "share-btn";
    shareBtn.innerText = "📋 複製戰績";
    shareBtn.addEventListener("click", function () {
      const shareText = `🎯 1A2B 數字猜謎｜我用了 ${attempts} 次就猜出正確密碼 (${answer})！`;
      copyToClipboard(shareText, shareBtn);
    });
    msgEl.appendChild(shareBtn);

    inputEl.disabled = true;
    playWinFanfare();
    launchConfetti();
  } else {
    msgEl.className = "message";
    msgEl.innerText = a === 2
      ? `🔥 差一點點！最新結果：${a}A${b}B（第 ${attempts} 次）`
      : `最新結果：${a}A${b}B（第 ${attempts} 次）`;
    playTone(440, 0.08);
    setTimeout(() => playTone(560, 0.1), 70);
  }

  inputEl.value = "";
  syncKeypadHighlight();
  if (a !== 3) inputEl.focus();
}

// 兼容本機 file:// 與 HTTPS 的剪貼簿複製函式
function copyToClipboard(text, btn) {
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(text).then(() => {
      btn.innerText = "✅ 已複製！";
      playTone(680, 0.08);
    });
  } else {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
    btn.innerText = "✅ 已複製！";
    playTone(680, 0.08);
  }
}

function addHistory(guess, a, b) {
  const ul = document.getElementById("historyList");
  if (!ul) return;
  const li = document.createElement("li");
  if (a === 2) li.classList.add("hot-guess");

  li.innerHTML = `
    <span>第 ${attempts} 次：<span class="guess-num">${guess}</span></span>
    <span class="badges">
      <span class="badge-a">${a}A</span>
      <span class="badge-b">${b}B</span>
    </span>
  `;
  ul.prepend(li);
}

function playWinFanfare() {
  [523, 659, 784, 1046].forEach((freq, i) => {
    setTimeout(() => playTone(freq, 0.25, "triangle"), i * 90);
  });
}

function launchConfetti() {
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "position:fixed;top:0;left:0;width:100%;height:100%;pointer-events:none;z-index:9999;";
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#1a73e8", "#34a853", "#fbbc04", "#ea4335", "#a142f4"];
  const pieces = Array.from({ length: 85 }, () => ({
    x: canvas.width / 2,
    y: canvas.height / 2,
    vx: (Math.random() - 0.5) * 16,
    vy: (Math.random() - 0.7) * 16,
    size: Math.random() * 8 + 4,
    color: colors[Math.floor(Math.random() * colors.length)],
    rot: Math.random() * 360,
    vRot: (Math.random() - 0.5) * 10
  }));

  let frame = 0;
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    pieces.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.35;
      p.rot += p.vRot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate((p.rot * Math.PI) / 180);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
      ctx.restore();
    });
    if (++frame < 110) requestAnimationFrame(draw);
    else canvas.remove();
  }
  draw();
}

function bindEvents() {
  const submitBtn = document.getElementById("submitBtn");
  const restartBtn = document.getElementById("restartBtn");
  const userGuessInput = document.getElementById("userGuess");

  if (submitBtn) submitBtn.addEventListener("click", submitGuess);
  if (restartBtn) {
    restartBtn.addEventListener("click", function () {
      playTone(400, 0.06);
      initGame();
    });
  }
  if (userGuessInput) {
    userGuessInput.addEventListener("input", syncKeypadHighlight);
    userGuessInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") submitGuess();
    });
  }
}