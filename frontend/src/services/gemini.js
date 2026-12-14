// ── Gemini AI Service ─────────────────────────────────────────────────────
// Uses Google Gemini REST API directly (no SDK needed)

const GEMINI_API_KEY = import.meta.env.VITE_GEMINI_API_KEY;
const GEMINI_MODELS = ['gemini-3.6-flash', 'gemini-flash-latest', 'gemini-2.0-flash'];

/**
 * Core function — sends a prompt to Gemini and returns the text response.
 * @param {string} prompt
 * @returns {Promise<string>}
 */
const callGemini = async (prompt) => {
  if (!GEMINI_API_KEY) {
    throw new Error(
      'Gemini API key not found. Add VITE_GEMINI_API_KEY to frontend/.env.local'
    );
  }

  let lastError = null;
  for (const model of GEMINI_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1024,
          },
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        lastError = new Error(
          err?.error?.message || `Gemini API error (${model}): ${res.status}`
        );
        continue;
      }

      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) return text.trim();
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('No response from Gemini');
};

// ── 1. Professional Summary ───────────────────────────────────────────────
/**
 * Generates a professional resume summary.
 * @param {string} fullName
 * @param {string} jobTitle   - e.g. "Senior Software Engineer"
 * @param {string[]} skills   - e.g. ["React", "Java", "AWS"]
 * @returns {Promise<string>}
 */
export const generateSummary = async (fullName, jobTitle, skills) => {
  const skillList = skills.filter(Boolean).join(', ') || 'various technologies';
  const prompt = `Write a compelling, ATS-optimized professional summary for a resume.

Person: ${fullName || 'a professional'}
Job Title / Target Role: ${jobTitle || 'Software Engineer'}
Key Skills: ${skillList}

Requirements:
- 3–4 sentences maximum
- Start with a strong action-oriented statement
- Include years of experience naturally (use "experienced" or "seasoned" if unknown)
- Mention 2–3 top skills naturally
- End with a value proposition for the employer
- No bullet points, just flowing prose
- Do NOT include the person's name in the text

Return ONLY the summary text, no preamble or explanation.`;

  return callGemini(prompt);
};

// ── 2. Experience Bullet Points ──────────────────────────────────────────
/**
 * Generates achievement bullet points for a job experience entry.
 * @param {string} jobTitle  - e.g. "Backend Developer"
 * @param {string} company   - e.g. "Google"
 * @param {string[]} existingBullets - already written bullets for context
 * @returns {Promise<string[]>} - array of bullet strings
 */
export const generateBullets = async (jobTitle, company, existingBullets = []) => {
  const context = existingBullets.filter(Boolean).join('\n') || '';
  const prompt = `Generate 4 strong, ATS-optimized resume bullet points for this job role.

Job Title: ${jobTitle || 'Software Engineer'}
Company: ${company || 'Tech Company'}
${context ? `Existing bullets for context:\n${context}` : ''}

Requirements:
- Each bullet starts with a strong action verb (Led, Built, Developed, Architected, Optimized, etc.)
- Include quantifiable metrics where natural (%, x improvement, $ saved, users served)
- Be specific and impactful, not generic
- 1–2 lines per bullet
- ATS-friendly language

Return ONLY the 4 bullet points, one per line, without numbering or bullet symbols. No preamble.`;

  const text = await callGemini(prompt);
  // Split into individual bullets, clean up any leading "- " or "• "
  return text
    .split('\n')
    .map((line) => line.replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean)
    .slice(0, 5);
};

// ── 3. Skills Suggestions ─────────────────────────────────────────────────
/**
 * Suggests relevant skills based on job title and existing skills.
 * @param {string} jobTitle
 * @param {string[]} existingSkills
 * @returns {Promise<string[]>}
 */
export const suggestSkills = async (jobTitle, existingSkills = []) => {
  const existing = existingSkills.filter(Boolean).join(', ') || 'none';
  const prompt = `Suggest 10 highly relevant technical and soft skills for this resume.

Target Role: ${jobTitle || 'Software Engineer'}
Already has: ${existing}

Requirements:
- Return ONLY skills not already listed
- Mix of technical (tools, frameworks, languages) and soft skills
- ATS-friendly exact names (e.g., "React.js" not "reactjs")
- Relevant to the job title
- Return as a simple comma-separated list on ONE line

Return ONLY the comma-separated list. No explanation, no numbering.`;

  const text = await callGemini(prompt);
  return text
    .split(',')
    .map((s) => s.trim().replace(/^[-•*]\s*/, ''))
    .filter(Boolean)
    .slice(0, 12);
};

// ── 4. ATS Analysis ───────────────────────────────────────────────────────
/**
 * Performs deep AI-powered ATS analysis of a resume vs job description.
 * Uses Gemini JSON mode (responseMimeType: 'application/json') for reliable parsing.
 */
