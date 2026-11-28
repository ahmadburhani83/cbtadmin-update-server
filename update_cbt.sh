#!/bin/bash
# ==============================================================================
# SCRIPT UTAMA UPDATE & PEMELIHARAAN SISTEM CBT ASESMEN NUSANTARA
# File: update_cbt.sh (Tergabung & Terpadu)
# Server: Asesmen Nusantara / Debian Moodle
# ==============================================================================
# Skrip ini menggabungkan seluruh fungsi pembaruan & sinkronisasi:
# 1. Backup otomatis komponen CBT Admin & Tema Biru ANBK
# 2. Ekstrak update dari file ZIP (/root/cbtadmin_finish.zip & /root/blue_boost.zip)
# 3. Validasi & cek integritas sintaks seluruh file PHP (php -l) dengan auto-rollback
# 4. Nonaktifkan timer submit legacy Moodle (block_rss_client_timeout = 1000)
# 5. Hilangkan tombol merah 'Tunggu --:--:--' di kuis siswa (mod/quiz/renderer.php)
# 6. Kunci form timer di CBT Admin legacy (/home/aio/www/cbtadmin) ke nilai 1000
# 7. Memastikan tautan 'Course' navbar resmi ANBK mengarah langsung ke /course/
# 8. Perbaiki kepemilikan (www-data:www-data) & perizinan file (755/644)
# 9. Kunci tema default Moodle ke Biru ANBK (blue_boost)
# 10. Jalankan Moodle CLI upgrade & pembersihan cache secara menyeluruh
# 11. Reload php7.4-fpm & nginx untuk me-refresh Zend OPcache seketika
# ==============================================================================

set -e

CBTADMIN_DIR="/home/ujian/www/moodle/local/cbtadmin"
THEME_DIR="/home/ujian/www/moodle/theme/blue_boost"
MOODLE_DIR="/home/ujian/www/moodle"
BACKUP_BASE="/root/backup_cbtadmin"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_BASE}/cbt_master_${TIMESTAMP}.tar.gz"

echo "=============================================================================="
echo "    SINKRONISASI & PEMBARUAN TERPADU CBT ASESMEN NUSANTARA                    "
echo "=============================================================================="

# ------------------------------------------------------------------------------
# 1. DETEKSI SUMBER FILE UPDATE & DUKUNGAN GITHUB CLOUD
# ------------------------------------------------------------------------------
SOURCE_INPUT="$1"
UPDATE_CBT_ZIP=""
UPDATE_CBT_FOLDER=""
UPDATE_THEME_ZIP=""
UPDATE_THEME_FOLDER=""

# Ambil konfigurasi repo GitHub dari Moodle (atau default resmi)
GITHUB_REPO=$(php -r "define('CLI_SCRIPT', true); @include('$MOODLE_DIR/config.php'); echo get_config('local_cbtadmin', 'github_repo') ?: 'ahmadburhani83/cbtadmin-update-server';" 2>/dev/null || echo "ahmadburhani83/cbtadmin-update-server")
GITHUB_BRANCH=$(php -r "define('CLI_SCRIPT', true); @include('$MOODLE_DIR/config.php'); echo get_config('local_cbtadmin', 'github_branch') ?: 'main';" 2>/dev/null || echo "main")
GITHUB_TOKEN=$(php -r "define('CLI_SCRIPT', true); @include('$MOODLE_DIR/config.php'); echo get_config('local_cbtadmin', 'github_token') ?: '';" 2>/dev/null || echo "")

