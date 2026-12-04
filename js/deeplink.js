/* Deep-link dari search.gowithdme.com: ai.gowithdme.com/?q=...&mode=gunung|konser|trip
   Membuka obrolan baru dan langsung mengirim pertanyaan itu. Hanya menyentuh parameter q dan mode,
   parameter login (code, access_token, dst) dibiarkan. Dijalankan sekali; muat ulang halaman tidak mengirim ulang. */
(function () {
  var MODES = { ngobrol: "Ngobrol", gunung: "Gunung", konser: "Konser", trip: "Trip" };
  var u, q, mode;
  try {
    u = new URL(location.href);
    q = (u.searchParams.get("q") || "").replace(/\s+/g, " ").trim().slice(0, 500);
    mode = (u.searchParams.get("mode") || "").toLowerCase();
  } catch (e) { return; }
  if (!q) return;

  try {
    u.searchParams.delete("q"); u.searchParams.delete("mode");
    history.replaceState(null, "", u.pathname + (u.search || "") + u.hash);
  } catch (e) {}

  var $ = function (id) { return document.getElementById(id); };
  var tries = 0;
  function ready() { return $("demo-form") && $("demo-input") && $("new-chat") && $("mode-pills") && $("mode-pills").children.length; }

  function fire() {
    if (!ready()) { if (++tries < 40) return setTimeout(fire, 100); return; }
    if (MODES[mode]) {
      var b = document.querySelectorAll("#mode-pills button");
      for (var i = 0; i < b.length; i++) if (b[i].textContent === (window.DeaI18n ? window.DeaI18n.t(MODES[mode]) : MODES[mode])) { b[i].click(); break; }
    }
    if (window.DeaKenal) window.DeaKenal.lewatiSekali();
    var ta = $("demo-input");
    ta.value = q;
    ta.dispatchEvent(new Event("input", { bubbles: true }));
    var f = $("demo-form");
    if (f.requestSubmit) f.requestSubmit(); else f.dispatchEvent(new Event("submit", { cancelable: true, bubbles: true }));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", function () { setTimeout(fire, 120); });
  else setTimeout(fire, 120);
})();
