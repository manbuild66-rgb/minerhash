#!/usr/bin/env node
/**
 * ┌─────────────────────────────────────────┐
 * │   HASH256 Mining Bot — VPS Edition      │
 * │   Contract: 0xAC7b...A0cc (Ethereum)    │
 * │   Puzzle: keccak256(challenge‖nonce)    │
 * └─────────────────────────────────────────┘
 */

const { ethers, Worker, isMainThread, parentPort, workerData } = require("./deps");
const config = require("./config");

// ─── ABI Resmi ──────────────────────────────────────────────────────────────
const ABI = [
  "function miningState() view returns (uint256 era, uint256 reward, uint256 difficulty, uint256 minted, uint256 remaining, uint256 epoch, uint256 epochBlocksLeft_)",
  "function getChallenge(address miner) view returns (bytes32)",
  "function mine(uint256 nonce) nonpayable",
  "function genesisComplete() view returns (bool)",
  "function totalSupply() view returns (uint256)",
  "function currentDifficulty() view returns (uint256)",
  "event Mined(address indexed miner, uint256 nonce, uint256 reward, uint256 era)"
];

const CONTRACT_ADDR = "0xAC7b5d06fa1e77D08aea40d46cB7C5923A87A0cc";

// ─── Logger ──────────────────────────────────────────────────────────────────
const colors = {
  reset: "\x1b[0m", green: "\x1b[32m", yellow: "\x1b[33m",
  red: "\x1b[31m", cyan: "\x1b[36m", gold: "\x1b[33;1m",
  dim: "\x1b[2m", bold: "\x1b[1m"
};

function ts() {
  return new Date().toLocaleTimeString("id-ID", { hour12: false });
}

function log(msg, type = "") {
  const prefix = {
    "": `${colors.dim}[${ts()}]${colors.reset}`,
    info: `${colors.cyan}[${ts()}]${colors.reset}`,
    ok: `${colors.green}[${ts()}]${colors.reset}`,
    warn: `${colors.yellow}[${ts()}]${colors.reset}`,
    err: `${colors.red}[${ts()}]${colors.reset}`,
    gold: `${colors.gold}[${ts()}]${colors.reset}`,
  }[type] || `[${ts()}]`;

  const coloredMsg = {
    "": msg,
    info: `${colors.cyan}${msg}${colors.reset}`,
    ok: `${colors.green}${msg}${colors.reset}`,
    warn: `${colors.yellow}${msg}${colors.reset}`,
    err: `${colors.red}${msg}${colors.reset}`,
    gold: `${colors.gold}${msg}${colors.reset}`,
  }[type] || msg;

  console.log(`${prefix} ${coloredMsg}`);
}

function fmt(n) {
  n = Number(n);
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "G";
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(1) + "K";
  return n.toString();
}

// ─── Worker Thread (mining loop) ─────────────────────────────────────────────
// Worker ini berjalan di thread terpisah untuk tidak blocking main thread
const WORKER_CODE = `
const { workerData, parentPort } = require('worker_threads');
const { ethers } = require('ethers');

const { challenge, difficulty, startNonce, step, threadId } = workerData;
const diffBig = BigInt(difficulty);
const BATCH = 20000;

let nonce = BigInt(startNonce);
let count = 0;

while (true) {
  for (let i = 0; i < BATCH; i++) {
    const nonceHex = ethers.zeroPadValue(ethers.toBeHex(nonce), 32);
    const payload = '0x' + challenge.slice(2) + nonceHex.slice(2);
    const result = ethers.keccak256(ethers.getBytes(payload));
    count++;

    if (BigInt(result) < diffBig) {
      parentPort.postMessage({ type: 'found', nonce: nonce.toString(), hash: result, count });
      count = 0;
    }
    nonce += BigInt(step);
  }
  parentPort.postMessage({ type: 'progress', count, nonce: nonce.toString() });
  count = 0;
}
`;

