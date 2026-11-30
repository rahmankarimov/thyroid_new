# ThyroAI — Asinxron Stratifikasiyalı Paylanma Alqoritmi: Tam Texniki Dokumentasiya, Test Ssenarisi və 4-cü Həkim Yoxlama Hesabatı

**Sənəd Kodu:** `DOC-ALLOC-2026-FINAL`  
**Tarix:** 30 Noyabr 2026  
**Əsas Spesifikasiya:** *Asynchronous Stratified Allocation Algorithm for Multi-Clinician Thyroid Ultrasound Annotation (Implementation Specification, Nov 5, 2026)*  
**Canlı Test Serveri:** [http://157.173.121.121:8081](http://157.173.121.121:8081) *(Production [http://157.173.121.121](http://157.173.121.121) mühitindən tam təcrid olunub)*

---

## Mündəricat
1. [Alqoritmin Riyazi Modeli və İnvaryantları](#1-alqoritmin-riyazi-modeli-və-invaryantları)
2. [Test Ssenarisi: 50 Vizual Placeholder Şəkil və Stratifikasiya](#2-test-ssenarisi-50-vizual-placeholder-şəkil-və-stratifikasiya)
3. [Dinamik Həkim Davranış Modelləri (5 Həkim)](#3-dinamik-həkim-davranış-modelləri-5-həkim)
4. [4-cü Həkim Qadağasının (4th-Clinician Guard) Arxitekturası və Testi](#4-4-cü-həkim-qadağasının-4th-clinician-guard-arxitekturası-və-testi)
5. [Taymer (3 Dəqiqə) və Çıxış (Logout/Re-login) Mexanizmi](#5-taymer-3-dəqiqə-və-çıxış-logoutre-login-mexanizmi)
6. [Admin Paneldə Analiz və Doğrulama Modulu (`/admin`)](#6-admin-paneldə-analiz-və-doğrulama-modulu-admin)
7. [12 Avtomatlaşdırılmış Test Keysi və Yekun Baza Statistikası](#7-12-avtomatlaşdırılmış-test-keysi-və-yekun-baza-statistikası)
8. [Server Mühitləri və Giriş Məlumatları](#8-server-mühitləri-və-giriş-məlumatları)

---

## 1. Alqoritmin Riyazi Modeli və İnvaryantları

Sistemdə ümumi şəkil çoxluğu $I = \{i_1, \dots, i_{50}\}$ və həkimlər çoxluğu $C = \{c_1, \dots, c_n\}$ aşağıdakı qaydalar üzrə idarə olunur:

1. **Mərhələ 1 — Sabit İlkin Kalibrasiya Hovuzu ($I_0$):**
   - $|I_0| = 10$ şəkil (`Image #1` – `Image #10`, `is_common_pool = TRUE`, `batch_index = 0`).
   - Sistemə daxil olan **hər bir həkim** (o cümlədən prosesin ortasında qoşulan yeni həkimlər) əsas batch-lərə buraxılmazdan əvvəl bu 10 şəkli 100% tamamlamalıdır.
2. **Mərhələ 2 — Stratifikasiyalı Əsas Batch-lər ($I_M = I \setminus I_0$):**
   - $|I_M| = 40$ şəkil (`Image #11` – `Image #50`, `is_common_pool = FALSE`), hər birində $K = 10$ şəkil olan 4 ardıcıl batch-ə bölünüb:
     $$I_M = B_1 \cup B_2 \cup B_3 \cup B_4$$
   - Hər batch daxilində kliniki sinif balansı (4 `Benign`, 6 `Malignant`) qorunub.
3. **Əsas İnvaryantlar (Section 13 Required Invariants):**
   - **İnvaryant 1 & 2 (Dəqiq 3 Müstəqil Rəy & 4-cü Həkim Qadağası):** Əsas hovuzdakı hər bir adi şəkil $i \in I_M$ üçün tamamlanmış rəylərin sayı $|A(i)| = 3$ olmalıdır. Şəkil 3 rəy topladıqda (`status = 'COMPLETED'`) və ya $a(i) + r(i) = 3$ olduqda **4-cü həkimə verilə bilməz**.
   - **İnvaryant 3 (Təkrar Rəy Qadağası):** Heç bir həkim eyni şəkli iki dəfə qiymətləndirə bilməz:
     $$\forall i \in I, \forall c \in C : \text{count}(i, c) \le 1$$
   - **İnvaryant 4 & 5 (Aktiv Rezervasiya Slotu və Expiration):** Tamamlanmış rəylər $a(i)$ və vaxtı bitməmiş aktiv rezervasiyalar $r(i)$ cəmi 3-ü keçə bilməz:
     $$a(i) + r(i) \le 3$$
     Rezervasiya müddəti ($t_{exp} = 180\text{ san}$) bitdikdə rezervasiya `EXPIRED` olur və slot dərhal digər həkimlər üçün açılır.
   - **İnvaryant 6 (Asinxron Batch İrəliləyişi):** Hər həkimin fərdi batch göstəricisi $b(c)$ var. Cari batch-də həkim üçün uyğun şəkil qalmadıqda ($E(c, B_{b(c)}) = \emptyset$), digər həkimləri gözləmədən $b(c) \leftarrow b(c) + 1$ ilə növbəti batch-ə keçir.
4. **Seçim Prioriteti ($2 \succ 1 \succ 0$) və Həkim Kombinasiyalarının Balanslaşdırılması:**
   - Cari batch daxilində namizəd şəkillər tək SQL sorğusu ilə aşağıdakı ardıcıllıqla sıralanır:
     1. **Tamamlanmış rəy sayı azalan sıra ilə (`a_count DESC`):** $2 \succ 1 \succ 0$ (yarımçıq şəkillər yeni şəkil açılmazdan əvvəl bağlanır).
     2. **Həkim kombinasiya tezliyi artan sıra ilə (`combination_freq ASC`):**
        - $a(i) = 2$ olduqda (mövcud annotatorlar $x, y$): $\{c, x, y\}$ üçlüyünün əsas hovuzda birgə tamamladığı şəkil sayı $T(c, x, y)$ minimum olan seçilir.
        - $a(i) = 1$ olduqda (mövcud annotator $x$): $\{c, x\}$ cütlüyünün əsas hovuzda birgə qiymətləndirdiyi şəkil sayı $P(c, x)$ minimum olan seçilir.
     3. **Təsadüfi seçim (`RANDOM()`):** Bərabərlik halında.

---

## 2. Test Ssenarisi: 50 Vizual Placeholder Şəkil və Stratifikasiya

Vizual inspeksiyanı asanlaşdırmaq üçün həqiqi ultrasəs şəkilləri əvəzinə ağ fonda böyük nömrələrlə yazılmış (`Image #1` – `Image #50`) 50 ədəd PNG şəkil generasiya edilmiş və **MinIO** (`medical-imaging/placeholders/image_1.png` .. `image_50.png`) obyekt anbarına yüklənmişdir:

| Hovuz / Batch | Şəkil İntervalı | FIN Kodları | `is_common_pool` | `batch_index` | Sinif Balansı | Hədəf Rəy Sayı |
|---|---|:---:|:---:|:---:|---|:---:|
| **$I_0$ (Common Pool)** | `Image #1` – `Image #10` | `P000001` – `P000010` | `TRUE` | `0` | 4 Benign, 6 Malignant | **Bütün həkimlər ($n$)** |
| **$B_1$ (Main Batch 1)** | `Image #11` – `Image #20` | `P000011` – `P000020` | `FALSE` | `1` | 4 Benign, 6 Malignant | **Dəqiq 3 fərqli həkim** |
| **$B_2$ (Main Batch 2)** | `Image #21` – `Image #30` | `P000021` – `P000030` | `FALSE` | `2` | 4 Benign, 6 Malignant | **Dəqiq 3 fərqli həkim** |
| **$B_3$ (Main Batch 3)** | `Image #31` – `Image #40` | `P000031` – `P000040` | `FALSE` | `3` | 4 Benign, 6 Malignant | **Dəqiq 3 fərqli həkim** |
| **$B_4$ (Main Batch 4)** | `Image #41` – `Image #50` | `P000041` – `P000050` | `FALSE` | `4` | 4 Benign, 6 Malignant | **Dəqiq 3 fərqli həkim** |

---

## 3. Dinamik Həkim Davranış Modelləri (5 Həkim)

Real klinik mühiti simulyasiya etmək üçün 5 fərqli həkim profili test edilmişdir:

1. **Dr. Alice Fast (`alice@thyroai.com`) — Sürətli Həkim:**
   - $I_0$-ı bitirdikdən sonra sürətlə $B_1 \rightarrow B_2 \rightarrow B_3 \rightarrow B_4$ batch-lərini keçir. Qlobal batch baryerinin olmadığını sübut edir.
2. **Dr. Bob Steady (`bob@thyroai.com`) — Standart Həkim:**
   - Orta templə işləyir, $2 \succ 1 \succ 0$ prioritet qaydası ilə Alice-in açdığı şəkilləri tamamlayır.
3. **Dr. Charlie Slow (`charlie@thyroai.com`) — Ləng Həkim:**
   - Digər həkimlər irəli batch-lərdə olarkən əvvəlki batch-lərdə qalan 2-rəyli şəkilləri 3-ə tamamlayır.
4. **Dr. David Dropout (`david@thyroai.com`) — Yarımçıq Çıxan / Sessiyanı Tərk Edən Həkim:**
   - $I_0$-ı tamamlayır, $B_1$-də 2 şəkli qiymətləndirir, 3-cü şəkli rezerv edir ($r(i) = 1$) və **submit etmədən sistemdən çıxır (Log Out)**.
   - 3 dəqiqəlik müddət bitdikdə onun rezervasiyası `EXPIRED` statusuna keçir və həmin şəkil digər həkimlər tərəfindən tamamlanır.
5. **Dr. Emma LateJoiner (`emma@thyroai.com`) — Sonradan Qoşulan Yeni Həkim:**
   - Digər həkimlər artıq $B_2$ və $B_3$-də işləyərkən sistemə ilk dəfə daxil olur.
   - Alqoritm onu birbaşa aktiv batch-ə deyil, məcburi olaraq əvvəlcə **$I_0$ (`Image #1` – `Image #10`)** kalibrasiya hovuzuna yönləndirir. $I_0$-ı bitirdikdən sonra $B_1$-də David-in çıxışı ilə boş qalmış slotları dolduraraq əsas axına qoşulur.

---

## 4. 4-cü Həkim Qadağasının (4th-Clinician Guard) Arxitekturası və Testi

Əsas hovuzdakı ($I_M$: `Image #11` – `Image #50`) hər hansı bir şəklin 4-cü həkimin qarşısına çıxmaması **3 müstəqil mühafizə qatı** ilə təmin edilir:

### Qat 1: Növbə Seçimi Sorğusunda Bloklama (Algorithm 1 — `RatingQueueService.java`)
`tryAllocateFromBatch` daxilində namizəd şəkillər seçilərkən:
```sql
eligible_images AS (
    SELECT id, a_count
    FROM candidate_images
    WHERE (a_count + r_count) < 3
)
```
- Şəkildə 3 tamamlanmış rəy ($a(i) = 3$) və ya cəmi 3 tutulmuş slot ($a(i) + r(i) = 3$) olduqda `(a_count + r_count) < 3` şərti `FALSE` olur.
- Beləliklə, həmin şəkil 4-cü həkimin növbəsinə **heç vaxt düşmür**.

### Qat 2: Göndərmə Zamanı Sətir Kilidi və İnvaryant Qadağası (Algorithm 2 — `TiradsResultService.java`)
Hətta 4-cü həkim birbaşa URL və ya API vasitəsilə `POST /api/v1/examinations/{id}/tirads` sorğusu göndərsə belə:
```java
entityManager.createNativeQuery("SELECT CAST(id AS text) FROM examinations WHERE id = :id FOR UPDATE")
        .setParameter("id", examinationId)
        .getResultList();
...
long currentCount = existingResults.size();
if (!exam.isCommonPool() && currentCount >= 3) {
    throw new IllegalStateException("Bu şəkil artıq maksimum (3) həkim tərəfindən qiymətləndirilib!");
}
```
- Tranzaksiya rədd edilir və 4-cü rəy bazaya yazıla bilmir.

### Qat 3: Admin Paneldə Canlı Yoxlama Endpoint-i (`POST /api/v1/admin/dashboard/verify-fourth-clinician`)
Admin Paneldə **"4-cü Həkim Qadağasını Test Et"** düyməsi sıxıldıqda backend 3 rəyli əsas şəkli (məsələn, `Image #11`) götürür, həmin şəkli qiymətləndirməmiş 4-cü həkim üzərində həm Qat 1, həm Qat 2, həm də bütün 40 əsas şəkil üzrə Qlobal Baza Auditini icra edərək ekrana təsdiq hesabatını çıxarır.

---

## 5. Taymer (3 Dəqiqə) və Çıxış (Logout/Re-login) Mexanizmi

### Əvvəlki Problemin Kök Səbəbi
1. React `<StrictMode>` zamanı giriş səhifəsindən yönləndirmə (`IndexRedirect`) eyni anda 2 paralel `/api/v1/rating-queue/next` sorğusu göndərirdi və eyni həkim üçün 2 `ACTIVE` rezervasiya yaranırdı. Növbəti girişdə `findActiveByClinician` `IncorrectResultSizeDataAccessException` (HTTP 404) atırdı və frontend `.catch(() => setReservationSeconds(180))` blokuna düşərək taymeri `3:00`-a sıfırlayırdı.
2. Brauzer tarixçəsində `location.state.remainingSeconds = 180` saxlanıldığı üçün səhifə yeniləndikdə (F5) serverdəki faktiki qalan vaxt əvəzinə köhnə `180` dəyəri götürülürdü.

### Tətbiq Edilən Həll
1. **Per-Clinician Row Lock & Partial Unique Index:** `RatingQueueService.getNextRandomExaminationId` başlanğıcında həkim sətri `FOR UPDATE` ilə kilidlənir və bazada `CREATE UNIQUE INDEX uq_active_res_per_clinician ON image_reservations(clinician_id) WHERE status = 'ACTIVE'` indeksi tətbiq olunur. Eyni həkim üçün yalnız 1 aktiv rezervasiya ola bilər.
2. **Server-Driven Deadline Timestamp (`reservationDeadlineMs`):** `ExaminationDetailPage.tsx` və `TiradsCalculator.tsx` qalan vaxtı serverdən gələn `remainingSeconds` əsasında hesablanmış mütləq son tarix (`Date.now() + remainingSeconds * 1000`) ilə izləyir. Həkim çıxış edib (`Çıxış` / Logout) yenidən daxil olduqda taymer qaldığı saniyədən dəqiq davam edir.

---

## 6. Admin Paneldə Analiz və Doğrulama Modulu (`/admin`)

Super Admin (`superadmin@thyroai.com`) ilə daxil olduqda `/admin` səhifəsində aşağıdakı analitik bölmələr təqdim edilir:
1. **4 Əsas KPI Kartı:** Ümumi Şəkil Sayı (`50`), Əsas Hovuz 3/3 Tamamlanma (`40 / 40`), Cəmi Annotasiya (`170`), 4-cü Həkim İnvaryant Yoxlaması (`0 Pozuntu ✓`).
2. **İnteraktiv İdarəetmə Düymələri:**
   - `4-cü Həkim Qadağasını Test Et (4th-Clinician Guard)`
   - `5 Həkimli Tam Simulyasiyanı İcra Et (50 Şəkil)`
   - `Sıfırla (Reset Queue)`
   - `Yenilə`
3. **Section 13 İnvaryantlarının Avtomatik Auditi:** İnvaryant 1&2, İnvaryant 3, İnvaryant 4 və Mərhələ 1 qaydalarının hər biri üçün `PASS (0)` statusu.
4. **Hovuz və Batch-lər üzrə Paylanma Cədvəli ($I_0$ və $B_1 - B_4$):** Hər batch-də $3/3$, $a=2$, $a=1$, $a=0$ və aktiv rezervasiyaların sayı.
5. **Həkimlərin Asinxron Batch İrəliləyişi və İş Yükü Cədvəli:** Hər həkimin $I_0$ (`10/10`), $I_M$, Cəmi rəyi, cari batch-i $b(c)$ və expired rezervasiya sayı.
6. **Üçlük $T(c, x, y)$ və Cütlük $P(c, x)$ Balans Kartları:** Həkim kombinasiyalarının əsas hovuz üzrə paylanması.
7. **Bütün 50 Şəkil üzrə Annotasiya Matrisi və 4-cü Həkim Bloklama Cədvəli:** Batch filtrli (`Hamısı`, `I0 Common`, `Batch B1..B4`) cədvəldə hər şəklin aldığı rəy sayı (`3 / 3`), **`🔒 4-cü Həkimə Qapalı (Max 3/3 Tamamlanıb)`** nişanı və həmin şəkli qiymətləndirən 3 həkimin adı və TI-RADS nəticəsi.

---

## 7. 12 Avtomatlaşdırılmış Test Keysi və Yekun Baza Statistikası

| # | Test Keysi | Yoxlanılan Qayda | Nəticə |
|---|---|---|:---:|
| **TC-01** | Common Pool ($I_0$) məcburiliyi | Hər 5 həkim əsas hovuza keçməzdən əvvəl `#1–#10` şəkillərini bitirdi. | **PASS** |
| **TC-02** | $2 \succ 1 \succ 0$ üstünlüyü | 2 rəyli şəkil ($a=2$) mövcud olduqda 1 və 0 rəyli şəkillərdən əvvəl verildi. | **PASS** |
| **TC-03** | $1 \succ 0$ üstünlüyü | 2 rəyli şəkil olmadıqda 1 rəyli şəkil ($a=1$) toxunulmamış şəkildən əvvəl verildi. | **PASS** |
| **TC-04** | Kombinasiya balansı | Bərabər $a(i)$ olduqda ən az birgə işləmiş həkim cütlüyü/üçlüyü seçildi. | **PASS** |
| **TC-05** | Dublikat rəy qadağası | Eyni həkimin eyni şəklə təkrar rəyi rədd edildi (`0` dublikat). | **PASS** |
| **TC-06** | 4-cü həkim qadağası | 3 rəy alan əsas şəkil `COMPLETED` oldu; 4-cü həkim növbədən və POST-dan bloklandı. | **PASS** |
| **TC-07** | Asinxron batch keçidi | Sürətli həkim (`Alice`) digərlərini gözləmədən növbəti batch-ə keçdi. | **PASS** |
| **TC-08** | Əvvəlki batch-in tamamlanması | Ləng həkimlər (`Bob`, `Charlie`) əvvəlki batch-də qalan şəkilləri tamamladı. | **PASS** |
| **TC-09** | Aktiv rezervasiya slotu | Aktiv rezervasiya slot tutdu ($a(i) + r(i) \le 3$). | **PASS** |
| **TC-10** | Rezervasiya vaxtının bitməsi | Yarımçıq çıxan həkimin (`David`) rezervasiyası `EXPIRED` oldu və yenidən paylandı. | **PASS** |
| **TC-11** | Sonradan qoşulan həkim | Ortada qoşulan `Emma` əvvəlcə $I_0$-ı bitirdi, sonra əsas batch-lərə daxil oldu. | **PASS** |
| **TC-12** | Taymer Logout/Re-login | Çıxış edib yenidən daxil olduqda taymer sıfırlanmadı, qalan saniyədən davam etdi. | **PASS** |

---

## 8. Server Mühitləri və Giriş Məlumatları

| Mühit | Ünvan (URL) | Qovluq | Təyinat |
|---|---|---|---|
| **Test Mühiti (50 Placeholder Şəkil + Admin Analiz)** | **http://157.173.121.121:8081/login** | `/opt/thyroai-test` | Müəllim nümayişi və alqoritm testi üçün |
| **Production Mühiti (Toxunulmayıb)** | http://157.173.121.121/ | `/opt/thyroai` | Əsas prod mühiti |

### Test Mühiti Giriş Hesabları (`http://157.173.121.121:8081/login`)
- **Super Admin (Analiz və 4-cü Həkim Yoxlama Paneli):**
  - **Email:** `superadmin@thyroai.com`
  - **Şifrə:** `Demo1234`
- **Test Həkim Hesabları (Şifrə hamısı üçün: `Demo1234`):**
  - `alice@thyroai.com` *(Dr. Alice Fast)*
  - `bob@thyroai.com` *(Dr. Bob Steady)*
  - `charlie@thyroai.com` *(Dr. Charlie Slow)*
  - `david@thyroai.com` *(Dr. David Dropout)*
  - `emma@thyroai.com` *(Dr. Emma LateJoiner)*
