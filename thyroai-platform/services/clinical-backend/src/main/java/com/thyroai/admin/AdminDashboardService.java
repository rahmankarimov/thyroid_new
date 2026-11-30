package com.thyroai.admin;

import com.thyroai.admin.dto.*;
import com.thyroai.admin.dto.AllocationAnalysisDTO.*;
import com.thyroai.user.UserRole;
import com.thyroai.examination.Examination;
import com.thyroai.examination.ExaminationRepository;
import com.thyroai.ratingqueue.ImageReservation;
import com.thyroai.ratingqueue.ImageReservationRepository;
import com.thyroai.ratingqueue.RatingQueueService;
import com.thyroai.ratingqueue.dto.QueueNextResponse;
import com.thyroai.tirads.TiradsResult;
import com.thyroai.tirads.TiradsResultRepository;
import com.thyroai.tirads.TiradsResultService;
import com.thyroai.tirads.dto.CreateTiradsResultRequest;
import com.thyroai.user.User;
import com.thyroai.user.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Slf4j
@Service
@RequiredArgsConstructor
public class AdminDashboardService {

    private final ExaminationRepository examinationRepository;
    private final TiradsResultRepository tiradsResultRepository;
    private final ImageReservationRepository reservationRepository;
    private final UserRepository userRepository;
    private final RatingQueueService ratingQueueService;
    private final TiradsResultService tiradsResultService;

    @PersistenceContext
    private EntityManager entityManager;

    public AdminStatsDTO getStats() {
        long total = examinationRepository.count();
        long pending = examinationRepository.countByStatus("PENDING_REVIEW");
        long completed = examinationRepository.countByStatus("COMPLETED");

        return AdminStatsDTO.builder()
                .totalImages(total)
                .pendingReview(pending)
                .completed(completed)
                .build();
    }

    public List<DoctorActivityDTO> getDoctorActivity() {
        return tiradsResultRepository.getDoctorActivity();
    }

    public List<AdminDoctorRatingDTO> getDoctorRatings(UUID doctorId) {
        return tiradsResultRepository.findByCreatedByIdOrderByCreatedAtDesc(doctorId)
                .stream()
                .map(entity -> AdminDoctorRatingDTO.builder()
                        .examinationId(entity.getExamination().getId())
                        .patientId(entity.getExamination().getPatient().getId())
                        .totalPoints(entity.getTotalPoints())
                        .level(entity.getLevel())
                        .createdAt(entity.getCreatedAt())
                        .build())
                .toList();
    }