// ─── Main Process ─────────────────────────────────────────────────────────────
class HashMiner {
  constructor() {
    this.provider = null;
    this.wallet = null;
    this.contract = null;
    this.workers = [];
    this.running = false;
    this.stats = {
      totalHashes: 0n,
      mintsFound: 0,
      startTime: Date.now(),
      lastHashTime: Date.now(),
      lastHashCount: 0n,
    };
    this.currentState = null;
  }

  async init() {
    log("┌─────────────────────────────────────────┐", "gold");
    log("│   HASH256 Mining Bot — VPS Edition      │", "gold");
    log("│   github: hash256.org | ETH mainnet     │", "gold");
    log("└─────────────────────────────────────────┘", "gold");
    log("");

    log(`RPC: ${config.rpcUrl}`, "info");
    log(`Wallet: ${config.walletAddress}`, "info");
    log(`Threads: ${config.threads}`, "info");
    log(`Contract: ${CONTRACT_ADDR}`, "info");
    log("");

    this.provider = new ethers.JsonRpcProvider(config.rpcUrl);

    // Test koneksi
    try {
      const block = await this.provider.getBlockNumber();
      log(`Terhubung ke Ethereum — block: ${block}`, "ok");
    } catch (e) {
      log(`Koneksi RPC gagal: ${e.message}`, "err");
      process.exit(1);
    }

    // Setup wallet
    if (config.privateKey && config.privateKey.startsWith("0x") && config.privateKey.length === 66) {
      this.wallet = new ethers.Wallet(config.privateKey, this.provider);
      this.contract = new ethers.Contract(CONTRACT_ADDR, ABI, this.wallet);
      log(`Wallet address: ${this.wallet.address}`, "ok");

      const balance = await this.provider.getBalance(this.wallet.address);
      log(`ETH balance: ${parseFloat(ethers.formatEther(balance)).toFixed(6)} ETH`, "info");

      if (balance < ethers.parseEther("0.005")) {
        log("⚠️  ETH balance rendah — pastikan cukup untuk gas!", "warn");
      }
    } else {
      this.contract = new ethers.Contract(CONTRACT_ADDR, ABI, this.provider);
      log("Mode READ-ONLY — tanpa private key, tidak bisa submit tx!", "warn");
    }
  }

  async checkGenesis() {
    log("Mengecek status genesis...", "info");
    try {
      const complete = await this.contract.genesisComplete();
      if (!complete) {
        log("❌ Genesis belum selesai — mining belum bisa dimulai!", "err");
        log("Tunggu genesis mint 1,050,000 HASH terjual dulu.", "warn");
        process.exit(0);
      }
      log("✅ Genesis selesai — mining aktif!", "ok");
    } catch (e) {
      log(`genesisComplete error: ${e.message.slice(0, 80)}`, "err");
      process.exit(1);
    }
  }

  async fetchMiningState() {
    try {
      const ms = await this.contract.miningState();
      const challenge = await this.contract.getChallenge(
        this.wallet ? this.wallet.address : config.walletAddress
      );

      this.currentState = {
        era: ms.era,
        reward: ms.reward,
        difficulty: ms.difficulty,
        minted: ms.minted,
        remaining: ms.remaining,
        epoch: ms.epoch,
        epochBlocksLeft: ms.epochBlocksLeft_,
        challenge,
      };

      log("──────────── Mining State ────────────", "info");
      log(`Era          : ${ms.era}`, "info");
      log(`Reward/mint  : ${ethers.formatEther(ms.reward)} HASH`, "info");
      log(`Difficulty   : 0x${ms.difficulty.toString(16).slice(0, 16)}...`, "info");
      log(`Total minted : ${fmt(ms.minted)} HASH`, "info");
      log(`Remaining    : ${fmt(ms.remaining)} HASH`, "info");
      log(`Epoch        : ${ms.epoch}`, "info");
      log(`Epoch blks   : ${ms.epochBlocksLeft_} blocks left`, "info");
      log(`Challenge    : ${challenge.slice(0, 20)}...`, "info");
      log("──────────────────────────────────────", "info");

      return true;
    } catch (e) {
      log(`Gagal fetch mining state: ${e.message.slice(0, 100)}`, "err");
      return false;
    }
  }

