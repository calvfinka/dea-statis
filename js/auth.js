/* Login Supabase untuk Dea (situs statis, tanpa build).
   Proyek Supabase SAMA dengan gowithdme.com dan Next.js lama: akun, nickname, dan Worker `dme-ai` tetap nyambung.
   Kunci "publishable" memang publik; keamanan ada di RLS.
   supabase-js hanya diunduh bila: ada sesi tersimpan, pengguna kembali dari login, atau menekan Masuk.
   Tamu tidak mengunduh apa pun. Window.DeaAuth dipakai app.js. */
(function () {
  "use strict";
  var URL_ = "https://jhqkylnqvhrljpaknjcg.supabase.co";
  var KEY_ = "sb_publishable_WEpourxfk4IKga2XyxKucQ_hkmxuJnY";
  var LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
  var MAIN = "https://gowithdme.com";
  var ICONS = {
    google: '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.2 5.5-4.7 7.2l7.6 5.9c4.4-4.1 6.9-10.1 6.9-17.6z"/><path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.9-6.1C.9 16.4 0 20.1 0 24s.9 7.6 2.6 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>',
    facebook: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12.073C24 5.405 18.627 0 12 0S0 5.405 0 12.073C0 18.1 4.388 23.094 10.125 24v-8.437H7.078v-3.49h3.047V9.412c0-3.025 1.792-4.697 4.533-4.697 1.312 0 2.686.236 2.686.236v2.97h-1.513c-1.491 0-1.956.93-1.956 1.886v2.266h3.328l-.532 3.49h-2.796V24C19.612 23.094 24 18.1 24 12.073z"/></svg>',
    discord: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#5865F2" d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.061 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/></svg>',
    github: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/></svg>',
    spotify: '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1DB954" d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z"/></svg>'
  };
  var PROVIDERS = [["google", "Google"], ["facebook", "Facebook"], ["discord", "Discord"], ["github", "GitHub"], ["spotify", "Spotify"]];
  var TYPE_OF = { ngobrol: "bebas", gunung: "gunung", konser: "konser", trip: "trip" };
  var MODE_OF = { bebas: "ngobrol", gunung: "gunung", konser: "konser", trip: "trip" };

  var listeners = [];
  var sbPromise = null;
  var A = { user: null, ready: false, recovery: false };

  var arrival = (function () {
    var raw = (location.hash + "&" + location.search.replace(/^\?/, "")).replace(/^#/, "");
    var o = {};
    raw.split("&").forEach(function (p) {
      if (!p) return;
      var i = p.indexOf("=");
      try { o[decodeURIComponent(i < 0 ? p : p.slice(0, i))] = i < 0 ? "" : decodeURIComponent(p.slice(i + 1).replace(/\+/g, " ")); } catch (e) {}
    });
    return o;
  })();

  function hasStored() {
    if (arrival.access_token || arrival.code) return true;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf("sb-") === 0 && /-auth-token$/.test(k)) return true;
      }
    } catch (e) {}
    return false;
  }

  function emit(event) { listeners.forEach(function (f) { try { f(event, A.user); } catch (e) {} }); }

  function friendly(err) {
    if (!err) return "Terjadi kesalahan. Coba lagi.";
    var t = (String(err.message || err.error_description || err) + " " + String(err.code || "")).toLowerCase();
    var st = err.status || 0;
    if (/failed to fetch|networkerror|load failed|offline/.test(t)) return "Koneksi bermasalah. Periksa internet lalu coba lagi.";
    if (/email_not_confirmed|not confirmed/.test(t)) return "Email belum dikonfirmasi. Cek kotak masuk (dan spam) untuk tautan konfirmasi.";
    if (/invalid_credentials|invalid login|invalid credentials/.test(t)) return "Email atau password salah.";
    if (/over_email_send_rate_limit|email rate limit/.test(t)) return "Batas pengiriman email tercapai. Tunggu beberapa menit.";
    if (/rate limit|too many requests/.test(t) || st === 429) return "Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.";
    if (/user_already_exists|already registered|already been registered/.test(t)) return "Email ini sudah terdaftar. Coba masuk, atau pakai Lupa password.";
    if (/otp_disabled|signups? not allowed|user_not_found|not found/.test(t)) return "Email ini belum terdaftar. Buka tab Daftar dulu.";
    if (/same_password|different from the old/.test(t)) return "Password baru harus berbeda dari yang lama.";
    if (/weak_password|password should|weak password/.test(t)) return "Password terlalu lemah. Pakai minimal 8 karakter.";
    if (/jwt|session|expired|not authenticated/.test(t) || st === 401) return "Sesi berakhir. Silakan masuk kembali.";
    return "Terjadi kesalahan. Coba lagi nanti.";
  }

  function loadScript() {
    return new Promise(function (ok, fail) {
      if (window.supabase && window.supabase.createClient) return ok();
      var s = document.createElement("script");
      s.src = LIB;
      s.async = true;
      s.onload = function () { ok(); };
      s.onerror = function () { fail(new Error("Failed to fetch")); };
      document.head.appendChild(s);
    });
  }

  function client() {
    if (!sbPromise) {
      sbPromise = loadScript().then(function () {
        var sb = window.supabase.createClient(URL_, KEY_, {
          auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
        });
        // Jangan memanggil supabase di dalam callback ini; cukup teruskan peristiwa.
        sb.auth.onAuthStateChange(function (event, session) {
          A.user = session && session.user ? session.user : null;
          if (event === "PASSWORD_RECOVERY") A.recovery = true;
          A.ready = true;
          setTimeout(function () { emit(event); }, 0);
        });
        return sb;
      }).catch(function () { sbPromise = null; return null; });
    }
    return sbPromise;
  }

  function withClient(fn) {
    return client().then(function (sb) {
      if (!sb) return { error: "Login belum siap. Muat ulang halaman lalu coba lagi." };
      return fn(sb);
    }).catch(function (e) { return { error: friendly(e) }; });
  }
  function home() { return location.origin.replace(/\/+$/, "") + "/"; }
  function validEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(s || "").trim()); }

  /* ---------- aksi login ---------- */
  A.signIn = function (email, pass) {
    return withClient(function (sb) {
      return sb.auth.signInWithPassword({ email: String(email).trim(), password: pass })
        .then(function (r) {
          var u = r.error && /email_not_confirmed|not confirmed/i.test(String(r.error.code || "") + " " + String(r.error.message || ""));
          return { error: r.error ? friendly(r.error) : null, unconfirmed: !!u };
        });
    });
  };
  A.oauth = function (provider) {
    return withClient(function (sb) {
      var options = { redirectTo: home() };
      if (provider === "google") options.queryParams = { prompt: "select_account" };
      return sb.auth.signInWithOAuth({ provider: provider, options: options })
        .then(function (r) { return { error: r.error ? "Login lewat " + provider + " belum bisa dipakai. Coba cara lain." : null }; });
    });
  };
  A.magic = function (email) {
    if (!validEmail(email)) return Promise.resolve({ error: "Isi email yang valid dahulu." });
    return withClient(function (sb) {
      return sb.auth.signInWithOtp({ email: String(email).trim(), options: { emailRedirectTo: home(), shouldCreateUser: false } })
        .then(function (r) { return { error: r.error ? friendly(r.error) : null }; });
    });
  };
  A.reset = function (email) {
    if (!validEmail(email)) return Promise.resolve({ error: "Isi email yang valid dahulu." });
    return withClient(function (sb) {
      return sb.auth.resetPasswordForEmail(String(email).trim(), { redirectTo: home() })
        .then(function (r) { return { error: r.error ? friendly(r.error) : null }; });
    });
  };
  A.newPassword = function (pass) {
    if (String(pass || "").length < 8) return Promise.resolve({ error: "Password minimal 8 karakter." });
    return withClient(function (sb) {
      return sb.auth.updateUser({ password: pass })
        .then(function (r) { if (!r.error) A.recovery = false; return { error: r.error ? friendly(r.error) : null }; });
    });
  };
  /* scope local: hanya keluar di situs ini, tidak mencabut sesi gowithdme.com */
  A.signOut = function () {
    return withClient(function (sb) {
      return sb.auth.signOut({ scope: "local" }).then(function (r) { return { error: r.error ? friendly(r.error) : null }; });
    });
  };
  /* Daftar: metadata `nickname` sama dengan gowithdme.com (server merapikan/mengganti nama yang bentrok atau terlarang). */
  A.signUp = function (email, pass, nick) {
    if (!validEmail(email)) return Promise.resolve({ error: "Isi email yang valid dahulu." });
    if (String(pass || "").length < 8) return Promise.resolve({ error: "Password minimal 8 karakter." });
    var nm = String(nick || "").trim();
    return withClient(function (sb) {
      return sb.auth.signUp({
        email: String(email).trim(),
        password: pass,
        options: { emailRedirectTo: home(), data: { nickname: nm, full_name: nm } }
      }).then(function (r) {
        if (r.error) return { error: friendly(r.error) };
        var us = r.data && r.data.user;
        // Supabase menjawab "sukses" untuk email yang sudah terdaftar, tetapi tanpa identities.
        if (us && us.identities && us.identities.length === 0) return { error: friendly({ code: "user_already_exists" }) };
        return { error: null, needConfirm: !(r.data && r.data.session) };
      });
    });
  };
  A.resendSignup = function (email) {
    return withClient(function (sb) {
      return sb.auth.resend({ type: "signup", email: String(email).trim(), options: { emailRedirectTo: home() } })
        .then(function (r) { return { error: r.error ? friendly(r.error) : null }; });
    });
  };

  /* ---------- Edge Function (proyek Supabase yang sama dengan gowithdme.com) ---------- */
  function fn(path, body, token) {
    return fetch(URL_ + "/functions/v1/" + path, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: KEY_, Authorization: "Bearer " + (token || KEY_) },
      body: JSON.stringify(body || {})
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { j._s = r.status; return j; }); });
  }
  function viaToken(hash) {
    return withClient(function (sb) {
      return sb.auth.verifyOtp({ token_hash: hash, type: "magiclink" }).then(function (r) { return { error: r.error ? "Gagal masuk. Coba lagi." : null }; });
    });
  }
  /* WhatsApp OTP: send-otp lalu verify-otp -> token_hash -> sesi. Nomor dinormalkan ke 62xxxxxxxxxx. */
  A.phoneNum = function (raw) {
    var d = String(raw || "").replace(/\D/g, "");
    if (d.indexOf("62") === 0) d = d.slice(2);
    if (d.charAt(0) === "0") d = d.slice(1);
    return d;
  };
  A.phoneSend = function (raw) {
    var n = A.phoneNum(raw);
    if (!/^8\d{8,12}$/.test(n)) return Promise.resolve({ error: "Masukkan nomor HP yang valid, contoh 812 3456 7890." });
    return fn("send-otp", { phone: "62" + n }).then(function (j) {
      if (j.ok) return { error: null, phone: n };
      if (j._s === 429) return { error: "Tunggu 1 menit sebelum minta kode lagi.", wait: true };
      if (j._s === 400) return { error: "Nomor HP tidak valid. Periksa lagi." };
      return { error: "Gagal mengirim kode. Coba lagi." };
    }).catch(function () { return { error: friendly(new Error("Failed to fetch")) }; });
  };
  A.phoneVerify = function (raw, code, nick) {
    var n = A.phoneNum(raw), c = String(code || "").replace(/\D/g, "");
    if (c.length !== 6) return Promise.resolve({ error: "Kode salah atau kedaluwarsa." });
    return fn("verify-otp", { phone: "62" + n, code: c, nickname: String(nick || "").trim() }).then(function (j) {
      if (!j.token_hash) return { error: j._s === 429 ? "Terlalu banyak percobaan. Minta kode baru." : j._s === 400 ? "Kode salah atau kedaluwarsa." : "Gagal masuk. Coba lagi." };
      return viaToken(j.token_hash);
    }).catch(function () { return { error: friendly(new Error("Failed to fetch")) }; });
  };

  /* Passkey (Edge Function auth-passkey). Pustaka WebAuthn baru diunduh saat tombolnya ditekan. */
  var PK_LIB = "https://cdn.jsdelivr.net/npm/@simplewebauthn/browser@10.0.0/dist/bundle/index.umd.min.js";
  A.passkeySupported = function () { return !!window.PublicKeyCredential; };
  function pkLib() {
    return new Promise(function (ok, fail) {
      var L = window.SimpleWebAuthnBrowser;
      if (L && L.startAuthentication) return ok(L);
      var s = document.createElement("script");
      s.src = PK_LIB; s.async = true;
      s.onload = function () { window.SimpleWebAuthnBrowser && window.SimpleWebAuthnBrowser.startAuthentication ? ok(window.SimpleWebAuthnBrowser) : fail(new Error("lib")); };
      s.onerror = function () { fail(new Error("lib")); };
      document.head.appendChild(s);
    });
  }
  function pkErr(j) {
    var s = j._s, m = String(j.error || "");
    if (s === 429) return "Terlalu banyak percobaan. Tunggu beberapa menit.";
    if (s === 403 && /dibatasi/i.test(m)) return "Akun ini sedang dibatasi.";
    if (s === 401 && /dikenali/i.test(m)) return "Passkey untuk situs ini tidak ditemukan. Masuk dengan cara lain, lalu aktifkan passkey di gowithdme.com.";
    return "Masuk dengan passkey gagal. Coba lagi.";
  }
  A.passkeyLogin = function () {
    return pkLib().then(function (L) {
      return fn("auth-passkey/options-login", {}).then(function (j) {
        if (!j.options || !j.nonce) return { error: pkErr(j) };
        return L.startAuthentication({ optionsJSON: j.options }).then(function (resp) {
          return fn("auth-passkey/verify-login", { nonce: j.nonce, response: resp }).then(function (v) {
            if (!v.token_hash) return { error: pkErr(v) };
            return viaToken(v.token_hash);
          });
        });
      });
    }).catch(function (e) {
      var n = e && e.name;
      if (n === "NotAllowedError" || n === "AbortError" || (e && e.code === "ERROR_CEREMONY_ABORTED")) return { error: "Dibatalkan atau waktunya habis. Coba lagi." };
      if (e && e.message === "lib") return { error: "Passkey belum bisa dimuat. Pakai cara masuk lain." };
      return { error: friendly(e) };
    });
  };

  /* Token untuk header Authorization ke Worker (jatah per akun). Tamu: null tanpa mengunduh apa pun. Maks. tunggu 3 dtk. */
  A.token = function () {
    if (!hasStored()) return Promise.resolve(null);
    var timeout = new Promise(function (r) { setTimeout(function () { r(null); }, 3000); });
    return Promise.race([client(), timeout]).then(function (sb) {
      if (!sb) return null;
      return sb.auth.getSession().then(function (r) { return (r.data && r.data.session && r.data.session.access_token) || null; });
    }).catch(function () { return null; });
  };

  A.name = function () {
    var u = A.user;
    if (!u) return "";
    var m = u.user_metadata || {};
    return String(m.nickname || m.full_name || m.name || (u.email || "").split("@")[0] || "Akun").trim();
  };

  A.onChange = function (fn) { listeners.push(fn); };
  A.start = function () { if (hasStored()) client(); };
  A.open = client; // dipanggil saat tombol Masuk ditekan (mulai unduh lebih awal)
  A.arrival = arrival;
  A.main = MAIN;
  A.providers = PROVIDERS;

  /* ---------- riwayat di Supabase (tabel ai_chats + ai_messages; hanya pengguna login) ---------- */
  var queue = Promise.resolve();
  var lastUserText = "";
  var blockCache = { t: 0, v: false };
  function enqueue(fn) { queue = queue.then(fn).catch(function () {}); }
  function authed() {
    return client().then(function (sb) {
      if (!sb || !A.user) return null;
      return sb;
    });
  }
  function touchUser(sb) {
    return sb.rpc("dea_touch_user").then(function (r) {
      if (r && r.data && r.data.blocked) blockCache = { t: Date.now(), v: true };
      return r;
    }).catch(function () {});
  }
  A.blocked = function () {
    if (!A.user) return Promise.resolve(false);
    if (Date.now() - blockCache.t < 15000) return Promise.resolve(blockCache.v);
    return authed().then(function (sb) {
      if (!sb) return false;
      return sb.rpc("dea_am_i_blocked").then(function (r) {
        if (r.error) return false;
        blockCache = { t: Date.now(), v: r.data === true };
        return blockCache.v;
      });
    }).catch(function () { return false; });
  };
  /* Ingatan milik akun sendiri (tabel user_memory, RLS). Hapus = DELETE sungguhan; dua pengaturan keamanan tetap. */
  A.ingatan = {
    list: function () {
      return authed().then(function (sb) {
        if (!sb || !A.user) return { error: true };
        var uid = A.user.id;
        return sb.from("user_memory").select("memory_key, memory_value").eq("user_id", uid).then(function (r) {
          return r.error || !r.data || !A.user || A.user.id !== uid ? { error: true } : { rows: r.data };
        });
      }).catch(function () { return { error: true }; });
    },
    hapus: function (keys) {
      return authed().then(function (sb) {
        if (!sb || !A.user) return { error: true };
        var q = sb.from("user_memory").delete().eq("user_id", A.user.id);
        q = keys ? q.in("memory_key", keys) : q.not("memory_key", "in", "(ingatan_mati,mode_aman)");
        return q.then(function (r) { return { error: !!r.error }; });
      }).catch(function () { return { error: true }; });
    }
  };
  A.cloud = {
    list: function () {
      return authed().then(function (sb) {
        if (!sb) return [];
        return sb.from("ai_chats").select("id, title, type, created_at").eq("user_id", A.user.id)
          .order("created_at", { ascending: false }).limit(20).then(function (r) {
            return (r.error || !r.data) ? [] : r.data.map(function (c) {
              return { id: c.id, title: c.title, mode: MODE_OF[c.type] || "ngobrol", at: Date.parse(c.created_at) || Date.now() };
            });
          });
      }).catch(function () { return []; });
    },
    messages: function (chatId) {
      return authed().then(function (sb) {
        if (!sb) return null;
        function load(cols) {
          return sb.from("ai_messages").select(cols).eq("chat_id", chatId).order("created_at", { ascending: false }).limit(100);
        }
        // kolom "sources" baru ada setelah supabase/sumber.sql dijalankan; sebelum itu, muat tanpa kolom tersebut
        return load("id, role, content, created_at, sources, suara")
          .then(function (r) { return r.error ? load("id, role, content, created_at, sources") : r; })
          .then(function (r) { return r.error ? load("id, role, content, created_at") : r; })
          .then(function (r) {
            if (r.error || !r.data) return null;
            return r.data.reverse().map(function (m) {
              var out = { id: m.id, role: m.role === "user" ? "user" : "dea", content: m.content, at: Date.parse(m.created_at) || Date.now() };
              if (window.DeaGambar && out.role === "dea") window.DeaGambar.bongkar(out);
              if (Array.isArray(m.sources) && m.sources.length) out.src = m.sources;
              if (m.suara) out.suara = m.suara;
              return out;
            });
          });
      }).catch(function () { return null; });
    },
    saveChat: function (chat) {
      enqueue(function () {
        return authed().then(function (sb) {
          if (!sb) return;
          return sb.from("ai_chats").insert({ id: chat.id, user_id: A.user.id, title: String(chat.title || "Obrolan baru").slice(0, 80), type: TYPE_OF[chat.mode] || "bebas" });
        });
      });
    },
    selesai: function () { return queue; },
    saveMessage: function (chatId, m) {
      enqueue(function () {
        return authed().then(function (sb) {
          if (!sb) return;
          var text = String(m.content || "").slice(0, 8000);
          // gambar: URL dititipkan sebagai penanda di content (tanpa kolom / SQL baru); dibongkar lagi saat dimuat
          var stored = m.img && window.DeaGambar ? window.DeaGambar.kemas(text, m.img) : text;
          var row = { id: m.id, chat_id: chatId, role: m.role === "user" ? "user" : "assistant", content: stored };
          var withSrc = m.src && m.src.length;
          var save = sb.from("ai_messages").insert(withSrc ? Object.assign({ sources: m.src.slice(0, 12) }, row) : row);
          // kolom belum ada: simpan ulang tanpa sumber supaya pesannya tidak hilang
          if (withSrc) save = save.then(function (r) { return r && r.error ? sb.from("ai_messages").insert(row) : r; });
          var writes = [save];
          if (m.role === "user") lastUserText = text.slice(0, 4000);
          else if (lastUserText) {
            var prompt = lastUserText;
            lastUserText = "";
            writes.push(sb.rpc("dea_log_chat", { p_message: prompt, p_reply: text.slice(0, 4000) }));
          }
          return Promise.all(writes);
        });
      });
    },
    /* Penilaian 👍/👎 (rpc rate_message di supabase/learning.sql). Menunggu antrean simpan pesan supaya jawabannya sudah ada di ai_messages.
       Klien hanya mengirim id pesan + rating + alasan; teksnya dibaca server dari ai_messages. Hasil: { error: null | "pesan ramah" }. */
    rate: function (mid, rating, reason) {
      var p = queue.then(authed).then(function (sb) {
        if (!sb) return { error: "Masuk dulu untuk menilai jawaban." };
        return sb.rpc("rate_message", { p_message_id: mid, p_rating: rating, p_reason: reason || null }).then(function (r) {
          if (!r.error) return { error: null };
          var t = (String(r.error.message || "") + " " + String(r.error.code || "")).toLowerCase();
          if (/pesan tidak ditemukan|isi kosong/.test(t)) return { error: "Jawaban ini belum tersimpan di akunmu, jadi belum bisa dinilai." };
          if (/pgrst202|could not find the function|404/.test(t)) return { error: "Fitur penilaian belum aktif di server." };
          if (/login diperlukan|28000|jwt/.test(t)) return { error: "Sesi berakhir. Silakan masuk kembali." };
          return { error: friendly(r.error) };
        });
      }).catch(function (e) { return { error: friendly(e) }; });
      queue = p.then(function () {}, function () {});
      return p;
    },
    /* Hapus SEMUA riwayat akun ini. Pesan ikut terhapus lewat ON DELETE CASCADE; RLS membatasi ke milik sendiri.
       Masuk antrean supaya penyimpanan yang masih berjalan selesai dulu. Hasil: { error: boolean }. */
    removeAll: function () {
      var p = queue.then(authed).then(function (sb) {
        if (!sb || !A.user) return { error: true };
        return sb.from("ai_chats").delete().eq("user_id", A.user.id).then(function (r) { return { error: !!r.error }; });
      }).catch(function () { return { error: true }; });
      queue = p.then(function () {});
      return p;
    },
    remove: function (id) {
      enqueue(function () {
        return authed().then(function (sb) { if (sb) return sb.from("ai_chats").delete().eq("id", id); });
      });
    }
  };

  window.DeaAuth = A;

  /* ---------- lembar login (markup ada di index.html: #login) ---------- */
  function $(id) { return document.getElementById(id); }
  var WA_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#25D366" d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372s-1.04 1.016-1.04 2.479 1.065 2.876 1.213 3.074c.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/></svg>';
  var PK_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="4"/><path d="M3 20c0-3.3 2.7-6 6-6h2"/><path d="M17 13v8M14.5 17.5 17 20l2.5-2.5"/></svg>';

  function init() {
    var box = $("login");
    if (!box) return;
    var view = "login"; // login | phone | sent | recovery | akun
    var tab = "in";
    var busy = false;
    var timers = { ph: null, sent: null };
    var PANELS = { login: "login-main", phone: "login-phone", sent: "login-sent", recovery: "login-recovery", akun: "login-akun" };

    function say(text, ok) {
      var m = $("login-msg");
      m.hidden = !text;
      m.textContent = text || "";
      m.className = "login-msg" + (ok ? " ok" : "");
      m.setAttribute("role", ok ? "status" : "alert");
    }
    function setBusy(b) { busy = b; box.classList.toggle("busy", b); }
    function head() {
      var t = "Masuk ke Dea", s = "Satu akun untuk Dea dan gowithdme.com. Riwayat tersimpan dan jatah chat lebih besar.";
      if (view === "login" && tab === "up") { t = "Buat akun Dea"; s = "Gratis. Riwayat obrolanmu tersimpan dan jatah chat jadi lebih besar."; }
      if (view === "phone") { t = "Lanjut dengan WhatsApp"; s = "Kami kirim kode 6 digit ke nomor WhatsApp kamu."; }
      if (view === "sent") { t = "Cek email kamu"; s = ""; }
      if (view === "recovery") { t = "Buat password baru"; s = "Tautan reset diterima. Isi password baru (minimal 8 karakter)."; }
      if (view === "akun") { t = A.name(); s = (A.user && A.user.email) || ""; }
      $("login-title").textContent = t;
      $("login-sub").textContent = s;
      $("login-sub").hidden = !s;
    }
    function paint() {
      Object.keys(PANELS).forEach(function (k) { $(PANELS[k]).hidden = k !== view; });
      head();
    }
    function setTab(t) {
      tab = t;
      $("lg-t-in").classList.toggle("on", t === "in");
      $("lg-t-up").classList.toggle("on", t === "up");
      $("lg-t-in").setAttribute("aria-selected", String(t === "in"));
      $("lg-t-up").setAttribute("aria-selected", String(t === "up"));
      $("lg-in").hidden = t !== "in";
      $("lg-up").hidden = t !== "up";
      say("");
      head();
    }
    function go(v, focusId) {
      view = v;
      say("");
      paint();
      var f = focusId && $(focusId);
      if (f) setTimeout(function () { f.focus(); }, 30);
    }
    function open(v, t) {
      if (t) setTab(t);
      go(v || "login");
      box.hidden = false;
      client(); // mulai unduh supabase-js lebih awal
      var first = view === "recovery" ? "login-newpass" : view === "akun" ? "login-out" : (tab === "up" ? "reg-nick" : "login-email");
      setTimeout(function () { var n = $(first); if (n && view !== "login") n.focus(); }, 30);
    }
    function close() { box.hidden = true; say(""); setBusy(false); }
    A.openLogin = open;

    // tombol Masuk / nama akun
    function paintButtons() {
      document.querySelectorAll("[data-auth]").forEach(function (b) {
        var T = window.DeaI18n ? window.DeaI18n.t : function (s) { return s; };
        b.textContent = A.user ? A.name().slice(0, 14) : T("Masuk");
        b.setAttribute("aria-label", A.user ? T("Akun ") + A.name() : T("Masuk"));
      });
    }
    A.paintButtons = paintButtons;
    document.querySelectorAll("[data-auth]").forEach(function (b) {
      b.addEventListener("click", function () { open(A.user ? "akun" : "login"); });
    });
    $("login-x").addEventListener("click", close);
    box.addEventListener("click", function (e) { if (e.target === box) close(); });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !box.hidden) close(); });

    // tab Masuk / Daftar
    $("lg-t-in").addEventListener("click", function () { setTab("in"); });
    $("lg-t-up").addEventListener("click", function () { setTab("up"); });

    // penyedia OAuth: deret ikon
    var grid = $("login-providers");
    PROVIDERS.forEach(function (p) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "lg-ic";
      b.setAttribute("aria-label", p[1]);
      b.title = p[1];
      b.innerHTML = ICONS[p[0]];
      b.addEventListener("click", function () {
        if (busy) return;
        setBusy(true); say("Mengarahkan ke " + p[1] + "…", true);
        A.oauth(p[0]).then(function (r) { if (r.error) { setBusy(false); say(r.error); } });
      });
      grid.appendChild(b);
    });

    function run(fn_, okText) {
      if (busy) return Promise.resolve(false);
      setBusy(true); say("");
      return fn_().then(function (r) {
        setBusy(false);
        if (r.error) say(r.error); else if (okText) say(okText, true);
        return r;
      });
    }

    // ---- masuk dengan email ----
    $("login-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var em = $("login-email").value, pw = $("login-pass").value;
      if (!em.trim() || !pw) return say("Isi email dan password.");
      run(function () { return A.signIn(em, pw); }).then(function (r) {
        if (r && r.unconfirmed) showSent(em.trim(), r.error); // berhasil: SIGNED_IN menutup lembar ini
      });
    });
    $("login-forgot").addEventListener("click", function () {
      var em = $("login-email").value;
      run(function () { return A.reset(em); }, "Tautan reset dikirim ke email.");
    });
    $("login-magic").addEventListener("click", function () {
      var em = $("login-email").value;
      run(function () { return A.magic(em); }, "Link masuk dikirim. Buka emailmu lalu ketuk tombolnya.");
    });

    // ---- daftar ----
    function bad(id, text) { var n = $(id); n.setAttribute("aria-invalid", "true"); say(text); n.focus(); }
    ["reg-nick", "reg-email", "reg-pass", "reg-agree"].forEach(function (id) {
      $(id).addEventListener(id === "reg-agree" ? "change" : "input", function () { $(id).removeAttribute("aria-invalid"); });
    });
    $("reg-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var nick = $("reg-nick").value.trim(), em = $("reg-email").value.trim(), pw = $("reg-pass").value;
      if (nick.length < 3) return bad("reg-nick", "Nama panggilan minimal 3 karakter.");
      if (/@|https?:|www\./i.test(nick)) return bad("reg-nick", "Nama panggilan tidak boleh berisi email atau tautan.");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em)) return bad("reg-email", "Isi email yang valid.");
      if (pw.length < 8) return bad("reg-pass", "Password minimal 8 karakter.");
      if (!$("reg-agree").checked) return bad("reg-agree", "Centang persetujuan Syarat dan Kebijakan Privasi dulu.");
      run(function () { return A.signUp(em, pw, nick); }).then(function (r) {
        if (!r || r.error) return;
        if (r.needConfirm) showSent(em);
        else say("Akun dibuat. Selamat datang!", true); // konfirmasi email nonaktif: SIGNED_IN menutup lembar ini
      });
    });

    // ---- panel "cek email" ----
    function cooldown(btn, key, label) {
      var n = 60;
      clearInterval(timers[key]);
      btn.disabled = true; btn.textContent = label + " (" + n + ")";
      timers[key] = setInterval(function () {
        n--;
        if (n <= 0) { clearInterval(timers[key]); btn.disabled = false; btn.textContent = label; }
        else btn.textContent = label + " (" + n + ")";
      }, 1000);
    }
    function showSent(email, note) {
      $("sent-to").textContent = "Kami kirim tautan konfirmasi ke " + email + ".";
      $("sent-to").dataset.email = email;
      go("sent", "sent-re");
      if (note) say(note);
      cooldown($("sent-re"), "sent", "Kirim ulang email");
    }
    $("sent-re").addEventListener("click", function () {
      var em = $("sent-to").dataset.email;
      if (!em) return;
      run(function () { return A.resendSignup(em); }, "Email dikirim ulang.").then(function (r) {
        if (r && !r.error) cooldown($("sent-re"), "sent", "Kirim ulang email");
      });
    });
    $("sent-chg").addEventListener("click", function () {
      var em = $("sent-to").dataset.email || "";
      clearInterval(timers.sent);
      setTab("up"); go("login", "reg-email");
      $("reg-email").value = em;
    });

    // ---- WhatsApp ----
    function openPhone() {
      $("ph-s1").hidden = false; $("ph-s2").hidden = true;
      go("phone", "ph-num");
    }
    $("lg-wa").innerHTML = WA_ICON + "<span>Masuk dengan WhatsApp</span>";
    $("lg-wa2").innerHTML = WA_ICON + "<span>Daftar dengan WhatsApp</span>";
    $("lg-wa").addEventListener("click", openPhone);
    $("lg-wa2").addEventListener("click", openPhone);
    $("ph-back").addEventListener("click", function () { clearInterval(timers.ph); go("login"); });
    $("ph-chg").addEventListener("click", function () { clearInterval(timers.ph); say(""); $("ph-s2").hidden = true; $("ph-s1").hidden = false; $("ph-num").focus(); });
    function phSend(fromResend) {
      run(function () { return A.phoneSend($("ph-num").value); }, "Kode dikirim ke WhatsApp kamu.").then(function (r) {
        if (!r) return;
        if (!r.error || (r.wait && !$("ph-s2").hidden)) {
          if (!r.error) {
            $("ph-s1").hidden = true; $("ph-s2").hidden = false;
            $("ph-to").textContent = "Kode 6 digit dikirim ke WhatsApp +62 " + A.phoneNum($("ph-num").value);
            $("ph-code").value = ""; $("ph-code").focus();
          }
          cooldown($("ph-re"), "ph", "Kirim ulang kode");
        }
      });
    }
    $("ph-re").addEventListener("click", function () { phSend(true); });
    $("ph-form").addEventListener("submit", function (e) {
      e.preventDefault();
      if ($("ph-s2").hidden) return phSend(false);
      var nick = $("ph-nick").value.trim();
      if (nick && (nick.length < 3 || /@|https?:|www\./i.test(nick))) return say("Nama panggilan minimal 3 karakter dan tanpa email atau tautan.");
      run(function () { return A.phoneVerify($("ph-num").value, $("ph-code").value, nick); }, "Berhasil. Mengarahkan…");
    });
    ["ph-num", "ph-code"].forEach(function (id) { $(id).addEventListener("input", function () { say(""); }); });

    // ---- passkey (hanya bila perangkat mendukung) ----
    var pk = $("lg-pk");
    if (A.passkeySupported()) {
      pk.hidden = false;
      pk.innerHTML = PK_ICON + "<span>Masuk dengan Passkey</span>";
      pk.addEventListener("click", function () {
        run(function () { return A.passkeyLogin(); }, "Berhasil. Mengarahkan…");
      });
    }

    // ---- password baru & keluar ----
    $("login-recovery").addEventListener("submit", function (e) {
      e.preventDefault();
      run(function () { return A.newPassword($("login-newpass").value); }, "Password diperbarui.").then(function (r) {
        if (r && !r.error) setTimeout(close, 900);
      });
    });
    $("login-out").addEventListener("click", function () {
      run(function () { return A.signOut(); }).then(function (r) { if (r && !r.error) close(); });
    });

    A.onChange(function (event) {
      paintButtons();
      if ((event === "SIGNED_IN" || event === "INITIAL_SESSION") && A.user) {
        blockCache = { t: 0, v: false };
        authed().then(function (sb) { if (sb) return touchUser(sb); });
      }
      if (event === "SIGNED_IN" && !box.hidden && view !== "akun") close();
      if (event === "SIGNED_OUT" && !box.hidden && view === "akun") close();
      if (event === "PASSWORD_RECOVERY") open("recovery");
    });
    paintButtons();
    paint();

    // kembali dari tautan: tampilkan galat bila ada
    if (arrival.error || arrival.error_code) {
      var d = String(arrival.error_description || arrival.error_code || "").toLowerCase();
      open("login");
      say(/expired/.test(d) ? "Tautan sudah kedaluwarsa. Minta tautan baru, atau masuk dengan cara lain."
        : /denied|cancel/.test(d) ? "Login dibatalkan."
        : "Login tidak berhasil. Coba lagi atau pakai cara masuk lain.");
    }
    A.start();
    // bersihkan token dari alamat setelah supabase-js membacanya
    if (arrival.access_token || arrival.error || arrival.error_code) {
      setTimeout(function () { try { history.replaceState(null, "", location.pathname); } catch (e) {} }, 1500);
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
