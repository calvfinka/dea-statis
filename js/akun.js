/* Panel akun (sudah login): bahasa mengikuti pilihan ID/EN, header memakai nama panggilan, dan baris menu. */
(function () {
  "use strict";
  var box = document.getElementById("login"), panel = document.getElementById("login-akun");
  if (!box || !panel) return;
  var EN = !!(window.DeaI18n && window.DeaI18n.lang === "en");
  var L = function (id, en) { return EN ? en : id; };
  var head = box.querySelector(".voice-top");

  function row(icon, label, value, target) {
    var b = document.createElement("button"); b.type = "button"; b.className = "akun-row";
    b.innerHTML = '<svg class="lu" aria-hidden="true"><use href="#l-' + icon + '"/></svg><span></span><small></small>';
    b.querySelector("span").textContent = label;
    b.querySelector("small").textContent = value;
    b.addEventListener("click", function () { var t = document.getElementById(target); if (t) t.click(); paint(); });
    return b;
  }
  var menu = document.createElement("div"); menu.className = "akun-menu";
  menu.appendChild(row("globe", L("Bahasa", "Language"), L("Indonesia", "English"), "lang-home"));
  var tema = row("moon", L("Mode gelap", "Dark mode"), "", "theme-home");
  menu.appendChild(tema); panel.appendChild(menu);

  document.getElementById("login-out").textContent = L("Keluar", "Log out");
  var set = document.getElementById("chatlog-set");
  if (set) {
    set.querySelector("b").textContent = L("Catat obrolan saya", "Log my chats");
    var fine = set.querySelector(".fine");
    fine.textContent = L("Pemilik Dea bisa membaca obrolan yang dicatat. Disimpan 90 hari.", "Dea's owner can read logged chats. Kept for 90 days.");
    var more = document.createElement("details"); more.className = "akun-more";
    var sum = document.createElement("summary"); sum.textContent = L("Selengkapnya", "Learn more");
    var p = document.createElement("p");
    p.textContent = L("Dipakai untuk memperbaiki layanan. Disimpan bersama kota kasar (bukan GPS, bukan IP). Hapus kapan saja lewat personal@gowithdme.com.",
      "Used to improve the service. Stored with a rough city (not GPS, not IP). Ask for deletion any time at personal@gowithdme.com.");
    more.appendChild(sum); more.appendChild(p); set.appendChild(more);
  }

  function paint() {
    var A = window.DeaAuth, on = !box.hidden && !panel.hidden && A && A.user;
    tema.querySelector("small").textContent = document.documentElement.classList.contains("dark") ? L("Aktif", "On") : L("Mati", "Off");
    if (!on) { head.removeAttribute("data-initial"); return; }
    var full = A.name(), nick = (window.DeaKenal && window.DeaKenal.depan(full)) || full;
    var title = document.getElementById("login-title");
    if (title.textContent !== nick) title.textContent = nick;
    head.setAttribute("data-initial", nick.charAt(0).toUpperCase());
  }
  var obs = new MutationObserver(paint);
  obs.observe(box, { attributes: true, attributeFilter: ["hidden"] });
  obs.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
  obs.observe(document.getElementById("login-title"), { childList: true });
  paint();
})();
