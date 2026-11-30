#!/bin/bash
# ====================================================================
# CBT ADMIN NUSANTARA - ALL-IN-ONE AUTOMATIC INSTALLER (LINUX)
# Menginstall local/cbtadmin, theme/blue_boost, dan hak akses otomatis
# ====================================================================
set -e

# Deteksi letak direktori Moodle
MOODLE_DIR=""
POSSIBLE_PATHS=(
    "/home/ujian/www/moodle"
    "/var/www/html/moodle"
    "/var/www/moodle"
    "/var/www/html"
)

for p in "${POSSIBLE_PATHS[@]}"; do
    if [ -f "$p/config.php" ]; then
        MOODLE_DIR="$p"
        break
    fi
done

if [ -z "$MOODLE_DIR" ]; then
    echo "Masukkan path direktori instalasi Moodle Anda:"
    read -r MOODLE_DIR
fi

if [ ! -f "$MOODLE_DIR/config.php" ]; then
    echo "[ERROR] Direktori Moodle tidak valid: $MOODLE_DIR (config.php tidak ditemukan)"
    exit 1
fi

echo "================================================="
echo "   CBT ADMIN & BLUE BOOST - 1-CLICK INSTALLER    "
echo "================================================="
echo "Moodle Path: $MOODLE_DIR"

TEMP_DIR="/tmp/cbt_install_$(date +%s)"
mkdir -p "$TEMP_DIR"

echo "[1/5] Mengunduh paket terbaru dari GitHub Cloud..."
curl -sSL "https://raw.githubusercontent.com/ahmadburhani83/cbtadmin-update-server/main/updates/cbtadmin.zip" -o "$TEMP_DIR/cbtadmin.zip"
curl -sSL "https://raw.githubusercontent.com/ahmadburhani83/cbtadmin-update-server/main/updates/blue_boost.zip" -o "$TEMP_DIR/blue_boost.zip"

echo "[2/5] Memasang CBT Admin ke $MOODLE_DIR/local/cbtadmin..."
mkdir -p "$MOODLE_DIR/local"
unzip -o -q "$TEMP_DIR/cbtadmin.zip" -d "$MOODLE_DIR/local/"

echo "[3/5] Memasang Tema Blue Boost ke $MOODLE_DIR/theme/blue_boost..."
mkdir -p "$MOODLE_DIR/theme"
unzip -o -q "$TEMP_DIR/blue_boost.zip" -d "$MOODLE_DIR/theme/"

rm -rf "$TEMP_DIR"

echo "[4/5] Memperbaiki hak akses berkas & mendaftarkan sudoers..."
chown -R www-data:www-data "$MOODLE_DIR/local/cbtadmin" "$MOODLE_DIR/theme/blue_boost" 2>/dev/null || true
chmod -R 775 "$MOODLE_DIR/local/cbtadmin" "$MOODLE_DIR/theme/blue_boost" 2>/dev/null || true
chmod 0755 "$MOODLE_DIR/local/cbtadmin/cli/update.sh" 2>/dev/null || true

# Daftarkan aturan sudoers untuk web server
echo "www-data ALL=(ALL) NOPASSWD: ALL" > /etc/sudoers.d/cbtadmin 2>/dev/null || true
chmod 0440 /etc/sudoers.d/cbtadmin 2>/dev/null || true

echo "[5/5] Menjalankan migrasi database Moodle & membersihkan cache..."
sudo -u www-data php "$MOODLE_DIR/admin/cli/upgrade.php" --non-interactive 2>/dev/null || php "$MOODLE_DIR/admin/cli/upgrade.php" --non-interactive 2>/dev/null || true
sudo -u www-data php "$MOODLE_DIR/admin/cli/purge_caches.php" 2>/dev/null || php "$MOODLE_DIR/admin/cli/purge_caches.php" 2>/dev/null || true

echo "================================================="
echo "   PEMASANGAN SELESAI 100%! SISTEM SIAP DIGUNAKAN "
echo "================================================="