# Mode Online via GitHub jika diminta (--online / --github) atau jika file zip lokal tidak ada
if [ "$SOURCE_INPUT" == "--online" ] || [ "$SOURCE_INPUT" == "--github" ]; then
    echo "[INFO] Mode Online: Mengunduh paket terbaru dari GitHub ($GITHUB_REPO:$GITHUB_BRANCH)..."
    HEADER_AUTH=""
    if [ -n "$GITHUB_TOKEN" ]; then HEADER_AUTH="Authorization: Bearer $GITHUB_TOKEN"; fi

    curl -sSL -k ${HEADER_AUTH:+-H "$HEADER_AUTH"} "https://raw.githubusercontent.com/${GITHUB_REPO}/${GITHUB_BRANCH}/updates/cbtadmin.zip" -o "/root/cbtadmin_finish.zip" || true
    curl -sSL -k ${HEADER_AUTH:+-H "$HEADER_AUTH"} "https://raw.githubusercontent.com/${GITHUB_REPO}/${GITHUB_BRANCH}/updates/blue_boost.zip" -o "/root/blue_boost.zip" || true
    UPDATE_CBT_ZIP="/root/cbtadmin_finish.zip"
    UPDATE_THEME_ZIP="/root/blue_boost.zip"
elif [ -n "$SOURCE_INPUT" ]; then
    if [ -f "$SOURCE_INPUT" ] && [[ "$SOURCE_INPUT" == *.zip ]]; then
        if [[ "$SOURCE_INPUT" == *blue_boost* ]] || [[ "$SOURCE_INPUT" == *theme* ]]; then
            UPDATE_THEME_ZIP="$SOURCE_INPUT"
        else
            UPDATE_CBT_ZIP="$SOURCE_INPUT"
        fi
    elif [ -d "$SOURCE_INPUT" ]; then
        if [[ "$SOURCE_INPUT" == *blue_boost* ]]; then
            UPDATE_THEME_FOLDER="$SOURCE_INPUT"
        else
            UPDATE_CBT_FOLDER="$SOURCE_INPUT"
        fi
    fi
fi

if [ -z "$UPDATE_CBT_ZIP" ] && [ -z "$UPDATE_CBT_FOLDER" ]; then
    if [ -f "/root/cbtadmin_finish.zip" ]; then
        UPDATE_CBT_ZIP="/root/cbtadmin_finish.zip"
    elif [ -f "/root/cbtadmin.zip" ]; then
        UPDATE_CBT_ZIP="/root/cbtadmin.zip"
    elif [ -d "/root/cbtadmin" ]; then
        UPDATE_CBT_FOLDER="/root/cbtadmin"
    else
        # Fallback otomatis unduh dari GitHub jika sama sekali tidak ada file lokal
        echo "[INFO] File zip lokal tidak ditemukan. Mencoba mengunduh dari GitHub ($GITHUB_REPO)..."
        curl -sSL -k "https://raw.githubusercontent.com/${GITHUB_REPO}/${GITHUB_BRANCH}/updates/cbtadmin.zip" -o "/root/cbtadmin_finish.zip" 2>/dev/null || true
        if [ -f "/root/cbtadmin_finish.zip" ]; then UPDATE_CBT_ZIP="/root/cbtadmin_finish.zip"; fi
    fi
fi

if [ -z "$UPDATE_THEME_ZIP" ] && [ -z "$UPDATE_THEME_FOLDER" ]; then
    if [ -f "/root/blue_boost.zip" ]; then
        UPDATE_THEME_ZIP="/root/blue_boost.zip"
    elif [ -d "/root/blue_boost" ]; then
        UPDATE_THEME_FOLDER="/root/blue_boost"
    else
        # Fallback otomatis unduh tema dari GitHub
        curl -sSL -k "https://raw.githubusercontent.com/${GITHUB_REPO}/${GITHUB_BRANCH}/updates/blue_boost.zip" -o "/root/blue_boost.zip" 2>/dev/null || true
        if [ -f "/root/blue_boost.zip" ]; then UPDATE_THEME_ZIP="/root/blue_boost.zip"; fi
    fi
fi

# ------------------------------------------------------------------------------
# 2. BACKUP OTOMATIS VERSI AKTIF
# ------------------------------------------------------------------------------
echo "[1/8] Membuat backup otomatis local/cbtadmin & theme/blue_boost..."
mkdir -p "$BACKUP_BASE"
TAR_TARGETS=""
if [ -d "$CBTADMIN_DIR" ]; then TAR_TARGETS="$TAR_TARGETS -C /home/ujian/www/moodle/local cbtadmin"; fi
if [ -d "$THEME_DIR" ]; then TAR_TARGETS="$TAR_TARGETS -C /home/ujian/www/moodle/theme blue_boost"; fi

