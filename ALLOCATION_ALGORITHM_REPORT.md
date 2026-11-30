# Asynchronous Stratified Multi-Clinician Allocation — Implementation & Verification Report

**Reference Specification:** *Asynchronous Stratified Allocation Algorithm for Multi-Clinician Thyroid Ultrasound Annotation (Implementation Specification, November 5, 2026)*  
**Live Test Environment:** `http://157.173.121.121:8081` (Isolated from Production on port `80`)

---

## 1. Executive Summary & Architecture

The ThyroAI annotation queue and Admin Panel Analysis dashboard implement and verify all mathematical, concurrency, and clinical stratification invariants required by the specification:

1. **Phase 1 — Fixed Common Initial Pool ($I_0$):**
   - **10 calibration images** (`Image #1` to `Image #10`, `is_common_pool = TRUE`, `batch_index = 0`).
   - Every participating clinician must complete all 10 images in $I_0$ before becoming eligible for any Main Pool batch ($I_M$).
2. **Phase 2 — Stratified Main Pool Batches ($I_M = B_1 \cup B_2 \cup B_3 \cup B_4$):**
   - **40 main images** (`Image #11` to `Image #50`, `is_common_pool = FALSE`), partitioned into 4 stratified batches of 10 images each ($B_1: \#11\text{–}\#20$, $B_2: \#21\text{–}\#30$, $B_3: \#31\text{–}\#40$, $B_4: \#41\text{–}\#50$), preserving class balance (4 Benign, 6 Malignant per batch).
3. **Target Invariant & 4th-Clinician Guard ($|A(i)| = 3$):**
   - Every ordinary image $i \in I_M$ receives **at most 3 independent primary annotations** from 3 distinct clinicians ($\forall i \in I_M, \forall c \in C : \text{count}(i,c) \le 1$).
   - **Strict 4th-Clinician Exclusion:** Once $a(i) + r(i) = 3$, image $i$ is excluded from the eligible candidate set $E(c_4, B_j)$ of any 4th clinician (**Algorithm 1**) and protected against direct submission (**Algorithm 2**).
4. **Priority & Reviewer-Combination Balancing ($2 \succ 1 \succ 0$):**
   - Within a clinician's current batch $B_{b(c)}$, candidates are ranked in a single query by:
     $$\text{annotation count } a(i) \text{ DESC} \rightarrow \text{combination frequency } T(c,x,y) / P(c,x) \text{ ASC} \rightarrow \text{RANDOM()}$$
5. **Transactional Locking & Expiring Reservations ($t_{exp} = 3\text{ minutes}$):**
   - Uses PostgreSQL row-level locking (`FOR UPDATE OF e_lock SKIP LOCKED` + per-clinician serialization lock) and `image_reservations` with 180-second expiration.
   - Server-driven deadline synchronization ensures the countdown timer persists accurately across logout, re-login, and page refreshes without resetting.

---

## 2. Admin Panel Allocation Analysis & 4th-Clinician Guard Dashboard (`/admin`)

To allow instructors and administrators to visually audit every invariant in real time, a dedicated **Allocation Algorithm Analysis & 4th-Clinician Verification** module was built into the Admin Dashboard (`http://157.173.121.121:8081/admin`):

### Key Capabilities in `/admin`
- **Real-Time Invariant Audit Cards (Section 13 Invariants):**
  - *Invariant 1 & 2 (Max 3 Distinct Clinicians / 4th-Clinician Guard):* Live count of main-pool images with $>3$ annotations (`0 Violations — PASS`).
  - *Invariant 3 (No Duplicate Clinician):* Live count of duplicate `(image, clinician)` pairs (`0 Violations — PASS`).
  - *Invariant 4 (Reservation Slot Guard):* Verifies $a(i) + r(i) \le 3$ across all active reservations (`0 Violations — PASS`).
  - *Phase 1 Rule (Common Pool $I_0$ Prerequisite):* Verifies no clinician entered $B_1\text{–}B_4$ before completing all 10 $I_0$ images (`0 Violations — PASS`).
- **Interactive "4-cü Həkim Qadağasını Test Et (4th-Clinician Guard)" Live Test Button (`POST /api/v1/admin/dashboard/verify-fourth-clinician`):**
  - Selects a 3-annotated Main Pool image (e.g., `Image #11` in `Batch B1`, annotated by 3 distinct clinicians) and tests a 4th distinct clinician:
    1. **Queue Eligibility Check (Algorithm 1):** Confirms $a(i) + r(i) = 3 \not< 3$, proving the image never appears in the 4th clinician's allocation queue.
    2. **Direct Submission Guard Check (Algorithm 2):** Confirms direct `POST /api/v1/examinations/{id}/tirads` by the 4th clinician is rejected with `IllegalStateException`.
    3. **Global Database Audit:** Scans all 40 main-pool images and confirms `0` images exceed 3 annotations.
- **Interactive "5 Həkimli Tam Simulyasiyanı İcra Et (50 Şəkil)" Button (`POST /api/v1/admin/dashboard/run-simulation`):**
  - Executes the complete 5-clinician dynamic scenario (`Dr. Alice` fast, `Dr. Bob` steady, `Dr. Charlie` slow, `Dr. David` mid-way dropout with expired reservation, `Dr. Emma` late joiner) across all 50 images (`170` total annotations: `50` in $I_0$ + `120` in $I_M$).
- **Batch Progression & Combination Balance Tables:**
  - Displays batch completion for $I_0, B_1, B_2, B_3, B_4$, each clinician's asynchronous batch pointer $b(c)$, and the Pairwise $P(c,x)$ and Triplet $T(c,x,y)$ co-annotation frequency tables.
- **50-Image Per-Image Annotation Matrix:**
  - Filterable by pool/batch (`All (50)`, `I0 Common (#1-#10)`, `Batch B1` .. `Batch B4`).
  - Displays each image's exact annotation count (`3 / 3`), lock badge (`🔒 4-cü Həkimə Qapalı (Max 3/3 Tamamlanıb)`), and the ordered list of the 3 clinicians who rated it with their TI-RADS levels.

---

## 3. Verified 5-Clinician Simulation Results (50 Placeholder Images)

| Clinician | Role / Dynamic Profile | Common Pool ($I_0$) | Main Pool ($B_1\text{–}B_4$) | Total Annotations | Expired Reservations |
|---|---|:---:|:---:|:---:|:---:|
| **Dr. Alice Fast** (`alice@thyroai.com`) | Fast clinician | 10 / 10 | 40 | **50** | 0 |
| **Dr. Bob Steady** (`bob@thyroai.com`) | Steady clinician | 10 / 10 | 32 | **42** | 0 |
| **Dr. Emma LateJoiner** (`emma@thyroai.com`) | Late joiner (entered mid-study) | 10 / 10 | 27 | **37** | 0 |
| **Dr. Charlie Slow** (`charlie@thyroai.com`) | Slow clinician | 10 / 10 | 19 | **29** | 0 |
| **Dr. David Dropout** (`david@thyroai.com`) | Mid-way logout / abandoned slot | 10 / 10 | 2 | **12** | 1 *(auto-expired & reassigned)* |
| **TOTAL** | | **50** ($10 \times 5$) | **120** ($40 \times 3$) | **170** | **1** |

---

## 4. Access & Credentials for Live Inspection

- **Test Environment URL:** [http://157.173.121.121:8081/login](http://157.173.121.121:8081/login)
- **Super Admin (Allocation Analysis Dashboard):**
  - **Email:** `superadmin@thyroai.com`
  - **Password:** `Demo1234`
- **Clinician Accounts (Password for all: `Demo1234`):**
  - `alice@thyroai.com`, `bob@thyroai.com`, `charlie@thyroai.com`, `david@thyroai.com`, `emma@thyroai.com`
