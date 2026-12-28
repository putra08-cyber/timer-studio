(() => {
  const $ = (id) => document.getElementById(id);
  const clock = $("demoClock"), startPause = $("startPause"), statusText = $("statusText"), statusDot = $("statusDot");
  const minutesInput = $("minutes"), progressBar = $("progressBar"), durationLabel = $("durationLabel");
  let total = 300, remaining = 300, running = false, interval = null, toastTimeout = null;
  const format = (seconds) => {
    const safe = Math.max(0, Math.ceil(seconds));
    return String(Math.floor(safe / 60)).padStart(2, "0") + ":" + String(safe % 60).padStart(2, "0");
  };
  function render() {
    clock.textContent = format(remaining);
    durationLabel.textContent = "DURASI " + format(total);
    progressBar.style.width = (total ? Math.max(0, remaining / total * 100) : 0) + "%";
    statusText.textContent = running ? "SEDANG BERJALAN" : remaining === 0 ? "WAKTU HABIS" : remaining < total ? "DIJEDA" : "SIAP DIMULAI";
    statusDot.classList.toggle("running", running);
    startPause.textContent = running ? "Ⅱ Jeda" : remaining === 0 ? "↻ Mulai ulang" : remaining < total ? "▶ Lanjutkan" : "▶ Mulai";
    document.title = (running ? format(remaining) + " · " : "") + "Timer Studio";
  }
  function stopInterval() { if (interval) clearInterval(interval); interval = null; }
  function tick() {
    remaining = Math.max(0, remaining - 1);
    if (remaining <= 0) { running = false; stopInterval(); showToast("Waktu habis!"); }
    render();
  }
  function play() {
    if (running) { running = false; stopInterval(); }
    else {
      if (remaining <= 0) remaining = total;
      running = true;
      interval = setInterval(tick, 1000);
    }
    render();
  }
  function setDuration(value) {
    const mins = Math.min(180, Math.max(1, Math.round(Number(value) || 1)));
    minutesInput.value = mins; total = mins * 60; remaining = total;
    running = false; stopInterval();
    document.querySelectorAll("[data-min]").forEach(button => button.classList.toggle("selected", Number(button.dataset.min) === mins));
    render();
  }
  function showToast(message) {
    const toast = $("toast"); toast.textContent = message; toast.classList.add("show");
    clearTimeout(toastTimeout); toastTimeout = setTimeout(() => toast.classList.remove("show"), 2600);
  }
  startPause.addEventListener("click", play);
  $("resetBtn").addEventListener("click", () => { running = false; stopInterval(); remaining = total; render(); });
  minutesInput.addEventListener("change", () => setDuration(minutesInput.value));
  document.querySelectorAll("[data-min]").forEach(button => button.addEventListener("click", () => setDuration(button.dataset.min)));
  $("fullscreenBtn").addEventListener("click", async () => {
    const target = $("demo");
    try { if (!document.fullscreenElement) await target.requestFullscreen(); else await document.exitFullscreen(); }
    catch { showToast("Mode layar penuh tidak didukung browser ini."); }
  });
  $("tryBtn").addEventListener("click", () => $("demo").scrollIntoView({behavior:"smooth"}));
  $("learnBtn").addEventListener("click", () => $("features").scrollIntoView({behavior:"smooth"}));
  $("menuBtn").addEventListener("click", () => showToast("Navigasi: Fitur · Demo timer · Cara kerja"));
  ["loginBtn","signupBtn","ctaSignup"].forEach(id => $(id).addEventListener("click", () => showToast("Fitur akun akan tersedia pada tahap berikutnya.")));
  render();
})();