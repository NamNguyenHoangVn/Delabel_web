# DeLabel — Web3 Decentralized AI Data Labeling on Solana

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Solana](https://img.shields.io/badge/Solana-Web3.js-9945FF?logo=solana&logoColor=white)](https://solana.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Wallet Mode](https://img.shields.io/badge/Wallet-Virtual%20%2F%20Solana%20Devnet-14F195)](https://explorer.solana.com/?cluster=devnet)

> **Language / Ngôn ngữ:** [English](#-english) | [Tiếng Việt](#-tiếng-việt)

---

## 🌐 English

### Overview

**DeLabel** is a Web3 decentralized AI data labeling and RLHF quality-assurance platform powered by **Solana**. It connects AI labs that need culturally accurate, locally nuanced training data (such as Vietnamese slang, regional dialects, and pragmatic context) with vetted contributors who earn **SOL rewards** and **AI Credits** through an **adaptive consensus and audit-escrow mechanism**.

> **Virtual Wallet Ready:** The live demo runs in **Mock Payout Mode** (`PAYOUT_MODE=mock`) by default—users can click **1-Click Demo Contributor** to auto-generate a virtual Solana wallet and test the full Web3 workflow immediately without installing Phantom or holding real SOL.

---

### ✨ Key Features

- **Dual Web3 Workspaces**
  - **Enterprise Sandbox (`SaigonAI Labs`):** Pre-funded with a **10 SOL escrow pool**, one-click escrow top-ups, preset Vietnamese Slang & Local Culture batches, custom task publishing, task cancellation, and a real-time consensus tracker.
  - **Contributor Workspace:** Instant onboarding via **1-Click Demo Contributor** (generates a fresh Solana `Keypair` address automatically) or sign-in with any valid Solana wallet address.
- **Qualification Gate & Trust Tiers**
  - New contributors take a **20-question English-framed qualification test** evaluating Vietnamese slang, idioms, and regional nuances.
  - Scoring **≥ 18/20** unlocks **Trusted Verified** status; contributors below 18/20 can retake the test or start labeling immediately as a **Newbie**.
- **Adaptive Consensus Engine**
  - **Trusted Contributors:** Instant single-label approval (`single` mode).
  - **Newbie Contributors:** 3 independent labelers with **2/3 majority consensus** (`triple` mode).
- **Anti-Fraud & Audit Escrow Protection**
  - **Honeypot Quality Traps (10%):** Platform-funded trap tasks detect spam or low-effort labeling without draining the enterprise escrow.
  - **Random Audits & Escrow Slashing (15%):** 15% of Trusted approvals are randomly audited. Held rewards (`audit_hold`) automatically unlock after 3 accurate solo tasks, or get **slashed and refunded** to the enterprise escrow if an audit fails or the contributor's score drops below `0.85`.
  - **Rate Limiting:** Guards against automated rapid-fire submissions.
- **Reputation Leaderboard & 1.5× Multiplier**
  - Contributors are ranked using:
    $$\text{Rank Score} = \text{score}^3 \times \ln(1 + \text{answered\_count})$$
  - **Top 3 Trusted** contributors earn **1.5×** the base reward (`0.0015 SOL` vs `0.001 SOL` per task).
- **Wallet & AI Credits Voucher Redemption**
  - View unlocked SOL balance, audit-held escrow balance, and payout transaction signatures (mock signatures in demo mode, or real Solana Devnet Explorer links when `PAYOUT_MODE=devnet`).
  - Redeem earned SOL into `DELABEL-XXXX-XXXX` AI Credits vouchers.

---

### 📊 Economic Model

| Mechanism | Design | Impact |
| :--- | :--- | :--- |
| **Adaptive Consensus** | Trusted: 1× label · Newbie: 3× label (2/3 majority) | Reduces redundant labeling |
| **Honeypot Checks** | 10% platform-funded quality traps | Filters low-effort labelers at zero cost to enterprises |
| **Random Audits** | 15% of Trusted approvals audited with escrow slashing | Maintains high dataset accuracy |
| **Estimated Cost** | **~1.15 rewarded assignments / sample** (vs. 3 in fixed consensus) | **~61.7% lower labeling cost** |

---

### 🚀 3-Minute Demo Walkthrough

1. **Enterprise Sandbox:** Click **Enter Enterprise Sandbox** (`SaigonAI Labs`, 10 SOL escrow) and publish the *Vietnamese Slang* or *Local Culture & Context* preset batch.
2. **Contributor Onboarding:** Switch to Contributor and click **1-Click Demo Contributor** to generate a virtual Solana wallet instantly.
3. **Qualify & Label:** Complete the 20-question qualification test (≥ 18/20 for Trusted Verified) or label tasks directly to see adaptive consensus and SOL rewards update in real time.
4. **Leaderboard & AI Credits:** Check the reputation leaderboard (`score³ × ln(1 + answered_count)`) and open **Wallet** to redeem earned SOL for an AI Credits voucher.

---

### 🛠 Tech Stack & Project Structure

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Web3:** `@solana/web3.js` (Keypair generation, Devnet SOL transfers, Mock mode)
- **Styling:** Tailwind CSS 4
- **Database:** SQLite (`better-sqlite3`) with automatic demo seeding

```text
├── app/
│   ├── page.tsx                 # Landing & dual-role sign-in (Contributor / Enterprise)
│   ├── company/                 # Enterprise Sandbox, escrow top-up, batch publisher & tracker
│   ├── work/                    # Qualification test & adaptive labeling workspace
│   ├── leaderboard/             # Reputation ranking & Top 3 1.5x multiplier
│   ├── wallet/                  # Unlocked/held SOL balances, tx history & AI Credits redemption
│   └── api/                     # Next.js Route Handlers (login, task, answer, company, leaderboard, redeem)
├── lib/
│   ├── db.ts                    # SQLite schema, migrations & auto-seed
│   ├── seed-data.ts             # 20 Vietnamese cultural/slang qualification questions
│   ├── solana.ts                # Mock & Solana Devnet payout + audit escrow unlock/slash
│   └── leaderboard.ts           # Reputation ranking formula
└── scripts/
    ├── seed.ts                  # Manual database reset & seed script
    └── airdrop.ts               # Solana Devnet treasury airdrop helper
```

---

### 💻 Local Development

```bash
# 1. Clone the repository
git clone https://github.com/NamNguyenHoangVn/Delabel_web.git
cd Delabel_web

# 2. Install dependencies
npm install

# 3. Start the development server (auto-seeds SaigonAI Labs & 20 test questions)
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

#### Environment Variables (Optional)

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PAYOUT_MODE` | `mock` | `mock` for instant virtual wallet payouts, or `devnet` for real Solana Devnet transactions |
| `TREASURY_SECRET` | — | JSON byte array of the Solana Devnet treasury keypair (required only when `PAYOUT_MODE=devnet`) |
| `SQLITE_DB_PATH` | `./data.db` | Custom SQLite database path (automatically uses `/tmp/delabel.db` on Vercel) |

---

## 🇻🇳 Tiếng Việt

### Giới thiệu

**DeLabel** là nền tảng Web3 gán nhãn dữ liệu AI phi tập trung (Decentralized AI Data Labeling & RLHF) xây dựng trên **Solana**. Dự án kết nối các phòng lab AI cần dữ liệu huấn luyện chuẩn ngữ cảnh bản địa (như tiếng lóng Gen Z, phương ngữ vùng miền, văn hóa Việt Nam) với cộng đồng người gán nhãn (Contributors) — trả thưởng bằng **SOL** và **AI Credits** thông qua cơ chế **đồng thuận thích ứng (Adaptive Consensus)** và **ký quỹ kiểm toán (Audit Escrow)**.

> **Hỗ trợ Ví ảo (Virtual Wallet):** Bản demo hoạt động mặc định ở chế độ **Mock Payout** (`PAYOUT_MODE=mock`). Người dùng chỉ cần nhấn **1-Click Demo Contributor** để hệ thống tự tạo một địa chỉ ví Solana ảo và trải nghiệm toàn bộ luồng Web3 mà không cần cài Phantom hay dùng tiền thật.

---

### ✨ Tính năng nổi bật

- **2 cổng trải nghiệm tách biệt (Enterprise & Contributor)**
  - **Enterprise Sandbox (`SaigonAI Labs`):** Có sẵn **10 SOL** trong quỹ ký quỹ (escrow), nạp thêm SOL chỉ với 1 click, tạo nhanh bộ dữ liệu mẫu (*Vietnamese Slang* / *Local Culture & Context*), hủy tác vụ chưa làm và theo dõi tiến độ đồng thuận theo thời gian thực.
  - **Contributor Workspace:** Đăng nhập 1 chạm bằng **1-Click Demo Contributor** (tự sinh ví Solana ảo bằng `@solana/web3.js`) hoặc nhập địa chỉ ví Solana bất kỳ.
- **Bài kiểm tra năng lực & Phân hạng uy tín**
  - Người mới làm bài kiểm tra **20 câu hỏi** về tiếng lóng, thành ngữ và sắc thái văn hóa Việt Nam.
  - Đạt **≥ 18/20** sẽ lên hạng **Trusted Verified**; dưới 18/20 có thể thi lại hoặc bắt đầu làm nhiệm vụ ngay ở hạng **Newbie**.
- **Cơ chế đồng thuận thích ứng (Adaptive Consensus)**
  - **Trusted:** Chỉ cần 1 người gán nhãn để duyệt tức thì (`single` mode).
  - **Newbie:** 3 người gán nhãn độc lập, chốt kết quả theo đa số **2/3** (`triple` mode).
- **Chống gian lận & Ký quỹ kiểm toán (Audit Escrow & Slashing)**
  - **Bẫy chất lượng Honeypot (10%):** Nền tảng tự tài trợ 10% câu hỏi bẫy để phát hiện spam mà không trừ tiền doanh nghiệp.
  - **Kiểm toán ngẫu nhiên (15%):** 15% bài duyệt của Trusted sẽ được kiểm tra chéo. Tiền thưởng tạm giữ (`audit_hold`) sẽ tự động mở khóa sau 3 bài chuẩn liên tiếp, hoặc bị **tịch thu (slash) và hoàn về quỹ doanh nghiệp** nếu sai kiểm toán / điểm uy tín tụt dưới `0.85`.
  - **Tối ưu chi phí:** Trung bình chỉ tốn **~1.15 lượt trả thưởng / mẫu dữ liệu** (so với 3 lượt ở mô hình cố định) — **tiết kiệm ~61.7% chi phí**.
- **Bảng xếp hạng & Hệ số thưởng 1.5×**
  - Xếp hạng theo công thức: `score³ × ln(1 + answered_count)`.
  - **Top 3 Trusted** nhận thưởng **1.5×** (`0.0015 SOL` thay vì `0.001 SOL` mỗi mẫu).
- **Ví thưởng & Quy đổi AI Credits**
  - Theo dõi số dư SOL khả dụng, số dư đang tạm giữ kiểm toán, lịch sử mã giao dịch (mã mô phỏng hoặc link Solana Devnet Explorer) và quy đổi SOL sang mã voucher **AI Credits** (`DELABEL-XXXX-XXXX`).

---

### 🚀 Hướng dẫn trải nghiệm nhanh (3 phút)

1. **Vào vai Doanh nghiệp:** Nhấn **Enter Enterprise Sandbox** (`SaigonAI Labs` với quỹ 10 SOL) → phát hành bộ dữ liệu mẫu (*Vietnamese Slang* hoặc *Local Culture*).
2. **Vào vai Contributor (Ví ảo):** Chuyển sang mục Contributor → nhấn **1-Click Demo Contributor** để tự tạo tài khoản + ví Solana ảo.
3. **Thi nâng hạng & Gán nhãn:** Hoàn thành bài test 20 câu (≥ 18/20 lên Trusted) hoặc bắt đầu gán nhãn để xem cơ chế đồng thuận và cộng thưởng SOL ngay lập tức.
4. **Xem Bảng xếp hạng & Đổi Voucher:** Kiểm tra thứ hạng trên **Leaderboard** và vào mục **Wallet** để đổi SOL đã kiếm được thành voucher **AI Credits**.

---

### 💻 Chạy dự án ở máy cá nhân

```bash
git clone https://github.com/NamNguyenHoangVn/Delabel_web.git
cd Delabel_web
npm install
npm run dev
```

Truy cập [http://localhost:3000](http://localhost:3000). Dữ liệu demo (`SaigonAI Labs` + 20 câu hỏi test) sẽ tự động được khởi tạo khi chạy lần đầu.
