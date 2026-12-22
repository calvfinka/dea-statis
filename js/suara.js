/* Suara Dea: minta audio Grok TTS ke Worker; gagal / jatah habis = suara bawaan browser. */
(function () {
  const WORKER = "https://dme-ai.calvfinka.workers.dev";
  const HENING = "data:audio/wav;base64,UklGRiYAAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YQIAAAAAAA==";
  const T = (s) => (window.DeaI18n ? window.DeaI18n.t(s) : s);
  const audio = new Audio();
  const cache = new Map(); // teks -> URL audio, supaya putar ulang tidak memotong jatah lagi
  let giliran = 0, aktif = null;

  function selesai() {
    if (aktif) { aktif.textContent = "🔊 " + T("Dengar"); aktif = null; }
  }
  function stop() {
    giliran++;
    audio.pause();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    selesai();
  }
  audio.addEventListener("ended", selesai);

  /* HP hanya mengizinkan audio yang dimulai dari ketukan: buka kunci saat tombol ditekan. */
  function buka() {
    audio.src = HENING;
    const p = audio.play();
    if (p) p.catch(() => {});
  }

  async function ucap(text, cadangan) {
    const mine = ++giliran;
    audio.pause();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    try {
      let url = cache.get(text);
      if (!url) {
        const token = window.DeaAuth ? await window.DeaAuth.token() : null;
        const res = await fetch(WORKER, {
          method: "POST",
          headers: Object.assign({ "Content-Type": "application/json" }, token ? { Authorization: "Bearer " + token } : {}),
          body: JSON.stringify({ voice: true, text: String(text).slice(0, 1000) }),
          signal: AbortSignal.timeout(25000),
        });
        if (window.DeaQuota) window.DeaQuota.read(res);
        if (!res.ok || !/audio|octet/.test(res.headers.get("Content-Type") || "")) throw new Error("tanpa suara");
        url = URL.createObjectURL(await res.blob());
        cache.set(text, url);
        if (cache.size > 8) { const k = cache.keys().next().value; URL.revokeObjectURL(cache.get(k)); cache.delete(k); }
      }
      if (mine !== giliran) return; // sudah dihentikan atau diganti
      audio.src = url;
      await audio.play();
    } catch (e) {
      if (mine !== giliran) return;
      selesai();
      cadangan(text);
    }
  }

  function tombol(text, cadangan) {
    const b = document.createElement("button");
    b.type = "button"; b.className = "d-img-btn d-suara"; b.textContent = "🔊 " + T("Dengar");
    b.addEventListener("click", (e) => {
      e.stopPropagation();
      if (aktif === b) return stop();
      selesai(); buka();
      aktif = b; b.textContent = "⏹ " + T("Berhenti dengar");
      ucap(text, cadangan);
    });
    return b;
  }

  document.addEventListener("click", (e) => {
    const t = e.target.closest ? e.target.closest("#stop, #close-voice, #new-chat, #listen") : null;
    if (!t) return;
    stop();
    if (t.id === "listen") buka();
  }, true);

  window.DeaSuara = { ucap, stop, tombol };
})();
