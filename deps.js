/**
 * deps.js — re-export semua dependency dalam satu file
 * agar miner.js bisa require semuanya dengan mudah
 */

const { ethers } = require("ethers");
const { Worker, isMainThread, parentPort, workerData } = require("worker_threads");

module.exports = { ethers, Worker, isMainThread, parentPort, workerData };