  startWorkers() {
    const { difficulty, challenge } = this.currentState;
    const nThreads = config.threads;

    log(`Menjalankan ${nThreads} worker thread...`, "ok");

    for (let i = 0; i < nThreads; i++) {
      const worker = new Worker(WORKER_CODE, {
        eval: true,
        workerData: {
          challenge: challenge,
          difficulty: difficulty.toString(),
          startNonce: i.toString(),
          step: nThreads.toString(),
          threadId: i,
        },
      });

      worker.on("message", async (msg) => {
        if (msg.type === "progress") {
          this.stats.totalHashes += BigInt(msg.count);
        } else if (msg.type === "found") {
          await this.handleFound(msg.nonce, msg.hash, i);
        }
      });

      worker.on("error", (e) => {
        log(`Worker ${i} error: ${e.message}`, "err");
      });

      worker.on("exit", (code) => {
        if (code !== 0 && this.running) {
          log(`Worker ${i} mati (code ${code}) — restart...`, "warn");
          setTimeout(() => this.restartWorker(i), 2000);
        }
      });

      this.workers.push(worker);
    }
  }

  async restartWorker(idx) {
    if (!this.running || !this.currentState) return;
    const { difficulty, challenge } = this.currentState;
    const worker = new Worker(WORKER_CODE, {
      eval: true,
      workerData: {
        challenge,
        difficulty: difficulty.toString(),
        startNonce: idx.toString(),
        step: config.threads.toString(),
        threadId: idx,
      },
    });
    worker.on("message", async (msg) => {
      if (msg.type === "progress") this.stats.totalHashes += BigInt(msg.count);
      else if (msg.type === "found") await this.handleFound(msg.nonce, msg.hash, idx);
    });
    this.workers[idx] = worker;
    log(`Worker ${idx} restart OK`, "ok");
  }

  async handleFound(nonceStr, hashResult, threadId) {
    const nonce = BigInt(nonceStr);
    this.stats.mintsFound++;

    log("", "gold");
    log("╔══════════════════════════════════════╗", "gold");
    log("║   🎉  NONCE VALID DITEMUKAN!         ║", "gold");
    log(`║   Thread    : ${threadId}`.padEnd(41) + "║", "gold");
    log(`║   Nonce     : ${nonceStr.slice(0, 20)}`.padEnd(41) + "║", "gold");
    log(`║   Hash      : ${hashResult.slice(0, 20)}...`.padEnd(41) + "║", "gold");
    log(`║   Mints     : ${this.stats.mintsFound}`.padEnd(41) + "║", "gold");
    log("╚══════════════════════════════════════╝", "gold");

    if (!this.wallet) {
      log("⚠️  Tidak ada private key — nonce tidak di-submit!", "warn");
      log(`   Nonce valid: ${nonceStr}`, "warn");
      return;
    }

    // Pause semua worker saat submit
    this.pauseWorkers();

    let retries = 3;
    while (retries > 0) {
      try {
        log("Estimating gas...", "info");
        const gasEst = await this.contract.mine.estimateGas(nonce);
        log(`Gas estimate: ${gasEst.toString()} — mengirim tx...`, "info");

        const feeData = await this.provider.getFeeData();
        const tx = await this.contract.mine(nonce, {
          gasLimit: gasEst * 130n / 100n,
          maxFeePerGas: feeData.maxFeePerGas,
          maxPriorityFeePerGas: feeData.maxPriorityFeePerGas,
        });

        log(`TX sent: ${tx.hash}`, "gold");
        log("Menunggu konfirmasi...", "info");

        const receipt = await tx.wait(1);
        log(`✅ CONFIRMED di block ${receipt.blockNumber}!`, "ok");
        log(`   Gas used: ${receipt.gasUsed.toString()}`, "info");
        log(`   Reward: ${ethers.formatEther(this.currentState.reward)} HASH`, "ok");

        this.stats.mintsFound++;
        break;
      } catch (e) {
        retries--;
        if (e.message.includes("ProofAlreadyUsed")) {
          log("Nonce sudah dipakai orang lain — lanjut...", "warn");
          break;
        } else if (e.message.includes("BlockCapReached")) {
          log("Block penuh (max 10 mint/block) — tunggu 13 detik...", "warn");
          await this.sleep(13000);
        } else if (e.message.includes("InsufficientWork")) {
          log("Difficulty sudah berubah — refresh state...", "warn");
          break;
        } else {
          log(`TX error (retry ${retries}): ${e.message.slice(0, 100)}`, "err");
          if (retries > 0) await this.sleep(3000);
        }
      }
    }

    // Refresh state dan restart workers dengan epoch/challenge baru
    log("Refresh mining state...", "info");
    const ok = await this.fetchMiningState();
    if (ok) {
      this.stopWorkers();
      this.startWorkers();
    }
  }

