package com.thyroai.admin.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.UUID;

@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class FourthClinicianTestResultDTO {
    private boolean passed;
    private UUID testedExaminationId;
    private String testedImageLabel;
    private int batchIndex;
    private int currentAnnotationCount;
    private List<String> existingThreeClinicians;
    private String fourthClinicianName;
    private String fourthClinicianEmail;

    private boolean excludedFromAllocatorQueue;
    private String queueCheckDetail;

    private boolean directSubmissionBlocked;
    private String submissionBlockMessage;

    private int totalMainImagesChecked;
    private int imagesExceedingThreeAnnotations;
    private String summaryMessage;
    private String verifiedAt;
}