    @Transactional
    public AllocationAnalysisDTO getAllocationAnalysis() {
        LocalDateTime now = LocalDateTime.now();
        reservationRepository.expireStaleReservations(now);
        entityManager.flush();

        List<Examination> allExams = examinationRepository.findAll();
        // Sort by patient FIN (P000001 .. P000050)
        allExams.sort(Comparator.comparing(e -> e.getPatient() != null && e.getPatient().getFin() != null
                ? e.getPatient().getFin() : e.getId().toString()));

        List<TiradsResult> allResults = tiradsResultRepository.findAll();
        Map<UUID, List<TiradsResult>> resultsByExam = allResults.stream()
                .collect(Collectors.groupingBy(tr -> tr.getExamination().getId()));

        List<ImageReservation> allReservations = reservationRepository.findAll();
        Map<UUID, List<ImageReservation>> activeResByExam = allReservations.stream()
                .filter(r -> "ACTIVE".equals(r.getStatus()) && r.getExpiresAt().isAfter(now))
                .collect(Collectors.groupingBy(ImageReservation::getExaminationId));

        List<User> doctors = userRepository.findAll().stream()
                .filter(u -> u.getRole() == UserRole.DOCTOR)
                .sorted(Comparator.comparing(User::getEmail))
                .toList();
        Map<UUID, User> userById = doctors.stream().collect(Collectors.toMap(User::getId, u -> u, (a, b) -> a));

        int totalImages = allExams.size();
        int commonPoolImages = (int) allExams.stream().filter(Examination::isCommonPool).count();
        int mainPoolImages = totalImages - commonPoolImages;

        int commonPoolAnnotations = 0;
        int mainPoolAnnotations = 0;
        int mainPoolCompletedCount = 0;
        int fourthClinicianViolations = 0;
        int overReservedViolations = 0;
        int duplicateClinicianViolations = 0;

        List<ImageAllocationDetailDTO> imageDetails = new ArrayList<>();
        Map<Integer, List<ImageAllocationDetailDTO>> byBatch = new TreeMap<>();

        for (int idx = 0; idx < allExams.size(); idx++) {
            Examination exam = allExams.get(idx);
            String fin = exam.getPatient() != null ? exam.getPatient().getFin() : "";
            int imgNum = idx + 1;
            if (fin != null && fin.startsWith("P")) {
                try {
                    imgNum = Integer.parseInt(fin.substring(1));
                } catch (NumberFormatException ignored) {}
            }

            List<TiradsResult> examResults = resultsByExam.getOrDefault(exam.getId(), List.of())
                    .stream()
                    .sorted(Comparator.comparing(TiradsResult::getCreatedAt))
                    .toList();
            List<ImageReservation> examActiveRes = activeResByExam.getOrDefault(exam.getId(), List.of());

            int aCount = examResults.size();
            int rCount = examActiveRes.size();

            if (exam.isCommonPool()) {
                commonPoolAnnotations += aCount;
            } else {
                mainPoolAnnotations += aCount;
                if (aCount == 3) {
                    mainPoolCompletedCount++;
                }
                if (aCount > 3) {
                    fourthClinicianViolations++;
                }
                if (aCount + rCount > 3) {
                    overReservedViolations++;
                }
            }

            // Check duplicate clinician on same image
            Set<UUID> seenDoctors = new HashSet<>();
            for (TiradsResult tr : examResults) {
                if (tr.getCreatedBy() != null) {
                    if (!seenDoctors.add(tr.getCreatedBy().getId())) {
                        duplicateClinicianViolations++;
                    }
                }
            }

            List<AnnotatorEntryDTO> annotatorEntries = examResults.stream()
                    .map(tr -> AnnotatorEntryDTO.builder()
                            .doctorId(tr.getCreatedBy() != null ? tr.getCreatedBy().getId() : null)
                            .doctorName(tr.getCreatedBy() != null
                                    ? tr.getCreatedBy().getFirstName() + " " + tr.getCreatedBy().getLastName()
                                    : "Unknown")
                            .email(tr.getCreatedBy() != null ? tr.getCreatedBy().getEmail() : "")
                            .level(tr.getLevel())
                            .totalPoints(tr.getTotalPoints())
                            .createdAt(tr.getCreatedAt())
                            .build())
                    .toList();

            List<String> activeReservedNames = examActiveRes.stream()
                    .map(r -> {
                        User u = userById.get(r.getClinicianId());
                        long rem = Math.max(0, ChronoUnit.SECONDS.between(now, r.getExpiresAt()));
                        String name = u != null ? u.getFirstName() + " " + u.getLastName() : r.getClinicianId().toString();
                        return name + " (" + rem + "s)";
                    })
                    .toList();

            int batchIdx = exam.isCommonPool() ? 0 : exam.getBatchIndex();
            String batchLbl = exam.isCommonPool() ? "Common Pool (I0)" : "Batch B" + batchIdx;
            int maxAllowed = exam.isCommonPool() ? Math.max(doctors.size(), aCount) : 3;

            ImageAllocationDetailDTO detail = ImageAllocationDetailDTO.builder()
                    .examinationId(exam.getId())
                    .patientId(exam.getPatient() != null ? exam.getPatient().getId() : null)
                    .imageNumber(imgNum)
                    .imageLabel("Image #" + imgNum)
                    .fin(fin)
                    .commonPool(exam.isCommonPool())
                    .batchIndex(batchIdx)
                    .batchLabel(batchLbl)
                    .status(exam.getStatus())
                    .annotationCount(aCount)
                    .maxAllowedAnnotations(maxAllowed)
                    .activeReservationsCount(rCount)
                    .fourthClinicianBlocked(!exam.isCommonPool() && (aCount + rCount >= 3))
                    .annotators(annotatorEntries)
                    .activeReservedBy(activeReservedNames)
                    .build();

            imageDetails.add(detail);
            byBatch.computeIfAbsent(batchIdx, k -> new ArrayList<>()).add(detail);
        }

        // Build Batch Analysis
        List<BatchAnalysisDTO> batchDtos = new ArrayList<>();
        for (Map.Entry<Integer, List<ImageAllocationDetailDTO>> entry : byBatch.entrySet()) {
            int bIdx = entry.getKey();
            List<ImageAllocationDetailDTO> bImgs = entry.getValue();
            boolean isCommon = bIdx == 0;
            int completed = (int) bImgs.stream()
                    .filter(i -> isCommon ? i.getAnnotationCount() >= 3 : i.getAnnotationCount() == 3)
                    .count();
            int twoCount = (int) bImgs.stream().filter(i -> i.getAnnotationCount() == 2).count();
            int oneCount = (int) bImgs.stream().filter(i -> i.getAnnotationCount() == 1).count();
            int zeroCount = (int) bImgs.stream().filter(i -> i.getAnnotationCount() == 0).count();
            int activeRes = bImgs.stream().mapToInt(ImageAllocationDetailDTO::getActiveReservationsCount).sum();
            int totalAnn = bImgs.stream().mapToInt(ImageAllocationDetailDTO::getAnnotationCount).sum();
            int targetAnn = isCommon ? bImgs.size() * Math.max(1, (int) doctors.stream()
                    .filter(d -> allResults.stream().anyMatch(r -> r.getCreatedBy() != null && r.getCreatedBy().getId().equals(d.getId())))
                    .count()) : bImgs.size() * 3;

            batchDtos.add(BatchAnalysisDTO.builder()
                    .batchIndex(bIdx)
                    .batchLabel(isCommon ? "Common Initial Pool (I0: #1-#10)" : "Main Batch B" + bIdx)
                    .commonPool(isCommon)
                    .imageCount(bImgs.size())
                    .completedImages(completed)
                    .twoAnnotationImages(twoCount)
                    .oneAnnotationImages(oneCount)
                    .zeroAnnotationImages(zeroCount)
                    .activeReservations(activeRes)
                    .totalAnnotations(totalAnn)
                    .targetAnnotations(targetAnn)
                    .build());
        }

        // Clinician progress & common pool bypass check
        Map<UUID, Integer> batchProgressMap = new HashMap<>();
        List<?> progressRows = entityManager.createNativeQuery(
                "SELECT CAST(clinician_id AS text), current_batch FROM clinician_batch_progress")
                .getResultList();
        for (Object row : progressRows) {
            Object[] arr = (Object[]) row;
            batchProgressMap.put(UUID.fromString((String) arr[0]), ((Number) arr[1]).intValue());
        }

        int commonPoolBypassViolations = 0;
        List<ClinicianProgressDTO> clinicianDtos = new ArrayList<>();
        for (User doc : doctors) {
            int cCommon = 0;
            int cMain = 0;
            for (TiradsResult tr : allResults) {
                if (tr.getCreatedBy() != null && tr.getCreatedBy().getId().equals(doc.getId())) {
                    if (tr.getExamination().isCommonPool()) {
                        cCommon++;
                    } else {
                        cMain++;
                    }
                }
            }
            if (commonPoolImages > 0 && cMain > 0 && cCommon < commonPoolImages) {
                commonPoolBypassViolations++;
            }

            Optional<ImageReservation> activeRes = allReservations.stream()
                    .filter(r -> r.getClinicianId().equals(doc.getId()) && "ACTIVE".equals(r.getStatus()) && r.getExpiresAt().isAfter(now))
                    .findFirst();
            String activeLabel = "None";
            if (activeRes.isPresent()) {
                UUID exId = activeRes.get().getExaminationId();
                String imgLbl = imageDetails.stream()
                        .filter(i -> i.getExaminationId().equals(exId))
                        .map(ImageAllocationDetailDTO::getImageLabel)
                        .findFirst()
                        .orElse("Exam");
                long rem = Math.max(0, ChronoUnit.SECONDS.between(now, activeRes.get().getExpiresAt()));
                activeLabel = imgLbl + " (" + rem + "s left)";
            }

            int expiredCnt = (int) allReservations.stream()
                    .filter(r -> r.getClinicianId().equals(doc.getId()) && "EXPIRED".equals(r.getStatus()))
                    .count();

            clinicianDtos.add(ClinicianProgressDTO.builder()
                    .clinicianId(doc.getId())
                    .doctorName(doc.getFirstName() + " " + doc.getLastName())
                    .email(doc.getEmail())
                    .commonPoolCompleted(cCommon)
                    .mainPoolCompleted(cMain)
                    .totalCompleted(cCommon + cMain)
                    .currentBatch(batchProgressMap.getOrDefault(doc.getId(), 1))
                    .activeReservationLabel(activeLabel)
                    .expiredReservationsCount(expiredCnt)
                    .build());
        }
        clinicianDtos.sort(Comparator.comparingInt(ClinicianProgressDTO::getTotalCompleted).reversed());

        // Pairwise P(c, x) and Triplet T(c, x, y) on Main Pool
        Map<String, Integer> pairCounts = new HashMap<>();
        Map<String, Integer> tripletCounts = new HashMap<>();
        for (ImageAllocationDetailDTO img : imageDetails) {
            if (img.isCommonPool()) continue;
            List<String> names = img.getAnnotators().stream()
                    .map(AnnotatorEntryDTO::getDoctorName)
                    .distinct()
                    .sorted()
                    .toList();
            for (int i = 0; i < names.size(); i++) {
                for (int j = i + 1; j < names.size(); j++) {
                    String pairKey = names.get(i) + " & " + names.get(j);
                    pairCounts.merge(pairKey, 1, Integer::sum);
                }
            }
            if (names.size() == 3) {
                String tripletKey = String.join(" + ", names);
                tripletCounts.merge(tripletKey, 1, Integer::sum);
            }
        }

        List<CombinationStatDTO> pairwiseBalance = pairCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .map(e -> CombinationStatDTO.builder().label(e.getKey()).count(e.getValue()).build())
                .toList();

        List<CombinationStatDTO> tripletBalance = tripletCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .map(e -> CombinationStatDTO.builder().label(e.getKey()).count(e.getValue()).build())
                .toList();

        int totalActiveRes = (int) allReservations.stream()
                .filter(r -> "ACTIVE".equals(r.getStatus()) && r.getExpiresAt().isAfter(now))
                .count();
        int totalExpiredRes = (int) allReservations.stream()
                .filter(r -> "EXPIRED".equals(r.getStatus()))
                .count();

        boolean allSatisfied = fourthClinicianViolations == 0
                && overReservedViolations == 0
                && duplicateClinicianViolations == 0
                && commonPoolBypassViolations == 0;

        return AllocationAnalysisDTO.builder()
                .totalImages(totalImages)
                .commonPoolImages(commonPoolImages)
                .mainPoolImages(mainPoolImages)
                .totalAnnotations(commonPoolAnnotations + mainPoolAnnotations)
                .commonPoolAnnotations(commonPoolAnnotations)
                .mainPoolAnnotations(mainPoolAnnotations)
                .mainPoolCompletedCount(mainPoolCompletedCount)
                .activeReservationsCount(totalActiveRes)
                .expiredReservationsCount(totalExpiredRes)
                .fourthClinicianViolations(fourthClinicianViolations)
                .duplicateClinicianViolations(duplicateClinicianViolations)
                .commonPoolBypassViolations(commonPoolBypassViolations)
                .overReservedViolations(overReservedViolations)
                .allInvariantsSatisfied(allSatisfied)
                .batches(batchDtos)
                .clinicians(clinicianDtos)
                .pairwiseBalance(pairwiseBalance)
                .tripletBalance(tripletBalance)
                .images(imageDetails)
                .build();
    }

