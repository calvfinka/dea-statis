package com.gowithdme.deaapp;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.*;

public class MainActivity extends Activity {
    static final String HOST = "ai.gowithdme.com";
    static final String SITUS = "https://" + HOST + "/";
    static final String SUPABASE = "jhqkylnqvhrljpaknjcg.supabase.co";
    private WebView web;
    private ValueCallback<Uri[]> berkas;
    private PermissionRequest izin;

    @Override protected void onCreate(Bundle s) {
        super.onCreate(s);
        web = new WebView(this);
        setContentView(web);
        WebSettings w = web.getSettings();
        w.setJavaScriptEnabled(true);
        w.setDomStorageEnabled(true);
        w.setAllowFileAccess(false);
        w.setUserAgentString(w.getUserAgentString() + " DeaApp/1.0");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (SUPABASE.equals(u.getHost()) && "/auth/v1/authorize".equals(u.getPath())) { login(u); return true; }
                if ("https".equals(u.getScheme()) && HOST.equals(u.getHost())) return false;
                bukaLuar(u);
                return true;
            }
            @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) {
                if (r.isForMainFrame()) v.loadDataWithBaseURL(null, "<meta name=viewport content='width=device-width'>"
                    + "<body style='font-family:sans-serif;text-align:center;padding-top:30vh'><h2>Tidak tersambung</h2>"
                    + "<a href='" + SITUS + "'>Coba lagi</a>", "text/html", "utf-8", null);
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (berkas != null) berkas.onReceiveValue(null);
                berkas = cb;
                try { startActivityForResult(p.createIntent(), 1); }
                catch (Exception e) { berkas = null; return false; }
                return true;
            }
            @Override public void onPermissionRequest(PermissionRequest r) {
                boolean mic = java.util.Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_AUDIO_CAPTURE);
                if (!mic || !HOST.equals(r.getOrigin().getHost())) { r.deny(); return; }
                izin = r;
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) beriIzin();
                else requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, 2);
            }
        });
        if (!dariLogin(getIntent())) web.loadUrl(SITUS);
    }

    private void bukaLuar(Uri u) {
        try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
    }

    /* Google menolak login di WebView, jadi dibuka di browser lalu kembali ke aplikasi. */
    private void login(Uri u) {
        Uri.Builder b = u.buildUpon().clearQuery();
        for (String k : u.getQueryParameterNames())
            if (!k.equals("redirect_to")) b.appendQueryParameter(k, u.getQueryParameter(k));
        b.appendQueryParameter("redirect_to", "com.gowithdme.deaapp://login");
        getPreferences(MODE_PRIVATE).edit().putLong("login", System.currentTimeMillis()).apply();
        bukaLuar(b.build());
    }

    /* Hanya diterima bila login memang dimulai dari aplikasi ini, paling lama 10 menit lalu. */
    private boolean dariLogin(Intent i) {
        Uri u = i == null ? null : i.getData();
        if (u == null || !"com.gowithdme.deaapp".equals(u.getScheme())) return false;
        long mulai = getPreferences(MODE_PRIVATE).getLong("login", 0);
        String f = u.getEncodedFragment();
        if (f == null || System.currentTimeMillis() - mulai > 600000) return false;
        getPreferences(MODE_PRIVATE).edit().remove("login").apply();
        web.loadUrl(SITUS + "?login=" + mulai + "#" + f);
        return true;
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); dariLogin(i); }

    private void beriIzin() {
        if (izin != null) izin.grant(new String[]{PermissionRequest.RESOURCE_AUDIO_CAPTURE});
        izin = null;
    }

    @Override public void onRequestPermissionsResult(int kode, String[] p, int[] hasil) {
        if (kode != 2) return;
        if (hasil.length > 0 && hasil[0] == PackageManager.PERMISSION_GRANTED) beriIzin();
        else if (izin != null) { izin.deny(); izin = null; }
    }

    @Override protected void onActivityResult(int kode, int hasil, Intent data) {
        if (kode != 1 || berkas == null) return;
        berkas.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(hasil, data));
        berkas = null;
    }

    @Override public void onBackPressed() {
        if (web.canGoBack()) web.goBack(); else super.onBackPressed();
    }
}
