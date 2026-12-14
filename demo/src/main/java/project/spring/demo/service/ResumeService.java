package project.spring.demo.service;

import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import project.spring.demo.entity.Resume;
import project.spring.demo.entity.User;
import project.spring.demo.repository.ResumeRepository;
import project.spring.demo.repository.UserRepository;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ResumeService {
    
    private final ResumeRepository resumeRepository;
    private final UserRepository userRepository;

    @Transactional(readOnly = true)
    public List<Resume> getUserResumes(Long userId) {
        return resumeRepository.findByUserIdOrderByUpdatedAtDesc(userId);
    }

    @Transactional
    public Resume createResume(Long userId, String title, String content, Integer atsScore, String template) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new RuntimeException("User not found"));

        Resume resume = Resume.builder()
                .user(user)
                .title(title)
                .content(content)
                .atsScore(atsScore)
                .template(template != null ? template : "classic")
                .build();

        return resumeRepository.save(resume);
    }

    @Transactional
    public Resume updateResume(Long id, Long userId, String title, String content, Integer atsScore, String template) {
        Resume resume = resumeRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Resume not found"));

        if (!resume.getUser().getId().equals(userId)) {
            throw new RuntimeException("Not authorized to update this resume");
        }

        resume.setTitle(title);
        resume.setContent(content);
        if (atsScore != null) resume.setAtsScore(atsScore);
        if (template != null) resume.setTemplate(template);
        return resumeRepository.save(resume);
    }

    @Transactional
    public void deleteResume(Long id, Long userId) {
        Resume resume = resumeRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Resume not found"));

        if (!resume.getUser().getId().equals(userId)) {
            throw new RuntimeException("Not authorized to delete this resume");
        }

        resumeRepository.delete(resume);
    }
}
