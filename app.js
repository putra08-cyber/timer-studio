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
  $("menuBtn").addEventListener("click", () => $("mobileNav").classList.toggle("open"));
  $("mobileNav").querySelectorAll("a").forEach(a => a.addEventListener("click",() => $("mobileNav").classList.remove("open")));
  $("loginBtn").addEventListener("click",() => openAuth("login"));
  ["signupBtn","ctaSignup"].forEach(id => $(id).addEventListener("click",() => openAuth("signup")));
  const authOverlay = $("authOverlay"), authLoginTab = $("authLoginTab"), authSignupTab = $("authSignupTab");
  let authMode = "login";
  function openAuth(mode) { authMode=mode; updateAuth(); authOverlay.classList.add("open"); authOverlay.setAttribute("aria-hidden","false"); document.body.style.overflow="hidden"; }
  function closeAuth() { authOverlay.classList.remove("open"); authOverlay.setAttribute("aria-hidden","true"); document.body.style.overflow=""; }
  function updateAuth() {
    const signup=authMode==="signup"; authLoginTab.classList.toggle("active",!signup); authSignupTab.classList.toggle("active",signup);
    $("authTitle").textContent=signup?"Mulai perjalanan Anda.":"Selamat datang.";
    $("authSubtitle").textContent=signup?"Buat akun untuk menyiapkan ruang timer.":"Masuk untuk mengelola ruang timer Anda.";
    $("authName").hidden=!signup; $("authName").required=signup; $("authNameLabel").hidden=!signup;
    $("authPassword").autocomplete=signup?"new-password":"current-password";
    $("authSubmit").innerHTML=signup?"Buat akun <span>→</span>":"Masuk <span>→</span>";
    $("authFoot").innerHTML=signup?'Sudah punya akun? <button id="authSwitch">Masuk</button>':'Belum punya akun? <button id="authSwitch">Daftar gratis</button>';
    $("authSwitch").addEventListener("click",()=>openAuth(signup?"login":"signup"));
  }
  authLoginTab.addEventListener("click",()=>{authMode="login";updateAuth();});
  authSignupTab.addEventListener("click",()=>{authMode="signup";updateAuth();});
  $("authClose").addEventListener("click",closeAuth);
  authOverlay.addEventListener("click",e=>{if(e.target===authOverlay)closeAuth();});
  document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeAuth();$("mobileNav").classList.remove("open");}});
  $("togglePassword").addEventListener("click",()=>{const field=$("authPassword");field.type=field.type==="password"?"text":"password";});
  $("authForm").addEventListener("submit",e=>{e.preventDefault();showToast("Form preview. Autentikasi Supabase belum diaktifkan.");});
  $("googleBtn").addEventListener("click",()=>showToast("Google OAuth akan diaktifkan setelah konfigurasi Supabase."));
  $("mobileLogin").addEventListener("click",()=>{$("mobileNav").classList.remove("open");openAuth("login");});
  $("mobileSignup").addEventListener("click",()=>{$("mobileNav").classList.remove("open");openAuth("signup");});
  render();
})();