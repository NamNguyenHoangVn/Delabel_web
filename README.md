<div align="center">

# ⚡ DeLabel — Web3 Decentralized AI Data Labeling on Solana

**Adaptive Consensus · 3-in-a-Row Audit Escrow & Slashing · Solana Devnet & Virtual Wallet Settlement**

[![Live Demo](https://img.shields.io/badge/🚀_Live_Demo-delabel--web.vercel.app-14F195?style=for-the-badge)](https://delabel-web.vercel.app)
[![Solana](https://img.shields.io/badge/Solana-Web3.js-9945FF?style=for-the-badge&logo=solana&logoColor=white)](https://solana.com/)
[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)

### 🌐 [Try Live Demo (Virtual Wallet Ready — No Phantom Required)](https://delabel-web.vercel.app)

**Language / Ngôn ngữ:** [English](#-english-documentation) · [Tiếng Việt](#-tài-liệu-tiếng-việt)

</div>

---

## 🌐 English Documentation

### 1. Project Overview

**DeLabel** is a Web3 decentralized AI data labeling and RLHF quality-assurance protocol powered by **Solana**. Modern LLMs struggle with culturally nuanced, locally grounded data (such as Vietnamese Gen Z slang, regional dialects, sarcasm, and pragmatic intent), while traditional centralized labeling pipelines suffer from opaque payouts, click-farming spam, and expensive fixed 3× redundancy.

DeLabel solves this with a **trust-weighted Web3 incentive architecture**:
- **Qualification Gate (20-Question Mock Test)** verifies contributor linguistic competence before granting high-trust privileges.
- **Adaptive Consensus** cuts enterprise labeling costs by **~61.7%** (~1.15 rewarded assignments per sample vs. 3 in fixed consensus).
- **3-in-a-Row Audit Escrow & Slashing** protects enterprises against high-tier contributors who try to spam or randomly click ("farm") solo tasks.
- **Solana-Native Settlement** supports both **zero-friction Virtual Wallets** (for instant demo onboarding) and **real on-chain Solana Devnet SOL transfers** with verifiable Explorer transaction signatures.

---

### 2. Solana Architecture & Multi-Layer Security

DeLabel combines Solana's cryptographic primitives with strict backend anti-abuse controls to ensure transparent, tamper-resistant reward distribution:

| Security Layer | Implementation in DeLabel | Threat Prevented |
| :--- | :--- | :--- |
| **Cryptographic Wallet Identity** | Uses `@solana/web3.js` `Keypair.generate()` to mint real Ed25519 Base58 Solana addresses in 1-Click Demo mode, or validates external Solana public keys (32–44 chars). | Fake/malformed payout destinations |
| **Dual-Mode Solana Settlement** | `PAYOUT_MODE=devnet` constructs & signs real `SystemProgram.transfer` transactions via `sendAndConfirmTransaction` on `https://api.devnet.solana.com` (`confirmed` commitment) with Solana Explorer links. `PAYOUT_MODE=mock` (live demo default) simulates instant settlement with traceable `mock_<ts>_<hash>` receipts over the exact same ledger. | Opaque off-chain accounting & onboarding friction |
| **Atomic Escrow Transactions** | Every escrow deduction (`companies.escrow_balance`), `audit_hold` release, slashing refund, and voucher redemption runs inside atomic SQLite transactions (`db.transaction`). | Race conditions & double-spend payouts |
| **Anti-Bot Rate Limiter** | Enforces a minimum `400ms` interval between submissions and caps velocity at `25` submissions per `30s` rolling window (`HTTP 429`). | Automated click-bots & rapid script farming |
| **10% Platform-Funded Honeypots** | Injects hidden ground-truth quality traps into 10% of work assignments, funded by the platform rather than the enterprise pool. | Low-effort labelers draining enterprise escrow |

---

### 3. Level-Defining Qualification Mock Test (20 Questions)

Every new contributor enters DeLabel through an automated **20-question Entry Qualification Test** (`in_test_pool = 1`) before touching live enterprise datasets. Questions are randomized and test real Vietnamese cultural fluency, Gen Z slang (*"keo lỳ tái châu"*, *"over hợp"*, *"đỉnh nóc kịch trần"*), Southern/Central dialects (*"hổng"*, *"chi rứa"*), workplace pragmatics, and e-commerce sentiment.

| Result | Assigned Tier | Initial Reputation Score | Task Routing & Privileges |
| :--- | :--- | :--- | :--- |
| **≥ 18 / 20 correct** (`≥ 90%`) | 🟢 **Trusted Verified** (`trusted`) | `correct / 20` (0.90–1.00) | Instant **Solo Labeling** (`single` mode), **Peer Audit & Arbitration** queue, eligible for **Top 3 1.5× SOL Multiplier** |
| **< 18 / 20 correct** (`< 90%`) | 🟡 **Newbie** (`newbie`) | `correct / 20` (< 0.90) | Routed to **3-Person Consensus** (`triple` mode, 2/3 majority required to earn SOL). Can reset & retake the 20-question test anytime (`/api/test/reset`) |

#### Continuous Reputation Score (EMA)
After qualification, every verified outcome (honeypot, audit, or arbitration) updates the contributor's rolling Exponential Moving Average (EMA) score:
$$\text{score}_{\text{new}} = 0.9 \times \text{score}_{\text{old}} + 0.1 \times \mathbb{I}(\text{correct})$$
If a **Trusted** contributor's score drops **below `0.85`**, the protocol automatically triggers **escrow slashing and demotion to Newbie**.

---

### 4. "3-in-a-Row" Audit Escrow & Slashing (Anti-Spam for Trusted Tier)

Giving **Trusted** contributors single-label approval makes labeling 3× faster—but introduces a classic Web3 attack vector: *passing the test honestly, then randomly clicking solo tasks to farm SOL*.

DeLabel eliminates this risk with the **3-in-a-Row Audit Escrow** state machine:

```mermaid
flowchart TD
    A["Trusted Contributor Submits Solo Label"] --> B["Label Approved Immediately (mode = single)"]
    B --> C["SOL Reward Locked in audit_hold Escrow"]
    C --> D{"15% Random Peer Audit?"}
    D -- "No (85%)" --> E["Increment solo_streak (+1)"]
    E --> F{"solo_streak % 3 == 0? (3 in a row!)"}
    F -- "Yes" --> G["Unlock ALL audit_hold Escrow -> Pay SOL & Reset solo_streak"]
    F -- "No (1 or 2)" --> H["Keep SOL Held in audit_hold Until Streak Hits 3"]
    D -- "Yes (15%)" --> I["2nd Trusted Contributor Audits (confidence = 0.85)"]
    I -- "Agrees" --> G
    I -- "Disagrees" --> J["Flagged -> 3rd Trusted Arbitrator (2/3 Majority)"]
    J -- "Original Wins" --> G
    J -- "Original Loses / Fails Honeypot / Score < 0.85" --> K["SLASH audit_hold -> Refund 100% SOL to Enterprise & Demote to Newbie"]
```

#### How the Protection Works Step-by-Step
1. **Rewards Stay Locked (`audit_hold`):** Whenever a Trusted contributor completes a solo task, the SOL is deducted from the enterprise pool into `payouts` with `status = 'audit_hold'`. Held balances **cannot** be redeemed or withdrawn yet.
2. **3-in-a-Row Unlock Rule (`solo_streak % 3 === 0`):** Every clean, accurate solo task increments `solo_streak`. Once the contributor achieves **3 accurate solo tasks in a row**, `unlockAuditHolds()` automatically transitions all held payouts to `'unlocked'`, dispatches the Solana transfer (or mock receipt), and resets `solo_streak = 0`.
3. **15% Random Peer Audits & 3rd-Party Arbitration:** 15% of solo approvals (`DEMO_AUDIT_PROB = 0.15`) are randomly routed to a second Trusted contributor. Agreement sets `confidence = 1.0` and unlocks escrow immediately; disagreement triggers a 3rd Trusted arbitrator (`2/3` majority).
4. **Instant Slashing & Enterprise Refund (`slashAuditHolds`):** If a Trusted contributor fails a **10% Honeypot trap**, loses an **Audit/Arbitration**, or falls below `score < 0.85`:
   - Every pending `audit_hold` payout is marked **`slashed`** and subtracted from `total_earned`.
   - **100% of the slashed SOL is refunded back** to the Enterprise's `balance` and `escrow_balance`.
   - The contributor is immediately **demoted to `Newbie`**, their streaks are zeroed, and their qualification test records are wiped—requiring them to **re-pass the 20-question test** to regain Trusted access.

---

### 5. Economic Model & Reputation Leaderboard

| Parameter | Value / Formula | Purpose |
| :--- | :--- | :--- |
| **Base Task Reward** | `0.001 SOL` per approved task | Baseline contributor incentive |
| **Top 3 Trusted Multiplier** | **1.5×** (`0.0015 SOL` per task) | Rewards high-accuracy power contributors |
| **Leaderboard Ranking** | $\text{Rank Score} = \text{score}^3 \times \ln(1 + \text{answered\_count})$ | Heavily prioritizes accuracy (`score³`) over raw spam volume |
| **Cost Efficiency** | **~1.15 rewarded assignments / sample** (vs. 3 in fixed consensus) | **~61.7% cost reduction** for AI enterprises |

---

### 6. Step-by-Step User Guide

#### Try Online Now: [https://delabel-web.vercel.app](https://delabel-web.vercel.app)
*(No wallet extension or real SOL needed — auto-seeded with `SaigonAI Labs` 10 SOL escrow and 20 qualification questions.)*

#### A. Enterprise Flow (AI Labs / Dataset Owners)
1. Open [delabel-web.vercel.app](https://delabel-web.vercel.app) and click **Enter Enterprise Sandbox** (or sign in with the demo API key `dl_live_saigonai_demo`).
2. Inspect the pre-funded **`SaigonAI Labs` 10.0 SOL Escrow Pool**; click one-click top-up buttons anytime to simulate funding more SOL.
3. Click **Publish Preset Batch** (*Vietnamese Slang* or *Local Culture & Context*) or upload custom A/B labeling prompts.
4. Watch the **Live Consensus Tracker** update tasks from `Open` → `Approved` (with confidence scores `1.0`, `0.85`, or `0.67`), or cancel unworked open tasks.

#### B. Contributor Flow (Web3 Data Labelers)
1. On the home page, click **1-Click Demo Contributor** to auto-generate a virtual Solana keypair & demo identity (e.g., `Alex_922`), or enter your own Display Name + Solana wallet address.
2. **Pass the 20-Question Mock Test** on `/work`:
   - Aim for **≥ 18/20** to unlock **Trusted Verified** status.
   - If you score below 18/20, you can immediately label as a **Newbie** (3-person consensus) or click **Retake Test** to try again.
3. **Label Tasks & Unlock 3-in-a-Row Escrow:**
   - Complete enterprise tasks (and watch out for 10% honeypot traps!).
   - As a Trusted contributor, watch your rewards accumulate in **Held Escrow (`audit_hold`)** and automatically unlock into **Available SOL** every **3 accurate solo tasks in a row**.
4. **Leaderboard & Redeem AI Credits:**
   - Visit `/leaderboard` to track your rank (`score³ × ln(1 + answered_count)`) and Top 3 **1.5× multiplier** eligibility.
   - Visit `/wallet` to inspect Unlocked vs. Held balances, view transaction receipts (Mock / Solana Devnet Explorer), and redeem earned SOL into **`DELABEL-XXXX-XXXX` AI Credits vouchers**.

---

### 7. Local Development & Optional Solana Devnet Mode

```bash
# 1. Clone the repository
git clone https://github.com/NamNguyenHoangVn/Delabel_web.git
cd Delabel_web

# 2. Install dependencies
npm install

# 3. Start the dev server (auto-seeds SaigonAI Labs & 20 qualification questions)
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000). To reset the local SQLite database manually at any time:
```bash
npx tsx scripts/seed.ts
```

#### Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `PAYOUT_MODE` | `mock` | `mock` for instant virtual wallet payouts, or `devnet` for real on-chain Solana Devnet SOL transfers |
| `TREASURY_SECRET` | — | JSON 64-byte array of the Solana Devnet treasury keypair (required only when `PAYOUT_MODE=devnet`) |
| `DEMO_AUDIT_PROB` | `0.15` | Probability (`0.0–1.0`) that a Trusted solo submission triggers a Peer Audit |
| `SQLITE_DB_PATH` | `./data.db` | Custom SQLite path (automatically defaults to `/tmp/delabel.db` on Vercel serverless) |

---

### 8. Project Structure

```text
├── app/
│   ├── page.tsx                  # Dual-role Web3 landing (1-Click Demo Contributor & Enterprise Sandbox)
│   ├── company/                  # Enterprise portal: 10 SOL escrow, batch publishing, live tracker
│   ├── work/                     # 20-question qualification test & adaptive labeling workspace
│   ├── leaderboard/              # Reputation ranking (score³ × ln(1 + n)) & Top 3 1.5x multiplier
│   ├── wallet/                   # Available vs. Held Escrow SOL, tx history & AI Credits redemption
│   └── api/                      # Next.js API routes (login, task, answer, company, leaderboard, redeem, test/reset)
├── lib/
│   ├── db.ts                     # SQLite schema, migrations, WAL/busy_timeout & automatic demo seeding
│   ├── seed-data.ts              # 20 Vietnamese cultural/slang/dialect qualification questions
│   ├── solana.ts                 # Solana Devnet & Mock payouts, audit_hold unlock & slashing refunds
│   └── leaderboard.ts            # Reputation rank formula
└── scripts/
    ├── seed.ts                   # Manual database reset & seed CLI
    └── airdrop.ts                # Solana Devnet treasury airdrop script
```

---
---

## 🇻🇳 Tài Liệu Tiếng Việt

### 1. Tổng quan dự án

**DeLabel** là nền tảng Web3 gán nhãn dữ liệu AI phi tập trung (Decentralized AI Data Labeling & RLHF) xây dựng trên hệ sinh thái **Solana**. Các mô hình LLM hiện nay thường yếu ở dữ liệu giàu sắc thái bản địa (như tiếng lóng Gen Z, phương ngữ Bắc–Trung–Nam, câu nói mỉa mai hay văn hóa giao tiếp Việt Nam), trong khi mô hình gán nhãn tập trung truyền thống lại tốn kém (phải thuê 3 người cho mọi mẫu), thiếu minh bạch trả thưởng và dễ bị spam click bừa.

DeLabel giải quyết triệt để bài toán này bằng **kiến trúc khuyến khích Web3 theo mức độ uy tín**:
- **Bài Mock Test 20 câu** để định danh năng lực và phân hạng người dùng (**Trusted** vs **Newbie**).
- **Đồng thuận thích ứng (Adaptive Consensus)** giúp doanh nghiệp AI **tiết kiệm ~61.7% chi phí** (~1.15 lượt trả thưởng/mẫu thay vì 3 lượt cố định).
- **Cơ chế Audit Escrow "3-in-a-row" & Slashing** cho cấp độ cao (**Trusted**) nhằm chống tình trạng qua test rồi bấm lụi ăn tiền.
- **Thanh toán chuẩn Solana (`@solana/web3.js`)** hỗ trợ cả **Ví ảo (Virtual Wallet)** cho người dùng thử trải nghiệm ngay lập tức lẫn **Solana Devnet thật** có mã giao dịch tra cứu trên Solana Explorer.

---

### 2. Kiến trúc ứng dụng Solana & Bảo mật đa lớp

DeLabel kết hợp định danh mật mã của Solana với hệ thống phòng thủ chống gian lận nhiều tầng:

| Lớp bảo mật | Cơ chế thực thi trong DeLabel | Mục tiêu bảo vệ |
| :--- | :--- | :--- |
| **Định danh Ví Solana chuẩn Ed25519** | Dùng `Keypair.generate()` của `@solana/web3.js` để sinh địa chỉ ví Solana Base58 hợp lệ khi bấm **1-Click Demo**, hoặc xác thực địa chỉ ví Solana (32–44 ký tự) do người dùng tự nhập. | Đảm bảo danh tính Web3 & địa chỉ nhận thưởng hợp lệ |
| **Thanh toán 2 chế độ (Mock / Devnet)** | Ở chế độ `PAYOUT_MODE=devnet`, hệ thống ký giao dịch `SystemProgram.transfer` thật từ ví quỹ (`TREASURY_SECRET`) lên mạng `api.devnet.solana.com` (`confirmed`) và lưu link **Solana Explorer**. Ở bản live demo (`PAYOUT_MODE=mock`), hệ thống chạy ví ảo tức thì với mã biên nhận `mock_<ts>_<hash>` trên cùng một sổ cái escrow. | Minh bạch dòng tiền on-chain nhưng vẫn trải nghiệm 0 rào cản khi demo |
| **Giao dịch Escrow nguyên tử (Atomic)** | Toàn bộ thao tác trừ quỹ doanh nghiệp (`escrow_balance`), mở khóa `audit_hold`, tịch thu hoàn tiền (slash) và đổi voucher đều nằm trong `db.transaction`. | Chống lỗi tranh chấp (race condition) & rút trùng tiền thưởng |
| **Giới hạn tốc độ chống Bot (Rate Limit)** | Chặn các lượt gửi cách nhau dưới `400ms` và tối đa `25` lượt trong mỗi `30 giây` (`HTTP 429`). | Ngăn chặn auto-clicker & bot farm thưởng |
| **Bẫy chất lượng Honeypot (10%)** | Cài ngẫu nhiên 10% câu hỏi đã biết đáp án chuẩn vào luồng làm việc (do nền tảng tự tài trợ, không trừ tiền doanh nghiệp). | Phát hiện người làm ẩu mà không gây thiệt hại cho doanh nghiệp |

---

### 3. Cơ chế Mock Test 20 câu để phân hạng Level (Qualification Gate)

Mọi Contributor mới tham gia đều phải đi qua **Bài kiểm tra năng lực đầu vào gồm 20 câu hỏi** (`in_test_pool = 1`) được xáo trộn ngẫu nhiên. Nội dung kiểm tra độ am hiểu tiếng lóng Gen Z (*"keo lỳ tái châu"*, *"over hợp"*, *"chữa lành"*, *"đỉnh nóc kịch trần"*), phương ngữ vùng miền (*"hổng"*, *"chi rứa"*), ẩn ý công sở và sắc thái đánh giá thương mại điện tử.

| Kết quả Mock Test | Hạng được cấp (Level) | Điểm khởi đầu | Quyền lợi & Luồng xử lý tác vụ |
| :--- | :--- | :--- | :--- |
| **Đúng ≥ 18 / 20 câu** (`≥ 90%`) | 🟢 **Trusted Verified** (`trusted`) | `số câu đúng / 20` | Mở khóa **Solo Mode** (gán nhãn 1 mình duyệt ngay), quyền **Kiểm toán & Trọng tài (Audit/Arbitration)**, và cơ hội nhận thưởng **×1.5** khi vào Top 3 |
| **Đúng < 18 / 20 câu** (`< 90%`) | 🟡 **Newbie** (`newbie`) | `số câu đúng / 20` | Xếp vào **Đồng thuận 3 người** (`triple` mode — phải trùng đa số 2/3 mới được cộng SOL). Có thể bấm **Retake Test** để thi lại bất kỳ lúc nào |

#### Cập nhật điểm uy tín liên tục (EMA Score)
Sau khi vào làm việc thật, mỗi lần trả lời câu bẫy (honeypot), kiểm toán (audit) hoặc trọng tài sẽ cập nhật điểm uy tín theo công thức Trung bình trượt hàm mũ:
$$\text{score}_{\text{mới}} = 0.9 \times \text{score}_{\text{cũ}} + 0.1 \times \text{kết\_quả (1 hoặc 0)}$$
Nếu điểm uy tín của tài khoản **Trusted** tụt xuống **dưới `0.85`**, hệ thống lập tức kích hoạt **tịch thu tiền ký quỹ (slash) và giáng cấp về Newbie**.

---

### 4. Cơ chế Escrow "3-in-a-Row" & Slashing cho Level cao (Chống làm lụi)

Ở hạng **Trusted**, người dùng được đặc quyền duyệt nhãn tức thì chỉ với 1 lượt gán nhãn (`single` mode). Để ngăn kẻ xấu cố thi đậu bài test rồi sau đó **bấm lụi hàng loạt** để bào tiền thưởng, DeLabel áp dụng cơ chế **Ký quỹ Kiểm toán theo chuỗi 3 bài liên tiếp (3-in-a-Row Audit Escrow)**:

1. **Tạm giữ tiền thưởng trong Escrow (`audit_hold`):** Mỗi khi **Trusted** hoàn thành 1 tác vụ solo, hệ thống trích SOL từ quỹ doanh nghiệp nhưng **chưa trả thẳng vào số dư khả dụng**, mà khóa lại ở trạng thái **`audit_hold`** (không thể rút hay đổi voucher).
2. **Quy tắc mở khóa "3-in-a-Row" (`solo_streak % 3 === 0`):** Mỗi tác vụ solo chính xác sẽ cộng `+1` vào chuỗi `solo_streak`. Khi đạt đủ **chuỗi 3 bài solo chuẩn liên tiếp**, hàm `unlockAuditHolds()` tự động **mở khóa toàn bộ SOL đang tạm giữ** sang trạng thái `unlocked`, phát hành giao dịch trả thưởng Solana và reset `solo_streak = 0`.
3. **Kiểm toán chéo ngẫu nhiên (15%) & Trọng tài 3 bên:** 15% tác vụ solo của Trusted sẽ được chọn ngẫu nhiên để **Trusted thứ 2** chấm chéo (`confidence = 0.85`).
   - Nếu trùng khớp → mở khóa toàn bộ `audit_hold` ngay lập tức (`confidence = 1.0`).
   - Nếu bất đồng → chuyển cho **Trusted thứ 3 (Trọng tài)** phân xử theo đa số 2/3 (`confidence = 0.67`).
4. **Trừng phạt tức thì — Slashing, Hoàn tiền & Giáng cấp (`slashAuditHolds` & `demoteTrustedUser`):** Nếu Trusted **dính bẫy Honeypot (10%)**, **thua Kiểm toán / Trọng tài**, hoặc **điểm EMA < 0.85**:
   - **Tịch thu (Slash) toàn bộ số dư đang giữ trong `audit_hold`** và trừ khỏi `total_earned`.
   - **Hoàn trả 100% số SOL bị tịch thu về lại quỹ `escrow_balance` của Doanh nghiệp**.
   - **Giáng cấp ngay lập tức về `Newbie`**, xóa chuỗi streak và xóa lịch sử đậu test — buộc người đó phải **thi lại từ đầu bài Mock Test 20 câu** nếu muốn lấy lại hạng Trusted.

---

### 5. Hướng dẫn sử dụng chi tiết (Từng bước)

#### 👉 Trải nghiệm trực tiếp tại: [https://delabel-web.vercel.app](https://delabel-web.vercel.app)
*(Chạy sẵn chế độ **Ví ảo** — không cần cài ví Phantom hay nạp SOL thật, dữ liệu mẫu `SaigonAI Labs` 10 SOL + 20 câu hỏi test đã tự động khởi tạo.)*

#### A. Luồng Doanh nghiệp (Enterprise Sandbox)
1. Truy cập [delabel-web.vercel.app](https://delabel-web.vercel.app) và nhấn **Enter Enterprise Sandbox** (hoặc đăng nhập bằng Enterprise API Key mẫu: `dl_live_saigonai_demo`).
2. Xem số dư quỹ ký quỹ **10.0 SOL** của `SaigonAI Labs` và thử nạp thêm SOL chỉ với 1 click.
3. Chọn phát hành nhanh bộ dữ liệu mẫu (**Vietnamese Slang** hoặc **Local Culture & Context**) hoặc tự tạo bộ câu hỏi gán nhãn A/B mới.
4. Theo dõi bảng **Live Tracker** cập nhật trạng thái từng mẫu (`Open` → `Approved` kèm độ tin cậy `1.0 / 0.85 / 0.67`) hoặc hủy các tác vụ chưa có người làm.

#### B. Luồng Người gán nhãn (Contributor — Dùng Ví ảo)
1. Tại trang chủ, nhấn **1-Click Demo Contributor** — hệ thống tự tạo tài khoản (VD: `Alex_922`) kèm **địa chỉ ví Solana ảo** và chuyển thẳng vào trang `/work`. *(Hoặc bạn có thể tự nhập tên + địa chỉ ví Solana của mình).*
2. **Làm bài Mock Test 20 câu phân hạng:**
   - Đạt **≥ 18/20** → lên ngay hạng **Trusted Verified**.
   - Dưới 18/20 → làm việc ở hạng **Newbie** (đồng thuận 3 người) hoặc nhấn **Retake Test** để thi lại.
3. **Gán nhãn & Mở khóa Escrow 3-in-a-row:**
   - Trả lời các tác vụ từ doanh nghiệp (cẩn thận bẫy Honeypot 10%!).
   - Ở hạng Trusted, quan sát tiền thưởng vào mục **Held Escrow** và tự động **Unlock sang Available SOL** sau mỗi **3 bài solo chuẩn liên tiếp**.
4. **Bảng xếp hạng & Đổi Voucher AI Credits:**
   - Vào `/leaderboard` để xem điểm xếp hạng (`score³ × ln(1 + answered_count)`) và săn suất **Top 3 Trusted (thưởng ×1.5)**.
   - Vào `/wallet` để xem số dư **Available vs. Held Escrow**, tra cứu mã giao dịch trả thưởng và quy đổi SOL đã kiếm được thành mã voucher **AI Credits** (`DELABEL-XXXX-XXXX`).

---

### 6. Cài đặt & Chạy trên máy cá nhân (Local)

```bash
# 1. Clone dự án
git clone https://github.com/NamNguyenHoangVn/Delabel_web.git
cd Delabel_web

# 2. Cài đặt thư viện
npm install

# 3. Chạy môi trường phát triển (tự động seed SaigonAI Labs + 20 câu test)
npm run dev
```

Mở trình duyệt tại [http://localhost:3000](http://localhost:3000). Nếu muốn reset sạch dữ liệu local:
```bash
npx tsx scripts/seed.ts
```

*(Để bật trả thưởng on-chain thật trên **Solana Devnet**, cấu hình `PAYOUT_MODE=devnet` và `TREASURY_SECRET=[...]` trong file `.env.local`.)*
