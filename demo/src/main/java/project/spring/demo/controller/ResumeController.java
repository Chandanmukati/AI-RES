package project.spring.demo.controller;

import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import project.spring.demo.entity.Resume;
import project.spring.demo.security.UserDetailsImpl;
import project.spring.demo.service.ResumeService;

import java.util.List;

@RestController
@RequestMapping("/api/resumes")
@RequiredArgsConstructor
@CrossOrigin(origins = "*", maxAge = 3600)
public class ResumeController {

    private final ResumeService resumeService;

    @GetMapping
    public ResponseEntity<List<Resume>> getAllResumes(@AuthenticationPrincipal UserDetailsImpl userDetails) {
        List<Resume> resumes = resumeService.getUserResumes(userDetails.getId());
        return ResponseEntity.ok(resumes);
    }

    @PostMapping
    public ResponseEntity<Resume> createResume(
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestBody ResumeRequest request) {
        Resume resume = resumeService.createResume(userDetails.getId(), request.getTitle(), request.getContent(), request.getAtsScore(), request.getTemplate());
        return ResponseEntity.ok(resume);
    }

    @PutMapping("/{id}")
    public ResponseEntity<Resume> updateResume(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl userDetails,
            @RequestBody ResumeRequest request) {
        Resume resume = resumeService.updateResume(id, userDetails.getId(), request.getTitle(), request.getContent(), request.getAtsScore(), request.getTemplate());
        return ResponseEntity.ok(resume);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteResume(
            @PathVariable Long id,
            @AuthenticationPrincipal UserDetailsImpl userDetails) {
        resumeService.deleteResume(id, userDetails.getId());
        return ResponseEntity.ok().build();
    }

    @Data
    public static class ResumeRequest {
        private String title;
        private String content;
        private Integer atsScore;
        private String template;
    }
}
