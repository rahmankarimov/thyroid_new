package com.thyroai.admin;

import com.thyroai.admin.dto.*;
import com.thyroai.common.ApiResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin/dashboard")
@RequiredArgsConstructor
public class AdminDashboardController {

    private final AdminDashboardService service;

    @GetMapping("/stats")
    public ResponseEntity<ApiResponse<AdminStatsDTO>> getStats() {
        return ResponseEntity.ok(ApiResponse.ok(service.getStats()));
    }

    @GetMapping("/doctor-activity")
    public ResponseEntity<ApiResponse<List<DoctorActivityDTO>>> getDoctorActivity() {
        return ResponseEntity.ok(ApiResponse.ok(service.getDoctorActivity()));
    }

    @GetMapping("/doctor-activity/{doctorId}/ratings")
    public ResponseEntity<ApiResponse<List<AdminDoctorRatingDTO>>> getDoctorRatings(@PathVariable UUID doctorId) {
        return ResponseEntity.ok(ApiResponse.ok(service.getDoctorRatings(doctorId)));
    }

    @GetMapping("/allocation-analysis")
    public ResponseEntity<ApiResponse<AllocationAnalysisDTO>> getAllocationAnalysis() {
        return ResponseEntity.ok(ApiResponse.ok(service.getAllocationAnalysis()));
    }

    @PostMapping("/verify-fourth-clinician")
    public ResponseEntity<ApiResponse<FourthClinicianTestResultDTO>> verifyFourthClinician() {
        return ResponseEntity.ok(ApiResponse.ok(service.verifyFourthClinicianGuard()));
    }

    @PostMapping("/run-simulation")
    public ResponseEntity<ApiResponse<AllocationAnalysisDTO>> runFullSimulation() {
        service.runFullFiveClinicianSimulation();
        return ResponseEntity.ok(ApiResponse.ok(service.getAllocationAnalysis()));
    }

    @PostMapping("/reset-queue")
    public ResponseEntity<ApiResponse<AllocationAnalysisDTO>> resetTestQueue() {
        service.resetTestQueue();
        return ResponseEntity.ok(ApiResponse.ok(service.getAllocationAnalysis()));
    }
}
