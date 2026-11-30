import { Link } from "react-router-dom";
import { useState, useEffect, useCallback } from "react";
import { adminService } from "../services/adminService";
import type {
  AdminStats,
  DoctorActivity,
  AdminDoctorRating,
  AllocationAnalysis,
  FourthClinicianTestResult,
} from "../services/adminService";
import { api } from "../services/api";
import {
  Activity,
  Image,
  CheckCircle,
  Users,
  Plus,
  Shield,
  X,
  Lock,
  RefreshCw,
  Play,
  RotateCcw,
  AlertTriangle,
  Layers,
  GitBranch,
} from "lucide-react";

export function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [activities, setActivities] = useState<DoctorActivity[]>([]);
  const [analysis, setAnalysis] = useState<AllocationAnalysis | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  // 4th-clinician live test state
  const [fourthTestResult, setFourthTestResult] = useState<FourthClinicianTestResult | null>(null);

  // Batch filter for 50-image matrix
  const [selectedBatchFilter, setSelectedBatchFilter] = useState<number | "ALL">("ALL");

  // Modal states for doctor ratings
  const [selectedDoctor, setSelectedDoctor] = useState<DoctorActivity | null>(null);
  const [doctorRatings, setDoctorRatings] = useState<AdminDoctorRating[]>([]);
  const [loadingRatings, setLoadingRatings] = useState(false);

  // Form states for creating doctor
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  const [createMsg, setCreateMsg] = useState("");

  const loadAll = useCallback(async () => {
    try {
      const [s, a, al] = await Promise.all([
        adminService.getStats(),
        adminService.getDoctorActivity(),
        adminService.getAllocationAnalysis(),
      ]);
      setStats(s);
      setActivities(a);
      setAnalysis(al);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleVerifyFourthClinician() {
    setActionLoading("verify4th");
    try {
      const res = await adminService.verifyFourthClinician();
      setFourthTestResult(res);
      await loadAll();
    } catch (err: any) {
      alert(err?.message || "Failed to run 4th-clinician verification.");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleRunFullSimulation() {
    setActionLoading("simulate");
    try {
      const al = await adminService.runFullSimulation();
      setAnalysis(al);
      const [s, a, test4] = await Promise.all([
        adminService.getStats(),
        adminService.getDoctorActivity(),
        adminService.verifyFourthClinician(),
      ]);
      setStats(s);
      setActivities(a);
      setFourthTestResult(test4);
    } catch (err: any) {
      alert(err?.message || "Simulation failed.");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleResetQueue() {
    setActionLoading("reset");
    try {
      const al = await adminService.resetQueue();
      setAnalysis(al);
      setFourthTestResult(null);
      const [s, a] = await Promise.all([
        adminService.getStats(),
        adminService.getDoctorActivity(),
      ]);
      setStats(s);
      setActivities(a);
    } catch (err: any) {
      alert(err?.message || "Reset failed.");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleCreateDoctor(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    setCreateMsg("");
    try {
      await api.post("/users", {
        firstName,
        lastName,
        email,
        password,
        role: "DOCTOR",
      });
      setCreateMsg("Doctor account created successfully!");
      setFirstName("");
      setLastName("");
      setEmail("");
      setPassword("");
      await loadAll();
    } catch (err: any) {
      setCreateMsg(err.message || "Failed to create doctor.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDoctorClick(doctor: DoctorActivity) {
    setSelectedDoctor(doctor);
    setLoadingRatings(true);
    try {
      const ratings = await adminService.getDoctorRatings(doctor.doctorId);
      setDoctorRatings(ratings);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRatings(false);
    }
  }

  if (loading) {
    return <div style={{ padding: 40, textAlign: "center" }}>Yüklənir...</div>;
  }

  const filteredImages = (analysis?.images || []).filter((img) =>
    selectedBatchFilter === "ALL" ? true : img.batchIndex === selectedBatchFilter
  );

  return (
    <div style={{ maxWidth: 1360, margin: "0 auto", padding: "32px 24px", height: "100vh", overflowY: "auto", boxSizing: "border-box" }}>
      {/* Header & Quick Actions */}
      <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 16, marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 800, margin: 0, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 10 }}>
            <Shield color="var(--accent-blue)" />
            Admin Dashboard & Allocation Algorithm Analysis
          </h1>
          <div style={{ fontSize: 13, color: "var(--text-secondary)", marginTop: 4 }}>
            Asynchronous Stratified Multi-Clinician Allocation — Real-Time Invariant & 4th-Clinician Guard Audit
          </div>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
          <button
            onClick={() => void handleVerifyFourthClinician()}
            disabled={actionLoading !== null}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              background: "var(--accent-blue)",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              padding: "10px 16px",
              fontSize: 13,
              fontWeight: 700,
              cursor: actionLoading ? "not-allowed" : "pointer",
              opacity: actionLoading ? 0.7 : 1,
            }}
          >
            <Lock size={15} />
            {actionLoading === "verify4th" ? "Yoxlanılır..." : "4-cü Həkim Qadağasını Test Et (4th-Clinician Guard)"}
          </button>

          <button
            onClick={() => void handleRunFullSimulation()}
            disabled={actionLoading !== null}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              background: "#10b981",
              color: "#fff",
              border: "none",
              borderRadius: 8,
              padding: "10px 16px",
              fontSize: 13,
              fontWeight: 700,
              cursor: actionLoading ? "not-allowed" : "pointer",
              opacity: actionLoading ? 0.7 : 1,
            }}
          >
            <Play size={15} />
            {actionLoading === "simulate" ? "Simulyasiya gedir..." : "5 Həkimli Tam Simulyasiyanı İcra Et (50 Şəkil)"}
          </button>

          <button
            onClick={() => void handleResetQueue()}
            disabled={actionLoading !== null}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: "var(--bg-surface)",
              color: "var(--accent-danger)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              padding: "10px 14px",
              fontSize: 13,
              fontWeight: 600,
              cursor: actionLoading ? "not-allowed" : "pointer",
            }}
          >
            <RotateCcw size={14} />
            {actionLoading === "reset" ? "Sıfırlanır..." : "Sıfırla (Reset Queue)"}
          </button>

          <button
            onClick={() => void loadAll()}
            disabled={actionLoading !== null}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              background: "var(--bg-surface)",
              color: "var(--text-primary)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              padding: "10px 14px",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            <RefreshCw size={14} /> Yenilə
          </button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16, marginBottom: 24 }}>
        <div className="soft-card" style={{ padding: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, color: "var(--text-secondary)", fontSize: 13, fontWeight: 600 }}>
            <Image size={18} />
            <span>Ümumi Şəkil Sayı (Dataset)</span>
          </div>
          <div style={{ fontSize: 30, fontWeight: 800, color: "var(--text-primary)" }}>{analysis?.totalImages ?? stats?.totalImages ?? 0}</div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
            {analysis?.commonPoolImages ?? 10} Common Pool ($I_0$) + {analysis?.mainPoolImages ?? 40} Main Pool ($I_M$)
          </div>
        </div>

        <div className="soft-card" style={{ padding: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, color: "var(--text-secondary)", fontSize: 13, fontWeight: 600 }}>
            <CheckCircle size={18} color="var(--accent-success)" />
            <span>Əsas Hovuz Tamamlanma (3/3 Rəy)</span>
          </div>
          <div style={{ fontSize: 30, fontWeight: 800, color: "var(--accent-success)" }}>
            {analysis?.mainPoolCompletedCount ?? stats?.completed ?? 0} / {analysis?.mainPoolImages ?? 40}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
            Gözləyən (Pending): {(analysis?.mainPoolImages ?? 40) - (analysis?.mainPoolCompletedCount ?? 0)} şəkil
          </div>
        </div>

        <div className="soft-card" style={{ padding: 20 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, color: "var(--text-secondary)", fontSize: 13, fontWeight: 600 }}>
            <Activity size={18} color="var(--accent-blue)" />
            <span>Cəmi Tamamlanmış Annotasiya</span>
          </div>
          <div style={{ fontSize: 30, fontWeight: 800, color: "var(--text-primary)" }}>{analysis?.totalAnnotations ?? 0}</div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
            $I_0$: {analysis?.commonPoolAnnotations ?? 0} rəy • $I_M$: {analysis?.mainPoolAnnotations ?? 0} / {(analysis?.mainPoolImages ?? 40) * 3} rəy
          </div>
        </div>

        <div
          className="soft-card"
          style={{
            padding: 20,
            border: `2px solid ${analysis?.fourthClinicianViolations === 0 ? "var(--accent-success)" : "var(--accent-danger)"}`,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8, color: "var(--text-secondary)", fontSize: 13, fontWeight: 700 }}>
            <Lock size={18} color={analysis?.fourthClinicianViolations === 0 ? "var(--accent-success)" : "var(--accent-danger)"} />
            <span>4-cü Həkim İnvaryant Yoxlaması</span>
          </div>
          <div style={{ fontSize: 22, fontWeight: 800, color: analysis?.fourthClinicianViolations === 0 ? "var(--accent-success)" : "var(--accent-danger)" }}>
            {analysis?.fourthClinicianViolations === 0 ? "0 Pozuntu (Qorunur ✓)" : `${analysis?.fourthClinicianViolations} Pozuntu!`}
          </div>
          <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
            Əsas setdə heç bir şəkil 3-dən artıq həkimə verilmir ($|A(i)| \le 3$)
          </div>
        </div>
      </div>

      {/* Live 4th-Clinician Verification Result Banner */}
      {fourthTestResult && (
        <div
          className="soft-card"
          style={{
            padding: 22,
            marginBottom: 24,
            border: `2px solid ${fourthTestResult.passed ? "#10b981" : "var(--accent-danger)"}`,
            background: fourthTestResult.passed ? "rgba(16, 185, 129, 0.06)" : "rgba(239, 68, 68, 0.06)",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 16, fontWeight: 800, color: "var(--text-primary)" }}>
              <CheckCircle size={20} color="#10b981" />
              <span>4-cü Həkim Qadağası (4th-Clinician Invariant) — Canlı Test Nəticəsi</span>
            </div>
            <button
              onClick={() => setFourthTestResult(null)}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--text-secondary)" }}
            >
              <X size={18} />
            </button>
          </div>

          <div style={{ fontSize: 14, fontWeight: 700, color: "#10b981", marginBottom: 14 }}>
            {fourthTestResult.summaryMessage}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14, fontSize: 13 }}>
            <div style={{ background: "var(--bg-surface)", padding: 14, borderRadius: 10, border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700, color: "var(--text-secondary)", marginBottom: 6 }}>1. Test Edilən Şəkil və 3 Mövcud Həkim</div>
              <div style={{ fontWeight: 800, fontSize: 15, color: "var(--text-primary)", marginBottom: 4 }}>
                {fourthTestResult.testedImageLabel} ({fourthTestResult.currentAnnotationCount}/3 rəy)
              </div>
              <div style={{ color: "var(--text-secondary)" }}>
                <strong>Qiymətləndirən 3 həkim:</strong> {fourthTestResult.existingThreeClinicians.join(", ")}
              </div>
            </div>

            <div style={{ background: "var(--bg-surface)", padding: 14, borderRadius: 10, border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700, color: "var(--text-secondary)", marginBottom: 6 }}>2. Növbə Alqoritmi Yoxlaması (Algorithm 1)</div>
              <div style={{ color: "#10b981", fontWeight: 700, marginBottom: 4 }}>
                ✓ 4-cü həkim ({fourthTestResult.fourthClinicianName}) üçün növbədən bloklandı
              </div>
              <div style={{ color: "var(--text-secondary)", fontSize: 12, fontFamily: "IBM Plex Mono, monospace" }}>
                {fourthTestResult.queueCheckDetail}
              </div>
            </div>

            <div style={{ background: "var(--bg-surface)", padding: 14, borderRadius: 10, border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700, color: "var(--text-secondary)", marginBottom: 6 }}>3. Birbaşa Göndərmə Qadağası (Algorithm 2)</div>
              <div style={{ color: "#10b981", fontWeight: 700, marginBottom: 4 }}>
                ✓ 4-cü həkimin birbaşa POST sorğusu rədd edildi
              </div>
              <div style={{ color: "var(--text-secondary)", fontSize: 12, fontFamily: "IBM Plex Mono, monospace" }}>
                {fourthTestResult.submissionBlockMessage}
              </div>
            </div>

            <div style={{ background: "var(--bg-surface)", padding: 14, borderRadius: 10, border: "1px solid var(--border)" }}>
              <div style={{ fontWeight: 700, color: "var(--text-secondary)", marginBottom: 6 }}>4. Qlobal Baza Auditi (Bütün {fourthTestResult.totalMainImagesChecked} Əsas Şəkil)</div>
              <div style={{ color: "#10b981", fontWeight: 700, marginBottom: 4 }}>
                ✓ 3-dən çox rəy alan şəkil sayı: {fourthTestResult.imagesExceedingThreeAnnotations}
              </div>
              <div style={{ color: "var(--text-secondary)", fontSize: 12 }}>
                Yoxlanma vaxtı: {new Date(fourthTestResult.verifiedAt).toLocaleTimeString()}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Mathematical Invariants Summary Bar */}
      {analysis && (
        <div className="soft-card" style={{ padding: 20, marginBottom: 24 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: "var(--text-primary)", marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
            <Shield size={18} color="var(--accent-blue)" />
            Spesifikasiya İnvaryantlarının Avtomatik Auditi (Section 13 Required Invariants)
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
            {[
              {
                title: "İnvaryant 1 & 2: Maksimum 3 Fərqli Həkim",
                desc: "Əsas setdəki (IM) heç bir şəkil 4-cü həkimə düşə bilməz (|A(i)| <= 3)",
                violations: analysis.fourthClinicianViolations,
              },
              {
                title: "İnvaryant 3: Təkrar Rəy Qadağası",
                desc: "Eyni həkim eyni şəkli 2 dəfə qiymətləndirə bilməz (count(i,c) <= 1)",
                violations: analysis.duplicateClinicianViolations,
              },
              {
                title: "İnvaryant 4: Aktiv Rezervasiya Slotu",
                desc: "Tamamlanmış rəy + aktiv rezervasiya cəmi 3-ü keçmir (a(i) + r(i) <= 3)",
                violations: analysis.overReservedViolations,
              },
              {
                title: "Mərhələ 1 Qaydası: Common Pool (I0) Məcburiliyi",
                desc: "Həkim ilk 10 kalibrasiya şəklini bitirmədən əsas batch-ə keçə bilməz",
                violations: analysis.commonPoolBypassViolations,
              },
            ].map((inv, i) => (
              <div
                key={i}
                style={{
                  padding: "12px 14px",
                  borderRadius: 10,
                  background: "var(--bg-muted)",
                  border: `1px solid ${inv.violations === 0 ? "rgba(16,185,129,0.35)" : "var(--accent-danger)"}`,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text-primary)" }}>{inv.title}</span>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: "2px 8px",
                      borderRadius: 99,
                      background: inv.violations === 0 ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
                      color: inv.violations === 0 ? "#10b981" : "var(--accent-danger)",
                    }}
                  >
                    {inv.violations === 0 ? "PASS (0)" : `FAIL (${inv.violations})`}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>{inv.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Batch Progression Table */}
      {analysis && (
        <div className="soft-card" style={{ padding: 24, marginBottom: 24 }}>
          <h2 style={{ fontSize: 17, fontWeight: 800, margin: "0 0 16px", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
            <Layers size={19} color="var(--accent-blue)" />
            Hovuz və Batch-lər üzrə Paylanma Analizi ($I_0$ və $B_1 - B_4$)
          </h2>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: "2px solid var(--border)", textAlign: "left", color: "var(--text-secondary)" }}>
                  <th style={{ padding: "10px 8px" }}>Batch / Hovuz</th>
                  <th style={{ padding: "10px 8px" }}>Şəkil Sayı</th>
                  <th style={{ padding: "10px 8px" }}>Tamamlanmış (3/3)</th>
                  <th style={{ padding: "10px 8px" }}>2 Rəyli ($a=2$)</th>
                  <th style={{ padding: "10px 8px" }}>1 Rəyli ($a=1$)</th>
                  <th style={{ padding: "10px 8px" }}>Toxunulmamış ($a=0$)</th>
                  <th style={{ padding: "10px 8px" }}>Aktiv Rezerv ($r$)</th>
                  <th style={{ padding: "10px 8px" }}>Ümumi Rəy</th>
                </tr>
              </thead>
              <tbody>
                {analysis.batches.map((b) => (
                  <tr key={b.batchIndex} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "12px 8px", fontWeight: 700, color: "var(--text-primary)" }}>
                      {b.batchLabel}
                      {b.commonPool && (
                        <span style={{ marginLeft: 8, fontSize: 11, background: "var(--accent-blue-light)", color: "var(--accent-blue)", padding: "2px 8px", borderRadius: 99 }}>
                          Kalibrasiya (Hamı)
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "12px 8px", fontWeight: 600 }}>{b.imageCount}</td>
                    <td style={{ padding: "12px 8px", color: "#10b981", fontWeight: 700 }}>{b.completedImages} / {b.imageCount}</td>
                    <td style={{ padding: "12px 8px" }}>{b.twoAnnotationImages}</td>
                    <td style={{ padding: "12px 8px" }}>{b.oneAnnotationImages}</td>
                    <td style={{ padding: "12px 8px" }}>{b.zeroAnnotationImages}</td>
                    <td style={{ padding: "12px 8px" }}>{b.activeReservations}</td>
                    <td style={{ padding: "12px 8px", fontWeight: 700 }}>
                      {b.totalAnnotations} {b.commonPool ? "rəy" : `/ ${b.imageCount * 3}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Clinician Workload & Pair/Triplet Combination Balance */}
      {analysis && (
        <div style={{ display: "grid", gridTemplateColumns: "1.3fr 1fr", gap: 24, marginBottom: 24 }}>
          {/* Clinician Asynchronous Progression */}
          <div className="soft-card" style={{ padding: 24 }}>
            <h2 style={{ fontSize: 17, fontWeight: 800, margin: "0 0 16px", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
              <Users size={19} color="var(--accent-blue)" />
              Həkimlərin Asinxron Batch İrəliləyişi və İş Yükü
            </h2>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                <thead>
                  <tr style={{ borderBottom: "2px solid var(--border)", textAlign: "left", color: "var(--text-secondary)" }}>
                    <th style={{ padding: "10px 6px" }}>Həkim</th>
                    <th style={{ padding: "10px 6px" }}>$I_0$ (Common)</th>
                    <th style={{ padding: "10px 6px" }}>$I_M$ (Əsas)</th>
                    <th style={{ padding: "10px 6px" }}>Cəmi</th>
                    <th style={{ padding: "10px 6px" }}>Cari Batch $b(c)$</th>
                    <th style={{ padding: "10px 6px" }}>Aktiv / Expired Rezerv</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.clinicians.map((c) => (
                    <tr
                      key={c.clinicianId}
                      onClick={() =>
                        handleDoctorClick({
                          doctorId: c.clinicianId,
                          doctorName: c.doctorName,
                          email: c.email,
                          ratedCount: c.totalCompleted,
                        })
                      }
                      style={{ borderBottom: "1px solid var(--border)", cursor: "pointer" }}
                    >
                      <td style={{ padding: "12px 6px", fontWeight: 700 }}>
                        <div>{c.doctorName}</div>
                        <div style={{ fontSize: 11, color: "var(--text-secondary)", fontWeight: 400 }}>{c.email}</div>
                      </td>
                      <td style={{ padding: "12px 6px" }}>
                        <span
                          style={{
                            padding: "2px 8px",
                            borderRadius: 99,
                            fontSize: 12,
                            fontWeight: 700,
                            background: c.commonPoolCompleted === analysis.commonPoolImages ? "rgba(16,185,129,0.15)" : "var(--bg-muted)",
                            color: c.commonPoolCompleted === analysis.commonPoolImages ? "#10b981" : "var(--text-primary)",
                          }}
                        >
                          {c.commonPoolCompleted} / {analysis.commonPoolImages}
                        </span>
                      </td>
                      <td style={{ padding: "12px 6px", fontWeight: 700 }}>{c.mainPoolCompleted}</td>
                      <td style={{ padding: "12px 6px" }}>
                        <span style={{ background: "var(--accent-blue-light)", color: "var(--accent-blue)", padding: "3px 10px", borderRadius: 99, fontWeight: 800 }}>
                          {c.totalCompleted}
                        </span>
                      </td>
                      <td style={{ padding: "12px 6px", fontWeight: 600 }}>Batch B{c.currentBatch}</td>
                      <td style={{ padding: "12px 6px", fontSize: 12 }}>
                        <div>{c.activeReservationLabel}</div>
                        {c.expiredReservationsCount > 0 && (
                          <div style={{ color: "var(--accent-warning)", fontWeight: 600 }}>
                            {c.expiredReservationsCount} expired (vaxt bitib)
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Triplet & Pairwise Combination Balance */}
          <div className="soft-card" style={{ padding: 24, display: "flex", flexDirection: "column", gap: 18 }}>
            <div>
              <h2 style={{ fontSize: 16, fontWeight: 800, margin: "0 0 10px", color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
                <GitBranch size={18} color="var(--accent-blue)" />
                Üçlük Balansı $T(c, x, y)$ — Əsas Hovuz ($I_M$)
              </h2>
              {analysis.tripletBalance.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>Hələ 3-lü tamamlanmış əsas şəkil yoxdur.</div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {analysis.tripletBalance.map((t, idx) => (
                    <div key={idx} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--bg-muted)", padding: "8px 12px", borderRadius: 8, fontSize: 13 }}>
                      <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>{t.label}</span>
                      <span style={{ fontWeight: 800, color: "var(--accent-blue)" }}>{t.count} şəkil</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ borderTop: "1px solid var(--border)", paddingTop: 14 }}>
              <h3 style={{ fontSize: 14, fontWeight: 800, margin: "0 0 10px", color: "var(--text-secondary)" }}>
                Cütlük Tezliyi $P(c, x)$ — Əsas Hovuz ($I_M$)
              </h3>
              {analysis.pairwiseBalance.length === 0 ? (
                <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>Hələ ortaq qiymətləndirilmiş əsas şəkil yoxdur.</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
                  {analysis.pairwiseBalance.map((p, idx) => (
                    <div key={idx} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", background: "var(--bg-muted)", padding: "6px 10px", borderRadius: 6, fontSize: 12 }}>
                      <span style={{ color: "var(--text-primary)", fontWeight: 500 }}>{p.label}</span>
                      <span style={{ fontWeight: 700, color: "var(--text-secondary)" }}>{p.count}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 50-Image Per-Image Allocation & 4th-Clinician Verification Matrix */}
      {analysis && (
        <div className="soft-card" style={{ padding: 24, marginBottom: 28 }}>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 12, marginBottom: 16 }}>
            <div>
              <h2 style={{ fontSize: 18, fontWeight: 800, margin: 0, color: "var(--text-primary)" }}>
                Bütün 50 Şəkil üzrə Annotasiya Matrisi və 4-cü Həkim Bloklama Cədvəli
              </h2>
              <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 4 }}>
                Hər bir şəkli hansı həkimlərin qiymətləndirdiyi və əsas hovuz şəkillərinin (#11–#50) 3 rəydən sonra 4-cü həkimə bağlandığı burada əks olunur.
              </div>
            </div>

            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {[
                { key: "ALL" as const, label: "Hamısı (50)" },
                { key: 0 as const, label: "I0 Common (#1-#10)" },
                { key: 1 as const, label: "Batch B1 (#11-#20)" },
                { key: 2 as const, label: "Batch B2 (#21-#30)" },
                { key: 3 as const, label: "Batch B3 (#31-#40)" },
                { key: 4 as const, label: "Batch B4 (#41-#50)" },
              ].map((tab) => (
                <button
                  key={String(tab.key)}
                  onClick={() => setSelectedBatchFilter(tab.key)}
                  style={{
                    padding: "6px 12px",
                    borderRadius: 8,
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    border: "1px solid var(--border)",
                    background: selectedBatchFilter === tab.key ? "var(--accent-blue)" : "var(--bg-muted)",
                    color: selectedBatchFilter === tab.key ? "#fff" : "var(--text-primary)",
                  }}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div style={{ overflowX: "auto", maxHeight: 540, overflowY: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
              <thead style={{ position: "sticky", top: 0, background: "var(--bg-surface)", zIndex: 2 }}>
                <tr style={{ borderBottom: "2px solid var(--border)", textAlign: "left", color: "var(--text-secondary)" }}>
                  <th style={{ padding: "10px 8px" }}>Şəkil</th>
                  <th style={{ padding: "10px 8px" }}>Hovuz / Batch</th>
                  <th style={{ padding: "10px 8px" }}>Rəy Sayı a(i)</th>
                  <th style={{ padding: "10px 8px" }}>4-cü Həkim Statusu</th>
                  <th style={{ padding: "10px 8px" }}>Qiymətləndirən Həkimlər (1-ci, 2-ci, 3-cü)</th>
                  <th style={{ padding: "10px 8px", textAlign: "right" }}>Baxış</th>
                </tr>
              </thead>
              <tbody>
                {filteredImages.map((img) => (
                  <tr key={img.examinationId} style={{ borderBottom: "1px solid var(--border)" }}>
                    <td style={{ padding: "11px 8px", fontWeight: 800, color: "var(--text-primary)" }}>
                      {img.imageLabel}
                      <span style={{ marginLeft: 6, fontSize: 11, color: "var(--text-secondary)", fontFamily: "IBM Plex Mono, monospace" }}>
                        ({img.fin})
                      </span>
                    </td>
                    <td style={{ padding: "11px 8px" }}>
                      <span
                        style={{
                          padding: "3px 8px",
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 700,
                          background: img.commonPool ? "var(--accent-blue-light)" : "var(--bg-muted)",
                          color: img.commonPool ? "var(--accent-blue)" : "var(--text-primary)",
                        }}
                      >
                        {img.batchLabel}
                      </span>
                    </td>
                    <td style={{ padding: "11px 8px", fontWeight: 800 }}>
                      {img.commonPool ? (
                        <span style={{ color: "var(--accent-blue)" }}>{img.annotationCount} həkim (Ortaq)</span>
                      ) : (
                        <span style={{ color: img.annotationCount === 3 ? "#10b981" : img.annotationCount > 3 ? "var(--accent-danger)" : "var(--text-primary)" }}>
                          {img.annotationCount} / 3
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "11px 8px" }}>
                      {img.commonPool ? (
                        <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>Kalibrasiya hovuzu (Hamı qiymətləndirir)</span>
                      ) : img.annotationCount > 3 ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "var(--accent-danger)", fontWeight: 800, fontSize: 12 }}>
                          <AlertTriangle size={14} /> Pozuntu ({img.annotationCount} rəy!)
                        </span>
                      ) : img.fourthClinicianBlocked ? (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 5,
                            background: "rgba(16, 185, 129, 0.14)",
                            color: "#10b981",
                            padding: "3px 10px",
                            borderRadius: 99,
                            fontSize: 11,
                            fontWeight: 800,
                          }}
                        >
                          <Lock size={12} /> 4-cü Həkimə Qapalı (Max 3/3 Tamamlanıb)
                        </span>
                      ) : (
                        <span style={{ fontSize: 12, color: "var(--accent-warning)", fontWeight: 600 }}>
                          Açıq ({3 - img.annotationCount - img.activeReservationsCount} boş slot)
                        </span>
                      )}
                    </td>
                    <td style={{ padding: "11px 8px" }}>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                        {img.annotators.length === 0 && img.activeReservedBy.length === 0 && (
                          <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>Hələ qiymətləndirilməyib</span>
                        )}
                        {img.annotators.map((ann, i) => (
                          <span
                            key={i}
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              padding: "3px 8px",
                              borderRadius: 6,
                              background: "var(--bg-muted)",
                              border: "1px solid var(--border)",
                              color: "var(--text-primary)",
                            }}
                          >
                            #{i + 1} {ann.doctorName} ({ann.level})
                          </span>
                        ))}
                        {img.activeReservedBy.map((resName, i) => (
                          <span
                            key={`res-${i}`}
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              padding: "3px 8px",
                              borderRadius: 6,
                              background: "rgba(245, 158, 11, 0.15)",
                              color: "var(--accent-warning)",
                            }}
                          >
                            ⏱ Rezerv: {resName}
                          </span>
                        ))}
                      </div>
                    </td>
                    <td style={{ padding: "11px 8px", textAlign: "right" }}>
                      <Link
                        to={`/patients/${img.patientId}/examinations/${img.examinationId}`}
                        style={{ color: "var(--accent-blue)", textDecoration: "none", fontWeight: 700, fontSize: 12 }}
                      >
                        Şəklə Bax →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Doctor Account Card */}
      <div className="soft-card" style={{ padding: 24, maxWidth: 500 }}>
        <h2 style={{ fontSize: 17, fontWeight: 800, marginBottom: 16, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 8 }}>
          <Plus size={19} />
          Yeni Həkim Hesabı Yarat (Create Doctor Account)
        </h2>
        <form onSubmit={handleCreateDoctor} style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Ad (First Name)</label>
              <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} type="text" style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 8, background: "var(--bg-muted)", color: "var(--text-primary)", boxSizing: "border-box" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Soyad (Last Name)</label>
              <input required value={lastName} onChange={(e) => setLastName(e.target.value)} type="text" style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 8, background: "var(--bg-muted)", color: "var(--text-primary)", boxSizing: "border-box" }} />
            </div>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Email</label>
              <input required value={email} onChange={(e) => setEmail(e.target.value)} type="email" style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 8, background: "var(--bg-muted)", color: "var(--text-primary)", boxSizing: "border-box" }} />
            </div>
            <div>
              <label style={{ display: "block", fontSize: 12, marginBottom: 4, fontWeight: 600 }}>Şifrə (Password)</label>
              <input required value={password} onChange={(e) => setPassword(e.target.value)} type="password" style={{ width: "100%", padding: "9px 12px", border: "1px solid var(--border)", borderRadius: 8, background: "var(--bg-muted)", color: "var(--text-primary)", boxSizing: "border-box" }} />
            </div>
          </div>
          {createMsg && (
            <div style={{ padding: 10, borderRadius: 6, fontSize: 13, background: createMsg.includes("success") ? "var(--accent-success)" : "var(--accent-danger)", color: "#fff" }}>
              {createMsg}
            </div>
          )}
          <button disabled={creating} type="submit" className="primary-btn" style={{ alignSelf: "flex-start", padding: "10px 20px", opacity: creating ? 0.7 : 1 }}>
            {creating ? "Yaradılır..." : "Hesab Yarat"}
          </button>
        </form>
      </div>

      {/* Doctor Individual Ratings Modal */}
      {selectedDoctor && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", zIndex: 9999, display: "flex", alignItems: "center", justifyContent: "center" }} onClick={() => setSelectedDoctor(null)}>
          <div style={{ background: "var(--bg-surface)", width: 620, maxWidth: "90%", maxHeight: "80vh", borderRadius: 12, display: "flex", flexDirection: "column", boxShadow: "0 10px 40px rgba(0,0,0,0.2)" }} onClick={(e) => e.stopPropagation()}>
            <div style={{ padding: "18px 24px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h2 style={{ margin: 0, fontSize: 17, color: "var(--text-primary)", display: "flex", alignItems: "center", gap: 10 }}>
                <Activity size={20} color="var(--accent-blue)" />
                {selectedDoctor.doctorName} — Qiymətləndirdiyi Şəkillər ({doctorRatings.length})
              </h2>
              <button onClick={() => setSelectedDoctor(null)} style={{ background: "transparent", border: "none", cursor: "pointer", color: "var(--text-secondary)" }}>
                <X size={20} />
              </button>
            </div>
            <div style={{ padding: 24, overflowY: "auto", flex: 1 }}>
              {loadingRatings ? (
                <div style={{ textAlign: "center", color: "var(--text-secondary)" }}>Yüklənir...</div>
              ) : doctorRatings.length === 0 ? (
                <div style={{ textAlign: "center", color: "var(--text-secondary)" }}>Hələ qiymətləndirmə yoxdur.</div>
              ) : (
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
                  <thead>
                    <tr style={{ borderBottom: "2px solid var(--border)", textAlign: "left" }}>
                      <th style={{ padding: "8px 0", color: "var(--text-secondary)" }}>Tarix</th>
                      <th style={{ padding: "8px 0", color: "var(--text-secondary)" }}>TI-RADS Nəticəsi</th>
                      <th style={{ padding: "8px 0", color: "var(--text-secondary)", textAlign: "right" }}>Keçid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {doctorRatings.map((rating, idx) => (
                      <tr key={idx} style={{ borderBottom: "1px solid var(--border)" }}>
                        <td style={{ padding: "10px 0", color: "var(--text-primary)" }}>
                          {new Date(rating.createdAt).toLocaleString()}
                        </td>
                        <td style={{ padding: "10px 0" }}>
                          <span style={{ background: "var(--accent-blue-light)", color: "var(--accent-blue)", padding: "2px 8px", borderRadius: 6, fontWeight: 700 }}>
                            {rating.level} ({rating.totalPoints} pt)
                          </span>
                        </td>
                        <td style={{ padding: "10px 0", textAlign: "right" }}>
                          <Link to={`/patients/${rating.patientId}/examinations/${rating.examinationId}`} style={{ color: "var(--accent-blue)", textDecoration: "none", fontWeight: 600 }}>
                            Şəklə Bax →
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