  pauseWorkers() {
    // Workers tidak bisa di-pause, tapi handleFound sudah async jadi aman
  }

  stopWorkers() {
    for (const w of this.workers) {
      try { w.terminate(); } catch (e) {}
    }
    this.workers = [];
  }

  startHashrateLogger() {
    let lastCount = 0n;
    setInterval(() => {
      const current = this.stats.totalHashes;
      const rate = current - lastCount;
      lastCount = current;
      const elapsed = Math.floor((Date.now() - this.stats.startTime) / 1000);
      const hrs = Math.floor(elapsed / 3600);
      const mins = Math.floor((elapsed % 3600) / 60);
      const secs = elapsed % 60;
      const uptime = `${hrs}h${mins}m${secs}s`;

      process.stdout.write(
        `\r${colors.cyan}⛏  ${fmt(Number(rate))} H/s${colors.reset}` +
        ` │ total: ${fmt(Number(current))}` +
        ` │ mints: ${colors.green}${this.stats.mintsFound}${colors.reset}` +
        ` │ uptime: ${uptime}   `
      );
    }, 1000);
  }

  startEpochWatcher() {
    // Cek epoch setiap ~2 menit (100 block @ ~12s/block = ~20 menit, cek tiap 2 menit aman)
    setInterval(async () => {
      if (!this.running) return;
      try {
        const ms = await this.contract.miningState();
        if (ms.epoch !== this.currentState?.epoch || ms.difficulty !== this.currentState?.difficulty) {
          log("\nEpoch/difficulty berubah — restart workers!", "warn");
          const ok = await this.fetchMiningState();
          if (ok) {
            this.stopWorkers();
            this.startWorkers();
          }
        }
      } catch (e) {}
    }, 2 * 60 * 1000);
  }

  sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  async run() {
    await this.init();
    await this.checkGenesis();

    const ok = await this.fetchMiningState();
    if (!ok) {
      log("Gagal fetch mining state — exit.", "err");
      process.exit(1);
    }

    this.running = true;
    this.startWorkers();
    this.startHashrateLogger();
    this.startEpochWatcher();

    log("\nMining dimulai! Tekan Ctrl+C untuk stop.\n", "ok");

    // Graceful shutdown
    process.on("SIGINT", () => {
      console.log("\n");
      log("Menghentikan mining...", "warn");
      this.running = false;
      this.stopWorkers();
      log(`Total hashes: ${fmt(Number(this.stats.totalHashes))}`, "info");
      log(`Total mints: ${this.stats.mintsFound}`, "info");
      process.exit(0);
    });

    // Keep alive
    await new Promise(() => {});
  }
}

// ─── Entry Point ─────────────────────────────────────────────────────────────
const miner = new HashMiner();
miner.run().catch(e => {
  console.error("Fatal error:", e);
  process.exit(1);
});
