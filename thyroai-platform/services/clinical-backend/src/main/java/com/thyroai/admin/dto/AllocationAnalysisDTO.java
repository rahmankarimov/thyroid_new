package com.thyroai.admin.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class AllocationAnalysisDTO {
    private int totalImages;
    private int commonPoolImages;
    private int mainPoolImages;
    private int totalAnnotations;
    private int commonPoolAnnotations;
    private int mainPoolAnnotations;
    private int mainPoolCompletedCount;
    private int activeReservationsCount;
    private int expiredReservationsCount;

    // Mathematical Invariant Checks
    private int fourthClinicianViolations;
    private int duplicateClinicianViolations;
    private int commonPoolBypassViolations;
    private int overReservedViolations;
    private boolean allInvariantsSatisfied;

    private List<BatchAnalysisDTO> batches;
    private List<ClinicianProgressDTO> clinicians;
    private List<CombinationStatDTO> pairwiseBalance;
    private List<CombinationStatDTO> tripletBalance;
    private List<ImageAllocationDetailDTO> images;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class BatchAnalysisDTO {
        private int batchIndex;
        private String batchLabel;
        private boolean commonPool;
        private int imageCount;
        private int completedImages;
        private int twoAnnotationImages;
        private int oneAnnotationImages;
        private int zeroAnnotationImages;
        private int activeReservations;
        private int totalAnnotations;
        private int targetAnnotations;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ClinicianProgressDTO {
        private UUID clinicianId;
        private String doctorName;
        private String email;
        private int commonPoolCompleted;
        private int mainPoolCompleted;
        private int totalCompleted;
        private int currentBatch;
        private String activeReservationLabel;
        private int expiredReservationsCount;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class CombinationStatDTO {
        private String label;
        private int count;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class ImageAllocationDetailDTO {
        private UUID examinationId;
        private UUID patientId;
        private int imageNumber;
        private String imageLabel;
        private String fin;
        private boolean commonPool;
        private int batchIndex;
        private String batchLabel;
        private String status;
        private int annotationCount;
        private int maxAllowedAnnotations;
        private int activeReservationsCount;
        private boolean fourthClinicianBlocked;
        private List<AnnotatorEntryDTO> annotators;
        private List<String> activeReservedBy;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class AnnotatorEntryDTO {
        private UUID doctorId;
        private String doctorName;
        private String email;
        private String level;
        private int totalPoints;
        private OffsetDateTime createdAt;
    }
}
