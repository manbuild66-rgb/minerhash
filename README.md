# HASH256 Mining Bot — VPS Edition

Mining bot untuk token $HASH di hash256.org  
Puzzle: `keccak256(challenge ‖ nonce) < difficulty`

---

## Persyaratan VPS

- OS: Ubuntu 20.04 / 22.04 (atau Debian)
- RAM: minimal 512 MB
- Node.js: v18 atau lebih baru
- ETH di wallet untuk biaya gas

---

## Instalasi

### 1. Update sistem & install Node.js

```bash
sudo apt update && sudo apt upgrade -y
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs git
node --version   # harus v20.x
```

### 2. Upload file ke VPS

Buat folder dan upload semua file:

```bash
mkdir ~/hash256-miner
cd ~/hash256-miner
```

Upload file-file ini ke folder tersebut:
- `miner.js`
- `deps.js`
- `config.js`
- `package.json`

Atau copy-paste manual via nano:

```bash
nano config.js    # paste isi config.js, Ctrl+X lalu Y untuk save
nano miner.js     # paste isi miner.js
nano deps.js      # paste isi deps.js
nano package.json # paste isi package.json
```

### 3. Install dependency

```bash
npm install
```

### 4. Edit konfigurasi

```bash
nano config.js
```

Isi bagian berikut:
```javascript
walletAddress: "0xALAMAT_WALLET_KAMU",
privateKey: "0xPRIVATE_KEY_KAMU",
threads: 4,   // sesuaikan jumlah CPU core
```

> ⚠️ Gunakan wallet **khusus mining**, bukan wallet utama!  
> ⚠️ Pastikan ada sedikit ETH untuk gas (minimal 0.01 ETH)

### 5. Test jalankan

```bash
node miner.js
```

Jika berhasil, kamu akan lihat output seperti:
```
[09:00:00] Terhubung ke Ethereum — block: 21234567
[09:00:00] Wallet: 0x1234...
[09:00:01] miningState OK — era:1 reward:100.0 HASH
[09:00:01] Mining dimulai!
⛏  125.4K H/s │ total: 1.2M │ mints: 0 │ uptime: 0h0m30s
```

---

## Jalankan 24/7 dengan PM2

PM2 akan otomatis restart bot jika crash atau VPS reboot.

### Install PM2

```bash
npm install -g pm2
```

### Jalankan bot via PM2

```bash
cd ~/hash256-miner
pm2 start miner.js --name hash256-miner --restart-delay=5000
```

### Perintah PM2 berguna

```bash
pm2 status                    # lihat status semua proses
pm2 logs hash256-miner        # lihat log real-time
pm2 logs hash256-miner --lines 100  # 100 baris log terakhir
pm2 stop hash256-miner        # stop bot
pm2 restart hash256-miner     # restart bot
pm2 delete hash256-miner      # hapus dari PM2
```

### Auto-start setelah reboot

```bash
pm2 startup                   # ikuti instruksi yang muncul
pm2 save                      # simpan list proses
```

---

## Optimasi Performa

### Sesuaikan jumlah thread

Cek jumlah CPU core VPS:
```bash
nproc
```

Edit `config.js` dan set `threads` = jumlah core × 2:
- 1 core  → threads: 2
- 2 core  → threads: 4
- 4 core  → threads: 8
- 8 core  → threads: 16

### RPC terbaik

Jika hashrate lambat karena RPC lambat, gunakan RPC premium:
- **Infura**: https://infura.io (gratis tier tersedia)
- **Alchemy**: https://alchemy.com (gratis tier tersedia)
- **QuickNode**: https://quicknode.com

---

## Troubleshooting

**Error: "Genesis belum selesai"**  
→ Genesis mint belum mencapai 1,050,000 HASH. Tunggu dulu.

**Error: "ProofAlreadyUsed"**  
→ Nonce sudah dipakai miner lain. Bot otomatis lanjut scan.

**Error: "BlockCapReached"**  
→ Block sudah penuh (max 10 mint/block). Bot tunggu block baru.

**Error: "ETH balance rendah"**  
→ Tambah ETH ke wallet untuk biaya gas.

**Hashrate 0 H/s**  
→ Cek RPC URL, pastikan koneksi internet VPS normal.

**Bot berhenti sendiri**  
→ Gunakan PM2 agar auto-restart.

---

## Keamanan

- **Jangan pernah share private key!**
- Gunakan wallet baru/terpisah khusus untuk mining
- Transfer hasil HASH ke wallet utama secara berkala
- Set firewall VPS: `ufw allow ssh && ufw enable`

---

## Info Contract

| Item | Value |
|------|-------|
| Contract | 0xAC7b5d06fa1e77D08aea40d46cB7C5923A87A0cc |
| Network | Ethereum Mainnet |
| Reward era 1 | 100 HASH/mint |
| Max supply | 21,000,000 HASH |
| Max mint/block | 10 |
| Epoch | setiap 100 block (~20 menit) |
