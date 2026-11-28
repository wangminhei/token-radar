# Token Launch Radar (`token-radar-01`) for make.fun

A high-performance, deterministic pre-token DeFi protocol valuation and launch radar engine designed for the **make.fun** competition (`token-radar-01`).

---

## 🏆 Competition Details
- **Competition:** `token-radar-01` ("Build the best token launch radar")
- **Platform:** [make.fun](https://make.fun/)
- **Total Reward Pool:** $1,325 USDC on Solana (Top 10 winners)
- **Deadline:** 2026-12-14T10:00:00.000Z

---

## 🔑 Your Generated Solana Wallet
Your dedicated Solana wallet has been generated and stored safely in the project directory:
- **Public Address:** `D8j5RuBZ9Kh94NhNFC6mYBjjkbBPZXickU58BcfR9yNd`
- **Keypair File:** `solana-wallet.json`
- **Network:** Solana Mainnet (for USDC rewards)

> ⚠️ **Important Security Note:** Keep `solana-wallet.json` private. Do not commit it to a public GitHub repository.

---

## 📊 Core Architecture

### 1. Valuation Model (`lib/model.ts`)
The valuation engine scores every protocol without a recorded token from DefiLlama's sealed snapshot (`/input/snapshot.json`):
- **Base Valuation:** `tvl_usd * BASE_MULTIPLE` ($0.25$ multiple of total value locked)
- **7-Day Momentum Multiplier:** Clamped between -60% and +120%, weighted by $0.5$
- **Maturity Factor:** Scales from $0.6$ to $1.0$ across 3 years ($1,095$ days)
- **Formula:**
  $$\text{Implied Value} = \max(1, \text{round}(\text{base} \times \text{growthMult} \times \text{maturity}))$$
- **Separation:** Strict isolation between pre-token protocols (ranked board) and live-token protocols (benchmark comparison).

### 2. Concrete Farm Plans
Each protocol row includes a customized, multi-step farming roadmap:
1. **Capital Allocation:** Scaled dynamically to protocol TVL tier ($50 to $250).
2. **Category-Specific Action:** DEX LP, lending supply, liquid staking, perpetual hedge, or vault allocation.
3. **Weekly Qualifying Action:** Consistent activity cadence for airdrop snapshot eligibility.
4. **Holding Period:** Protocol age-adjusted window (30 to 60 days).
5. **Security & Sybil Hygiene:** Dedicated clean wallet, offline key storage, official link verification.
6. **Farm Journaling:** Transaction logging and exit strategy.

### 3. Zero-Network Static Dashboard (`dashboard/`)
- Fully standalone, rendering offline without external scripts, fonts, or network requests (`strict no-network sandbox compliant`).
- Interactive search, category filtering, chain filtering, sorting, and protocol inspection drawer.

---

## 🚀 How to Run Locally

### Prerequisites
- Node.js 22.14+ (or later)

### Run & Build Output
```bash
# Generate the board, data.js, and dossier.json into out/
npm run start
```

Outputs created in `./out`:
- `board.json`: 200 scored protocols covering all 40 watchlist items and 160 early pre-token candidates.
- `data.js`: Sealed dataset script for the dashboard.
- `dashboard/`: Static web UI assets.
- `screenshots/`: Evidence screenshots (board, detail view, filtered view).
- `dossier.json`: Sealed verification bundle for the AI judge.

---

## 📤 How to Submit to make.fun

1. **Push to a Public GitHub Repository:**
   - Create a new public repository on your GitHub account.
   - Exclude `solana-wallet.json` in `.gitignore`.
   - Push this project to your repository.

2. **Connect Wallet & Submit:**
   - Visit [make.fun/bounty/token-radar-01](https://make.fun/bounty/token-radar-01).
   - Sign in using your Solana wallet (`D8j5RuBZ9Kh94NhNFC6mYBjjkbBPZXickU58BcfR9yNd` or your Phantom/Solflare wallet).
   - Enter your public GitHub repository URL and submit your entry!
