import { api } from "./api";

export interface AdminStats {
    totalImages: number;
    pendingReview: number;
    completed: number;
}

export interface DoctorActivity {
    doctorId: string;
    doctorName: string;
    email: string;
    ratedCount: number;
}

export interface AdminDoctorRating {
    examinationId: string;
    patientId: string;
    totalPoints: number;
    level: string;
    createdAt: string;
}

export interface BatchAnalysis {
    batchIndex: number;
    batchLabel: string;
    commonPool: boolean;
    imageCount: number;
    completedImages: number;
    twoAnnotationImages: number;
    oneAnnotationImages: number;
    zeroAnnotationImages: number;
    activeReservations: number;
    totalAnnotations: number;
    targetAnnotations: number;
}

export interface ClinicianProgress {
    clinicianId: string;
    doctorName: string;
    email: string;
    commonPoolCompleted: number;
    mainPoolCompleted: number;
    totalCompleted: number;
    currentBatch: number;
    activeReservationLabel: string;
    expiredReservationsCount: number;
}

export interface CombinationStat {
    label: string;
    count: number;
}

export interface AnnotatorEntry {
    doctorId: string;
    doctorName: string;
    email: string;
    level: string;
    totalPoints: number;
    createdAt: string;
}

export interface ImageAllocationDetail {
    examinationId: string;
    patientId: string;
    imageNumber: number;
    imageLabel: string;
    fin: string;
    commonPool: boolean;
    batchIndex: number;
    batchLabel: string;
    status: string;
    annotationCount: number;
    maxAllowedAnnotations: number;
    activeReservationsCount: number;
    fourthClinicianBlocked: boolean;
    annotators: AnnotatorEntry[];
    activeReservedBy: string[];
}

export interface AllocationAnalysis {
    totalImages: number;
    commonPoolImages: number;
    mainPoolImages: number;
    totalAnnotations: number;
    commonPoolAnnotations: number;
    mainPoolAnnotations: number;
    mainPoolCompletedCount: number;
    activeReservationsCount: number;
    expiredReservationsCount: number;
    fourthClinicianViolations: number;
    duplicateClinicianViolations: number;
    commonPoolBypassViolations: number;
    overReservedViolations: number;
    allInvariantsSatisfied: boolean;
    batches: BatchAnalysis[];
    clinicians: ClinicianProgress[];
    pairwiseBalance: CombinationStat[];
    tripletBalance: CombinationStat[];
    images: ImageAllocationDetail[];
}

export interface FourthClinicianTestResult {
    passed: boolean;
    testedExaminationId: string;
    testedImageLabel: string;
    batchIndex: number;
    currentAnnotationCount: number;
    existingThreeClinicians: string[];
    fourthClinicianName: string;
    fourthClinicianEmail: string;
    excludedFromAllocatorQueue: boolean;
    queueCheckDetail: string;
    directSubmissionBlocked: boolean;
    submissionBlockMessage: string;
    totalMainImagesChecked: number;
    imagesExceedingThreeAnnotations: number;
    summaryMessage: string;
    verifiedAt: string;
}

export const adminService = {
    getStats(): Promise<AdminStats> {
        return api.get<AdminStats>("/admin/dashboard/stats");
    },
    getDoctorActivity(): Promise<DoctorActivity[]> {
        return api.get<DoctorActivity[]>("/admin/dashboard/doctor-activity");
    },
    getDoctorRatings(doctorId: string): Promise<AdminDoctorRating[]> {
        return api.get<AdminDoctorRating[]>(`/admin/dashboard/doctor-activity/${doctorId}/ratings`);
    },
    getAllocationAnalysis(): Promise<AllocationAnalysis> {
        return api.get<AllocationAnalysis>(`/admin/dashboard/allocation-analysis?_t=${Date.now()}`);
    },
    verifyFourthClinician(): Promise<FourthClinicianTestResult> {
        return api.post<FourthClinicianTestResult>("/admin/dashboard/verify-fourth-clinician");
    },
    runFullSimulation(): Promise<AllocationAnalysis> {
        return api.post<AllocationAnalysis>("/admin/dashboard/run-simulation");
    },
    resetQueue(): Promise<AllocationAnalysis> {
        return api.post<AllocationAnalysis>("/admin/dashboard/reset-queue");
    }
};
