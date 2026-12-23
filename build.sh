#!/bin/sh
# Build Cloudflare Pages `dea-web`. Build command: sh build.sh   Output directory: dist
# Menyalin semua berkas situs ke dist/ lalu mengganti ?v=N di HTML dengan hash isi berkas (otomatis,
# tidak perlu lagi menaikkan angka manual). Tidak ada npm.
set -e
rm -rf dist
mkdir -p dist/css dist/js dist/fitur dist/tanya-jawab dist/panduan
cp index.html 404.html robots.txt sitemap.xml _headers manifest.webmanifest sw.js dist/
cp css/*.css dist/css/
cp js/*.js dist/js/
cp -r assets dist/
cp -r unduh dist/
if [ -d .well-known ]; then cp -r .well-known dist/; fi
cp fitur/index.html dist/fitur/
cp tanya-jawab/index.html dist/tanya-jawab/
cp -r panduan/. dist/panduan/

# Cache-busting: ?v=<8 huruf hash isi berkas>. Berkas tak berubah = alamat tak berubah; berubah = alamat baru.
# Hanya berkas css/ dan js/ yang punya ?v= di HTML yang diganti; aset lain (favicon dst) tidak disentuh.
HTMLS=$(find dist -name '*.html')
for f in dist/css/*.css dist/js/*.js; do
  name=$(basename "$f")
  h=$(sha1sum "$f" | cut -c1-8)
  esc=$(printf '%s' "$name" | sed 's/\./\\./g')
  for page in $HTMLS; do
    sed -i -E "s#(/|\")${esc}\?v=[0-9A-Za-z._-]+#\1${name}?v=${h}#g" "$page"
  done
done
echo "build ok: $(find dist -type f | wc -l) berkas"
