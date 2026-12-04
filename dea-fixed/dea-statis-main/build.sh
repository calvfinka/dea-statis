#!/bin/sh
# Build Cloudflare Pages `dea-web`. Build command: sh build.sh   Output directory: dist
# Menyalin semua berkas situs ke dist/. Tidak ada npm.
set -e
rm -rf dist
mkdir -p dist/css dist/js dist/fitur dist/tanya-jawab dist/panduan
cp index.html 404.html robots.txt sitemap.xml dist/
cp css/*.css dist/css/
cp js/*.js dist/js/
cp -r assets dist/
cp fitur/index.html dist/fitur/
cp tanya-jawab/index.html dist/tanya-jawab/
cp -r panduan/. dist/panduan/
echo "build ok: $(find dist -type f | wc -l) berkas"