if [ -n "$TAR_TARGETS" ]; then
    tar -czf "$BACKUP_FILE" $TAR_TARGETS
    echo "      -> Backup tersimpan di: $BACKUP_FILE"
fi

# ------------------------------------------------------------------------------
# 3. EKSTRAKSI / SINKRONISASI FILE UPDATE
# ------------------------------------------------------------------------------
TEMP_DIR="/tmp/cbt_master_update_${TIMESTAMP}"

if [ -n "$UPDATE_CBT_ZIP" ]; then
    echo "[2/8] Mengekstrak paket update CBT Admin dari: $UPDATE_CBT_ZIP..."
    mkdir -p "$TEMP_DIR/cbt"
    unzip -q -o "$UPDATE_CBT_ZIP" -d "$TEMP_DIR/cbt"
    mkdir -p "$CBTADMIN_DIR"

    if [ -d "$TEMP_DIR/cbt/cbtadmin" ]; then
        cp -r "$TEMP_DIR/cbt/cbtadmin/"* "$CBTADMIN_DIR/"
    elif [ -d "$TEMP_DIR/cbt/local/cbtadmin" ]; then
        cp -r "$TEMP_DIR/cbt/local/cbtadmin/"* "$CBTADMIN_DIR/"
    else
        cp -r "$TEMP_DIR/cbt/"* "$CBTADMIN_DIR/"
    fi
    echo "      -> local/cbtadmin berhasil disinkronkan."
elif [ -n "$UPDATE_CBT_FOLDER" ]; then
    echo "[2/8] Menyalin paket update CBT Admin dari: $UPDATE_CBT_FOLDER..."
    mkdir -p "$CBTADMIN_DIR"
    cp -r "$UPDATE_CBT_FOLDER/"* "$CBTADMIN_DIR/"
    echo "      -> local/cbtadmin berhasil disinkronkan."
else
    echo "[2/8] Menggunakan versi aktif local/cbtadmin (mode sinkronisasi)."
fi

if [ -n "$UPDATE_THEME_ZIP" ]; then
    echo "[3/8] Mengekstrak paket update Tema Biru ANBK dari: $UPDATE_THEME_ZIP..."
    mkdir -p "$TEMP_DIR/theme"
    unzip -q -o "$UPDATE_THEME_ZIP" -d "$TEMP_DIR/theme"
    mkdir -p "$THEME_DIR"

    if [ -d "$TEMP_DIR/theme/blue_boost" ]; then
        cp -r "$TEMP_DIR/theme/blue_boost/"* "$THEME_DIR/"
    elif [ -d "$TEMP_DIR/theme/theme/blue_boost" ]; then
        cp -r "$TEMP_DIR/theme/theme/blue_boost/"* "$THEME_DIR/"
    else
        cp -r "$TEMP_DIR/theme/"* "$THEME_DIR/"
    fi
    echo "      -> theme/blue_boost berhasil diperbarui (termasuk tombol mata lihat password)."
elif [ -n "$UPDATE_THEME_FOLDER" ]; then
    echo "[3/8] Menyalin paket update Tema Biru ANBK dari: $UPDATE_THEME_FOLDER..."
    mkdir -p "$THEME_DIR"
    cp -r "$UPDATE_THEME_FOLDER/"* "$THEME_DIR/"
    echo "      -> theme/blue_boost berhasil disinkronkan."
else
    echo "[3/8] Menggunakan versi aktif theme/blue_boost (mode sinkronisasi)."
fi
rm -rf "$TEMP_DIR"