export const analyzeAtsWithAI = async (resumeText, jobDesc) => {
  if (!GEMINI_API_KEY) {
    throw new Error('Gemini API key not found. Add VITE_GEMINI_API_KEY to frontend/.env.local');
  }

  const prompt = `You are an expert ATS (Applicant Tracking System) and resume coach. Carefully analyze the resume against the job description and return a JSON object.

=== JOB DESCRIPTION ===
${jobDesc.slice(0, 2000)}

=== RESUME ===
${resumeText.slice(0, 3000)}

Return a JSON object with these exact keys:
- overallScore (integer 0-100): overall ATS compatibility score
- keywordScore (integer 0-100): how well resume keywords match the job description
- formattingScore (integer 0-100): resume structure and formatting quality
- readabilityScore (integer 0-100): clarity and readability of the resume
- keywordsFound (array of strings, max 8): important keywords from job description present in resume
- keywordsMissing (array of strings, max 8): important keywords from job description missing from resume
- strengths (array of strings, 3 items): specific strengths of this resume for this role
- suggestions (array of strings, 4 items): actionable improvements the candidate should make
- summary (string): 2-sentence overall assessment`;

  const requestBody = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 1500,
      responseMimeType: 'application/json',
    },
  };

  let lastError = null;
  for (const model of GEMINI_MODELS) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${GEMINI_API_KEY}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        lastError = new Error(err?.error?.message || `Gemini API error (${model}): ${res.status}`);
        continue;
      }

      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) { lastError = new Error('Empty response from Gemini'); continue; }

      // Strip any accidental markdown fences
      const cleaned = raw.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '').trim();

      // Try direct parse first (JSON mode should give pure JSON)
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (_) {
        // Fallback: extract first {...} block
        const m = cleaned.match(/\{[\s\S]*\}/);
        if (!m) { lastError = new Error('Could not locate JSON in Gemini response'); continue; }
        try { parsed = JSON.parse(m[0]); } catch (e) { lastError = new Error('JSON parse failed: ' + e.message); continue; }
      }

      return {
        score:           typeof parsed.overallScore    === 'number' ? parsed.overallScore    : 0,
        keywordMatch:    typeof parsed.keywordScore    === 'number' ? parsed.keywordScore    : 0,
        formatting:      typeof parsed.formattingScore === 'number' ? parsed.formattingScore : 0,
        readability:     typeof parsed.readabilityScore === 'number' ? parsed.readabilityScore : 0,
        keywordsFound:   Array.isArray(parsed.keywordsFound)   ? parsed.keywordsFound   : [],
        keywordsMissing: Array.isArray(parsed.keywordsMissing)  ? parsed.keywordsMissing  : [],
        strengths:       Array.isArray(parsed.strengths)        ? parsed.strengths        : [],
        suggestions:     Array.isArray(parsed.suggestions)      ? parsed.suggestions      : [],
        summary:         typeof parsed.summary === 'string'     ? parsed.summary          : '',
      };
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError || new Error('ATS analysis failed — please try again.');
};

// ── 5. Cover Letter Generation ────────────────────────────────────────────
/**
 * Generates a full AI-powered cover letter.
 * @param {object} resume  - { personal, experiences, skills }
 * @param {string} jobDesc
 * @param {'professional'|'enthusiastic'|'concise'} tone
 * @returns {Promise<string>}
 */
export const generateCoverLetterWithAI = async (resume, jobDesc, tone = 'professional') => {
  const { personal = {}, experiences = [], skills = [] } = resume;

  const toneInstructions = {
    professional: 'formal, confident, and businesslike',
    enthusiastic: 'energetic, passionate, and genuinely excited',
    concise: 'brief, direct, and impactful — maximum 3 short paragraphs',
  };

  const latestExp = experiences.find((e) => e.role || e.company);
  const topSkills = skills.filter(Boolean).slice(0, 6).join(', ');
  const bullets = latestExp?.bullets?.filter(Boolean).slice(0, 2).join('; ') || '';

  const prompt = `Write a compelling cover letter for a job application.

=== APPLICANT INFO ===
Name: ${personal.fullName || 'Candidate'}
Current/Recent Role: ${latestExp?.role || 'Software Professional'} at ${latestExp?.company || 'previous company'}
Key Achievement: ${bullets}
Top Skills: ${topSkills || 'various technologies'}
Location: ${personal.location || ''}

=== JOB DESCRIPTION ===
${jobDesc.slice(0, 1500)}

=== TONE ===
Write in a ${toneInstructions[tone] || toneInstructions.professional} tone.

Requirements:
- 4 paragraphs: Opening hook, relevant experience, why this company, call to action
- Reference specific details from the job description naturally
- Include 1–2 specific achievements with metrics if available
- Professional closing with name
- Do NOT use generic phrases like "I am writing to express my interest"
- Sound human, not robotic
- Include "Sincerely," followed by the applicant's name at the end

Return ONLY the cover letter text. No subject line, no explanation.`;

  return callGemini(prompt);
};
