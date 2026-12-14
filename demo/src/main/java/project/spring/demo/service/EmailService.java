package project.spring.demo.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import jakarta.mail.MessagingException;
import jakarta.mail.internet.MimeMessage;

@Slf4j
@Service
@RequiredArgsConstructor
public class EmailService {

    private final JavaMailSender mailSender;

    @Value("${app.email.enabled:false}")
    private boolean emailEnabled;

    @Value("${spring.mail.username:noreply@resumebuilder.ai}")
    private String fromEmail;

    public void sendWelcomeEmail(String toEmail, String userName) {
        if (!emailEnabled) {
            log.info("Email notifications disabled. Skipping welcome email for: {}", toEmail);
            return;
        }
        try {
            MimeMessage message = mailSender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(message, true, "UTF-8");

            helper.setFrom(fromEmail);
            helper.setTo(toEmail);
            helper.setSubject("🎉 Welcome to AI Resume Builder, " + userName + "!");

            String htmlBody = buildWelcomeEmailHtml(userName);
            helper.setText(htmlBody, true);

            mailSender.send(message);
            log.info("Welcome email sent to: {}", toEmail);
        } catch (MessagingException e) {
            log.error("Failed to send welcome email to {}: {}", toEmail, e.getMessage());
        }
    }

    private String buildWelcomeEmailHtml(String userName) {
        return """
                <!DOCTYPE html>
                <html>
                <head>
                  <meta charset="UTF-8" />
                  <style>
                    body { font-family: 'Segoe UI', Arial, sans-serif; background: #0f172a; color: #e2e8f0; margin: 0; padding: 0; }
                    .container { max-width: 600px; margin: 40px auto; background: #1e293b; border-radius: 16px; overflow: hidden; border: 1px solid rgba(255,255,255,0.1); }
                    .header { background: linear-gradient(135deg, #6366f1, #a78bfa); padding: 40px 32px; text-align: center; }
                    .header h1 { color: white; font-size: 28px; margin: 0 0 8px; }
                    .header p { color: rgba(255,255,255,0.85); font-size: 15px; margin: 0; }
                    .body { padding: 40px 32px; }
                    .body h2 { color: #f1f5f9; font-size: 22px; margin-bottom: 16px; }
                    .body p { color: #94a3b8; line-height: 1.7; margin-bottom: 16px; }
                    .feature { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 16px; }
                    .feature-icon { background: rgba(99,102,241,0.2); border-radius: 8px; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; }
                    .feature-text { color: #cbd5e1; font-size: 14px; }
                    .feature-text strong { color: #f1f5f9; display: block; margin-bottom: 2px; }
                    .cta { text-align: center; margin: 32px 0; }
                    .cta a { background: linear-gradient(135deg, #6366f1, #a78bfa); color: white; padding: 14px 32px; border-radius: 12px; text-decoration: none; font-weight: 600; font-size: 15px; display: inline-block; }
                    .footer { padding: 24px 32px; border-top: 1px solid rgba(255,255,255,0.05); text-align: center; color: #475569; font-size: 12px; }
                  </style>
                </head>
                <body>
                  <div class="container">
                    <div class="header">
                      <h1>🤖 AI Resume Builder</h1>
                      <p>Your AI-powered career companion</p>
                    </div>
                    <div class="body">
                      <h2>Welcome aboard, %s! 🎉</h2>
                      <p>We're thrilled to have you join thousands of job seekers who use AI Resume Builder to craft winning resumes. Here's what you can do:</p>
                      <div class="feature">
                        <div class="feature-icon">✍️</div>
                        <div class="feature-text"><strong>Build Beautiful Resumes</strong>Choose from 5 professional templates and build your resume with our guided editor.</div>
                      </div>
                      <div class="feature">
                        <div class="feature-icon">🎯</div>
                        <div class="feature-text"><strong>AI ATS Analyzer</strong>Paste any job description and instantly see how well your resume matches — with actionable tips.</div>
                      </div>
                      <div class="feature">
                        <div class="feature-icon">💌</div>
                        <div class="feature-text"><strong>Cover Letter Generator</strong>Generate a tailored cover letter in seconds from your resume and job description.</div>
                      </div>
                      <div class="cta">
                        <a href="http://localhost:5173/builder">Build My Resume →</a>
                      </div>
                      <p style="font-size: 13px; color: #64748b;">If you didn't create this account, you can safely ignore this email.</p>
                    </div>
                    <div class="footer">
                      © 2025 AI Resume Builder · Crafted with ❤️ to help you land your dream job
                    </div>
                  </div>
                </body>
                </html>
                """.formatted(userName);
    }
}