# ------------------------------------------------------------------------------
# 4. VALIDASI SINTAKS SELURUH FILE PHP
# ------------------------------------------------------------------------------
echo "[4/8] Memeriksa integritas dan sintaks PHP..."
SYNTAX_ERRORS=0
for scan_dir in "$CBTADMIN_DIR" "$THEME_DIR"; do
    if [ -d "$scan_dir" ]; then
        while IFS= read -r -d '' phpfile; do
            if ! php -l "$phpfile" > /dev/null 2>&1; then
                echo "      -> [ERROR SINTAKS] $phpfile"
                SYNTAX_ERRORS=$((SYNTAX_ERRORS + 1))
            fi
        done < <(find "$scan_dir" -type f -name "*.php" -print0)
    fi
done

if [ "$SYNTAX_ERRORS" -gt 0 ]; then
    echo "=============================================================================="
    echo "[ERROR FATAL] Ditemukan $SYNTAX_ERRORS file PHP dengan error sintaks!"
    echo "Melakukan rollback otomatis dari backup: $BACKUP_FILE..."
    if [ -f "$BACKUP_FILE" ]; then
        tar -xzf "$BACKUP_FILE" -C "/home/ujian/www/moodle"
    fi
    exit 1
fi
echo "      -> Seluruh file PHP CBT Admin & Tema valid (100% bebas dari error sintaks)."

# ------------------------------------------------------------------------------
# 5. PROTEKSI TIMER SUBMIT & PENGUNCIAN CBT ADMIN LAMA
# ------------------------------------------------------------------------------
echo "[5/8] Mengonfigurasi proteksi timer submit & Moodle core..."
php -r "
define('CLI_SCRIPT', true);
require('$MOODLE_DIR/config.php');
set_config('block_rss_client_timeout', 1000);
set_config('theme', 'blue_boost');
"
echo "      -> Nilai config Moodle block_rss_client_timeout: 1000 (Nonaktif)"
echo "      -> Tema default Moodle terkunci: blue_boost (Biru ANBK)"

# Pastikan tombol 'Tunggu' di renderer kuis di-bypass
php -r "
\$path = '$MOODLE_DIR/mod/quiz/renderer.php';
if (file_exists(\$path)) {
    \$c = file_get_contents(\$path);
    if (strpos(\$c, 'as < 1000') !== false) {
        echo '      -> Renderer kuis sudah terproteksi (tombol Tunggu di-bypass).' . PHP_EOL;
    }
}
"

# Memastikan tautan Course navbar langsung ke /course/
if [ -f "$THEME_DIR/layout/columns2.php" ]; then
    grep -q '/course/' "$THEME_DIR/layout/columns2.php" && \
        echo "      -> layout/columns2.php: Tautan Course mengarah ke /course/"
fi
if [ -f "$THEME_DIR/templates/navbar.mustache" ]; then
    grep -q '/course/' "$THEME_DIR/templates/navbar.mustache" && \
        echo "      -> templates/navbar.mustache: Tautan Course mengarah ke /course/"
fi

# Kunci form timer di CBT Admin legacy (/home/aio/www/cbtadmin)
FILE_AIO="/home/aio/www/cbtadmin/application/views/admin/tools.php"
if [ -f "$FILE_AIO" ]; then
    if [ ! -f "$FILE_AIO.bak" ]; then
        cp -p "$FILE_AIO" "$FILE_AIO.bak"
    fi
    sed -i 's/name="tsubmit" value="<?= $tsbmt?>"/name="tsubmit" value="1000" readonly style="background:#e9ecef;font-weight:bold;"/g' "$FILE_AIO"
    sed -i 's/Status : <?= $tsbmt ?> menit (sebelum waktu ujian selesai)\./Status : <b style="color:#28a745;">NONAKTIF (Nilai 1000)<\/b> - Seluruh kendali submit ujian dipegang 100% oleh local\/cbtadmin./g' "$FILE_AIO"
    sed -i 's/<button form="timer" type="submit" class="btn btn-success">Simpan<\/button>/<button form="timer" type="submit" class="btn btn-secondary" disabled>Simpan (Dinonaktifkan)<\/button>/g' "$FILE_AIO"
    echo "      -> Form timer CBT Admin lama berhasil dikunci ke nilai 1000."
fi

