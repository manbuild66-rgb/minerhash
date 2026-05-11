/**
 * config.js — Konfigurasi Mining Bot HASH256
 * ============================================
 * Edit file ini sebelum menjalankan bot!
 */

module.exports = {
  // ─── WAJIB DIISI ──────────────────────────────────────────────────────────

  // Alamat wallet Ethereum kamu (untuk generate challenge)
  walletAddress: "0xYOUR_WALLET_ADDRESS_HERE",

  // Private key wallet (untuk submit transaksi ke blockchain)
  // ⚠️  JANGAN share private key ke siapapun!
  // ⚠️  Gunakan wallet khusus mining, bukan wallet utama!
  privateKey: "0xYOUR_PRIVATE_KEY_HERE",

  // ─── OPSIONAL ─────────────────────────────────────────────────────────────

  // Jumlah thread mining (sesuaikan dengan jumlah CPU core VPS)
  // Contoh: VPS 2 core → 4, VPS 4 core → 8, VPS 8 core → 16
  threads: 4,

  // RPC Ethereum — pilih salah satu yang tercepat dari lokasimu:
  // Option 1 (default, gratis): https://eth.llamarpc.com
  // Option 2 (gratis):          https://ethereum.publicnode.com
  // Option 3 (gratis):          https://rpc.ankr.com/eth
  // Option 4 (premium, cepat):  https://mainnet.infura.io/v3/YOUR_KEY
  // Option 5 (premium, cepat):  https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY
  rpcUrl: "https://eth.llamarpc.com",

  // Batas gas maksimum per transaksi (dalam gwei)
  // Bot akan otomatis estimasi gas — ini hanya batas atas
  maxGasGwei: 50,

  // Auto-restart jika terjadi error fatal (dalam milidetik)
  restartDelay: 5000,
};