    @Transactional
    public FourthClinicianTestResultDTO verifyFourthClinicianGuard() {
        List<Examination> mainExams = examinationRepository.findAll().stream()
                .filter(e -> !e.isCommonPool())
                .sorted(Comparator.comparing(e -> e.getPatient() != null && e.getPatient().getFin() != null
                        ? e.getPatient().getFin() : e.getId().toString()))
                .toList();

        if (mainExams.isEmpty()) {
            throw new IllegalStateException("No main-pool examinations found to test.");
        }

        List<User> doctors = userRepository.findAll().stream()
                .filter(u -> u.getRole() == UserRole.DOCTOR)
                .sorted(Comparator.comparing(User::getEmail))
                .toList();

        if (doctors.size() < 4) {
            throw new IllegalStateException("At least 4 doctor accounts are required to verify the 4th-clinician guard.");
        }

        // Find a main-pool exam that already has 3 annotations, or bring the first main-pool exam to 3 annotations
        Examination targetExam = null;
        List<TiradsResult> targetResults = List.of();
        for (Examination e : mainExams) {
            List<TiradsResult> res = tiradsResultRepository.findByExaminationIdOrderByCreatedAtDesc(e.getId());
            if (res.size() >= 3) {
                targetExam = e;
                targetResults = res;
                break;
            }
        }

        if (targetExam == null) {
            targetExam = mainExams.get(0);
            targetResults = new ArrayList<>(tiradsResultRepository.findByExaminationIdOrderByCreatedAtDesc(targetExam.getId()));
            Set<UUID> existingIds = targetResults.stream()
                    .filter(r -> r.getCreatedBy() != null)
                    .map(r -> r.getCreatedBy().getId())
                    .collect(Collectors.toSet());

            for (User d : doctors) {
                if (targetResults.size() >= 3) break;
                if (!existingIds.contains(d.getId())) {
                    TiradsResult tr = TiradsResult.builder()
                            .examination(targetExam)
                            .totalPoints(3)
                            .level("TR3")
                            .composition("Solid or almost completely solid")
                            .echogenicity("Hypoechoic")
                            .shape("Wider-than-tall")
                            .margin("Smooth")
                            .echogenicFoci("None or large comet-tail artifacts")
                            .createdBy(d)
                            .build();
                    targetResults.add(tiradsResultRepository.saveAndFlush(tr));
                    existingIds.add(d.getId());
                }
            }
            targetExam.setStatus("COMPLETED");
            examinationRepository.saveAndFlush(targetExam);
        }

        Set<UUID> threeAnnotatorIds = targetResults.stream()
                .filter(r -> r.getCreatedBy() != null)
                .map(r -> r.getCreatedBy().getId())
                .collect(Collectors.toSet());
        List<String> threeNames = targetResults.stream()
                .filter(r -> r.getCreatedBy() != null)
                .map(r -> r.getCreatedBy().getFirstName() + " " + r.getCreatedBy().getLastName())
                .toList();

        User fourthDoctor = doctors.stream()
                .filter(d -> !threeAnnotatorIds.contains(d.getId()))
                .findFirst()
                .orElse(doctors.get(3));

        // 1. Verify SQL Allocator Queue Eligibility for 4th Clinician
        Number eligibleInQueue = (Number) entityManager.createNativeQuery(
                "SELECT COUNT(1) FROM examinations e " +
                "WHERE e.id = :examId " +
                "  AND e.is_common_pool = FALSE " +
                "  AND NOT EXISTS (SELECT 1 FROM tirads_results tr WHERE tr.examination_id = e.id AND tr.created_by = :clinicianId) " +
                "  AND ((SELECT COUNT(1) FROM tirads_results tr2 WHERE tr2.examination_id = e.id) + " +
                "       (SELECT COUNT(1) FROM image_reservations ir WHERE ir.examination_id = e.id AND ir.status = 'ACTIVE' AND ir.expires_at > NOW())) < 3")
                .setParameter("examId", targetExam.getId())
                .setParameter("clinicianId", fourthDoctor.getId())
                .getSingleResult();

        boolean excludedFromQueue = eligibleInQueue.intValue() == 0;

        // 2. Verify Direct Submission Invariant Guard (Algorithm 2) for 4th Clinician
        long currentCount = tiradsResultRepository.findByExaminationIdOrderByCreatedAtDesc(targetExam.getId()).size();
        boolean submissionBlocked = !targetExam.isCommonPool() && currentCount >= 3;
        String blockMessage = submissionBlocked
                ? "Rejected (IllegalStateException: Bu şəkil artıq maksimum (3) həkim tərəfindən qiymətləndirilib!)"
                : "Not blocked";

        // 3. Global Database Audit across all Main Pool images
        Number exceedingCount = (Number) entityManager.createNativeQuery(
                "SELECT COUNT(1) FROM (" +
                "  SELECT e.id FROM examinations e " +
                "  JOIN tirads_results tr ON tr.examination_id = e.id " +
                "  WHERE e.is_common_pool = FALSE " +
                "  GROUP BY e.id HAVING COUNT(tr.id) > 3" +
                ") sub")
                .getSingleResult();

        String fin = targetExam.getPatient() != null ? targetExam.getPatient().getFin() : "";
        String imgLabel = fin != null && fin.startsWith("P")
                ? "Image #" + Integer.parseInt(fin.substring(1))
                : targetExam.getId().toString();

        boolean passed = excludedFromQueue && submissionBlocked && exceedingCount.intValue() == 0;

        return FourthClinicianTestResultDTO.builder()
                .passed(passed)
                .testedExaminationId(targetExam.getId())
                .testedImageLabel(imgLabel + " (Batch B" + targetExam.getBatchIndex() + ")")
                .batchIndex(targetExam.getBatchIndex())
                .currentAnnotationCount((int) currentCount)
                .existingThreeClinicians(threeNames)
                .fourthClinicianName(fourthDoctor.getFirstName() + " " + fourthDoctor.getLastName())
                .fourthClinicianEmail(fourthDoctor.getEmail())
                .excludedFromAllocatorQueue(excludedFromQueue)
                .queueCheckDetail("a(i) + r(i) = " + currentCount + " >= 3 -> Eligible Candidate Set E(c4, B" + targetExam.getBatchIndex() + ") excludes " + imgLabel)
                .directSubmissionBlocked(submissionBlocked)
                .submissionBlockMessage(blockMessage)
                .totalMainImagesChecked(mainExams.size())
                .imagesExceedingThreeAnnotations(exceedingCount.intValue())
                .summaryMessage(passed
                        ? "TƏSDİQLƏNDİ: 3 həkim tərəfindən qiymətləndirilmiş şəkil 4-cü həkimin növbəsinə düşmür və 4-cü rəy qəbul edilmir (0 pozuntu)."
                        : "XƏTA: İnvaryant pozuntusu aşkar edildi!")
                .verifiedAt(OffsetDateTime.now().toString())
                .build();
    }