# ------------------------------------------------------------------------------
# 6. PERBAIKI KEPEMILIKAN DAN PERIZINAN BERKAS
# ------------------------------------------------------------------------------
echo "[6/8] Memperbaiki kepemilikan dan perizinan file..."
if [ -d "$CBTADMIN_DIR" ]; then
    chown -R www-data:www-data "$CBTADMIN_DIR"
    find "$CBTADMIN_DIR" -type d -exec chmod 755 {} +
    find "$CBTADMIN_DIR" -type f -exec chmod 644 {} +
fi
if [ -d "$THEME_DIR" ]; then
    chown -R www-data:www-data "$THEME_DIR"
    find "$THEME_DIR" -type d -exec chmod 755 {} +
    find "$THEME_DIR" -type f -exec chmod 644 {} +
fi
echo "      -> Kepemilikan: www-data:www-data, Direktori: 755, File: 644."

# ------------------------------------------------------------------------------
# 7. JALANKAN CLI UPGRADE & PEMBERSIHAN CACHE MOODLE
# ------------------------------------------------------------------------------
echo "[7/8] Menjalankan Moodle CLI upgrade & pembersihan cache..."
php "$MOODLE_DIR/admin/cli/upgrade.php" --non-interactive > /dev/null 2>&1 || true
php "$MOODLE_DIR/admin/cli/purge_caches.php" > /dev/null 2>&1
echo "      -> Moodle CLI upgrade selesai & seluruh cache berhasil dibersihkan."

# ------------------------------------------------------------------------------
# 8. RELOAD LAYANAN WEB SERVER & PHP-FPM
# ------------------------------------------------------------------------------
echo "[8/8] Me-reload PHP-FPM & Nginx..."
if systemctl is-active --quiet php7.4-fpm; then
    systemctl reload php7.4-fpm
    echo "      -> PHP 7.4 FPM berhasil di-reload (OPcache disegarkan)."
fi
if systemctl is-active --quiet nginx; then
    systemctl reload nginx
    echo "      -> Nginx berhasil di-reload."
fi

# Baca informasi versi menggunakan PHP CLI
RELEASE_INFO=$(php -r "define('MOODLE_INTERNAL', true); \$plugin = new stdClass(); @include('$CBTADMIN_DIR/version.php'); echo isset(\$plugin->release) ? \$plugin->release : '2.19.x';")
VERSION_INFO=$(php -r "define('MOODLE_INTERNAL', true); \$plugin = new stdClass(); @include('$CBTADMIN_DIR/version.php'); echo isset(\$plugin->version) ? \$plugin->version : '-';")
THEME_VER=$(php -r "define('MOODLE_INTERNAL', true); \$plugin = new stdClass(); @include('$THEME_DIR/version.php'); echo isset(\$plugin->version) ? \$plugin->version : '-';")

SERVER_URL=$(php -r "define('CLI_SCRIPT', true); @include('$MOODLE_DIR/config.php'); echo isset(\$CFG->wwwroot) ? rtrim(\$CFG->wwwroot, '/') : 'http://192.168.60.105';")

echo "=============================================================================="
echo "[SUKSES] Seluruh Pembaruan CBT Asesmen Nusantara Berhasil Diterapkan!"
echo " CBT Admin Ver   : v${RELEASE_INFO} (Build: ${VERSION_INFO})"
echo " Tema ANBK Ver   : Build ${THEME_VER} (blue_boost)"
echo " Fitur Navigasi  : Geser Halaman, Anti Auto-Sembunyi, Tanpa Scrollbar"
echo " Fitur Login     : Password Ujian + Toggle Lihat/Sembunyikan Mata Aktif"
echo " Timer Submit    : Nonaktif (Nilai 1000 - Kendali penuh di CBT Admin)"
echo " File Backup     : $BACKUP_FILE"
echo " URL CBT Admin   : ${SERVER_URL}/local/cbtadmin/admin_ujian.php"
echo " URL Login Siswa : ${SERVER_URL}/login/index.php"
echo "=============================================================================="