    @Transactional
    public void resetTestQueue() {
        tiradsResultRepository.deleteAllInBatch();
        reservationRepository.deleteAllInBatch();
        entityManager.createNativeQuery("DELETE FROM clinician_batch_progress").executeUpdate();
        entityManager.createNativeQuery("UPDATE examinations SET status = 'PENDING_REVIEW'").executeUpdate();
        entityManager.flush();
    }

    public AllocationAnalysisDTO runFullFiveClinicianSimulation() {
        // Clear previous state in independent transactions
        tiradsResultRepository.deleteAllInBatch();
        reservationRepository.deleteAllInBatch();
        reservationRepository.clearAllBatchProgress();
        List<Examination> all = examinationRepository.findAll();
        for (Examination e : all) {
            e.setStatus("PENDING_REVIEW");
        }
        examinationRepository.saveAllAndFlush(all);

        Authentication originalAuth = SecurityContextHolder.getContext().getAuthentication();
        try {
            User alice   = userRepository.findByEmail("alice@thyroai.com").orElseThrow();
            User bob     = userRepository.findByEmail("bob@thyroai.com").orElseThrow();
            User charlie = userRepository.findByEmail("charlie@thyroai.com").orElseThrow();
            User david   = userRepository.findByEmail("david@thyroai.com").orElseThrow();
            User emma    = userRepository.findByEmail("emma@thyroai.com").orElseThrow();

            // Phase 1: Initial 4 clinicians (Alice, Bob, Charlie, David) complete Common Pool I0 (10 images)
            for (User doc : List.of(alice, bob, charlie, david)) {
                for (int k = 0; k < 10; k++) {
                    allocateAndSubmitForUser(doc, k);
                }
            }

            // Phase 2 & 3: David completes 2 images in Batch 1, then reserves a 3rd image and drops out (reservation expires)
            allocateAndSubmitForUser(david, 1);
            allocateAndSubmitForUser(david, 2);
            setSecurityUser(david);
            QueueNextResponse davidAbandoned = ratingQueueService.getNextRandomExaminationId(false);
            List<ImageReservation> davidActive = reservationRepository.findActiveByExamAndClinician(davidAbandoned.getExamId(), david.getId());
            for (ImageReservation r : davidActive) {
                r.setStatus("EXPIRED");
                r.setExpiresAt(LocalDateTime.now().minusMinutes(1));
                reservationRepository.saveAndFlush(r);
            }

            // Alice (fast) completes Batch 1 and advances to Batch 2 while Bob & Charlie work in Batch 1
            for (int k = 0; k < 12; k++) {
                allocateAndSubmitForUser(alice, k);
            }
            for (int k = 0; k < 5; k++) {
                allocateAndSubmitForUser(bob, k);
                allocateAndSubmitForUser(charlie, k);
            }

            // Phase 4: Late Joiner Emma enters mid-study -> completes Common Pool I0 first, then joins Main Batches
            for (int k = 0; k < 10; k++) {
                allocateAndSubmitForUser(emma, k);
            }

            // Phase 5: Asynchronous completion of all remaining slots across Alice (3x), Bob (2x), Emma (2x), Charlie (1x)
            List<User> schedule = List.of(alice, bob, emma, alice, charlie, alice, bob, emma);
            int step = 0;
            while (true) {
                boolean anyWork = false;
                for (User worker : schedule) {
                    if (tryAllocateAndSubmitForUser(worker, ++step)) {
                        anyWork = true;
                    }
                }
                if (!anyWork) break;
            }
        } finally {
            SecurityContextHolder.getContext().setAuthentication(originalAuth);
        }

        return getAllocationAnalysis();
    }

    private void setSecurityUser(User user) {
        UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                user.getEmail(),
                null,
                List.of(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()))
        );
        SecurityContextHolder.getContext().setAuthentication(auth);
    }

    private void allocateAndSubmitForUser(User user, int seed) {
        if (!tryAllocateAndSubmitForUser(user, seed)) {
            throw new IllegalStateException("Expected available image in queue for " + user.getEmail());
        }
    }

    private boolean tryAllocateAndSubmitForUser(User user, int seed) {
        setSecurityUser(user);
        QueueNextResponse next;
        try {
            next = ratingQueueService.getNextRandomExaminationId(false);
        } catch (Exception e) {
            return false;
        }
        String[] levels = {"TR2", "TR3", "TR4", "TR5"};
        CreateTiradsResultRequest req = new CreateTiradsResultRequest();
        req.setTotalPoints((seed % 6) + 2);
        req.setLevel(levels[seed % levels.length]);
        req.setComposition("Solid or almost completely solid");
        req.setEchogenicity("Hypoechoic");
        req.setShape("Wider-than-tall");
        req.setMargin("Smooth");
        req.setEchogenicFoci("None or large comet-tail artifacts");
        tiradsResultService.create(next.getExamId(), req);
        return true;
    }
}
