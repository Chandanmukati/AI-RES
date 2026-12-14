import { useState, useRef } from 'react';
import { Sparkles, Copy, Download, RefreshCw, CheckCircle, FileText, ChevronDown, AlertCircle, Mail, Bot, Wand2 } from 'lucide-react';
import { apiGetResumes } from '../services/api';
import { useEffect } from 'react';
import html2pdf from 'html2pdf.js';
import { generateCoverLetterWithAI } from '../services/gemini';

// ── Fallback template-based cover letter (no API key needed) ──────────────
const generateCoverLetterTemplate = (resume, jobDesc, tone) => {
  const { personal = {}, experiences = [], skills = [] } = resume;
  const name = personal.fullName || 'Candidate';
  const email = personal.email || '';
  const phone = personal.phone || '';
  const location = personal.location || '';

  const companyMatch = jobDesc.match(/at\s+([A-Z][a-zA-Z\s&]+?)[\s,\.]/);
  const company = companyMatch ? companyMatch[1].trim() : 'your company';

  const roleMatch = jobDesc.match(/(Senior |Lead |Junior |Staff |Principal )?([A-Z][a-zA-Z\s]+(?:Engineer|Developer|Designer|Manager|Analyst|Scientist|Architect|Lead|Officer|Director))/);
  const role = roleMatch ? roleMatch[0].trim() : 'this position';

  const topSkills = skills.filter(Boolean).slice(0, 5).join(', ') || 'modern technologies';
  const latestExp = experiences.find(e => e.role || e.company);
  const latestRole = latestExp?.role || 'software professional';
  const latestCompany = latestExp?.company || '';
  const latestBullet = latestExp?.bullets?.find(Boolean) || '';
  const expYears = experiences.filter(e => e.role || e.company).length > 2 ? '5+' : experiences.filter(e => e.role || e.company).length > 0 ? '3+' : '2+';

  const tones = {
    professional: {
      opening: `I am writing to express my strong interest in the ${role} position at ${company}. With ${expYears} years of experience as a ${latestRole}${latestCompany ? ` at ${latestCompany}` : ''}, I am confident in my ability to make a meaningful contribution to your team.`,
      closing: `I would welcome the opportunity to discuss how my experience aligns with ${company}'s goals. Thank you for considering my application. I look forward to the possibility of contributing to your team's success.`,
    },
    enthusiastic: {
      opening: `I was thrilled to discover the ${role} opportunity at ${company} — it's exactly the kind of challenge I've been seeking! As a passionate ${latestRole} with ${expYears} years of hands-on experience${latestCompany ? ` at ${latestCompany}` : ''}, I'm excited to bring my skills and energy to your team.`,
      closing: `I'm genuinely excited about the possibility of joining ${company} and would love to discuss how I can hit the ground running. Thank you so much for your time — I look forward to connecting!`,
    },
    concise: {
      opening: `I am applying for the ${role} role at ${company}. As a ${latestRole} with ${expYears} years of experience, I bring a strong background in ${topSkills}.`,
      closing: `I'd welcome a conversation about this opportunity. Thank you for your consideration.`,
    },
  };

  const t = tones[tone] || tones.professional;
  const body = `${t.opening}\n\nThroughout my career, I have developed deep expertise in ${topSkills}. ${latestBullet ? `One of my key achievements includes: ${latestBullet}.` : `I have consistently delivered high-quality solutions that drive measurable results.`}\n\n${jobDesc.length > 100 ? `After carefully reviewing the job description, I am confident that my background in ${topSkills} closely aligns with the requirements you've outlined. I am particularly drawn to this role because it offers the opportunity to work on challenging problems at scale.` : `I am deeply passionate about software engineering and have a proven track record of delivering results in fast-paced environments.`}\n\nI am a quick learner who thrives in collaborative environments and consistently brings a problem-solving mindset to everything I do. I am confident that my skills and dedication make me an excellent fit for ${company}.\n\n${t.closing}`;

  const header = `${name}\n${email}${phone ? `  ·  ${phone}` : ''}${location ? `  ·  ${location}` : ''}\n\n${new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}\n\nHiring Manager\n${company}\n\nDear Hiring Manager,\n\n`;

  return header + body + `\n\nSincerely,\n${name}`;
};

// ── Main Component ─────────────────────────────────────────────────────────
const CoverLetter = () => {
  const [resumes, setResumes] = useState([]);
  const [loadingResumes, setLoadingResumes] = useState(true);
  const [selectedResumeId, setSelectedResumeId] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [tone, setTone] = useState('professional');
  const [generating, setGenerating] = useState(false);
  const [letter, setLetter] = useState('');
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [useAI, setUseAI] = useState(true);
  const [isAIGenerated, setIsAIGenerated] = useState(false);
  const letterRef = useRef();

  useEffect(() => {
    apiGetResumes()
      .then(data => { setResumes(data || []); if (data?.length) setSelectedResumeId(String(data[0].id)); })
      .catch(() => setError('Failed to load your resumes.'))
      .finally(() => setLoadingResumes(false));
  }, []);

  const handleGenerate = async () => {
    setError('');
    const resume = resumes.find(r => String(r.id) === selectedResumeId);
    if (!resume) { setError('Please select a resume.'); return; }
    if (!jobDesc.trim()) { setError('Please paste the job description.'); return; }

    setGenerating(true);
    setLetter('');

    let parsedResume = { personal: {}, experiences: [], skills: [] };
    try { parsedResume = { ...parsedResume, ...JSON.parse(resume.content || '{}') }; } catch (_) {}

    try {
      if (useAI) {
        const result = await generateCoverLetterWithAI(parsedResume, jobDesc, tone);
        setLetter(result);
        setIsAIGenerated(true);
      } else {
        await new Promise(r => setTimeout(r, 1200));
        setLetter(generateCoverLetterTemplate(parsedResume, jobDesc, tone));
        setIsAIGenerated(false);
      }
    } catch (err) {
      setError(err.message || 'Generation failed. Switching to template mode...');
      // Fallback to template
      await new Promise(r => setTimeout(r, 500));
      setLetter(generateCoverLetterTemplate(parsedResume, jobDesc, tone));
      setIsAIGenerated(false);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(letter);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportPDF = () => {
    const el = letterRef.current;
    if (!el) return;
    html2pdf().set({
      margin: 1, filename: 'cover-letter.pdf',
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2 },
      jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
    }).from(el).save();
  };

  const toneOptions = [
    { value: 'professional', label: '🎩 Professional', desc: 'Formal, polished tone' },
    { value: 'enthusiastic', label: '🔥 Enthusiastic', desc: 'High energy, passionate' },
    { value: 'concise',      label: '⚡ Concise',      desc: 'Short and to the point' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-6 py-12 slide-up">
      {/* Header */}
      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass border border-primary/30 text-primary text-sm font-medium mb-6">
          <Mail className="w-4 h-4" /> AI Cover Letter Generator
        </div>
        <h1 className="text-4xl md:text-5xl font-bold mb-4">Generate Your Cover Letter</h1>
        <p className="text-text-secondary text-lg max-w-2xl mx-auto">
          Pick a resume, paste a job description, choose your tone — get a tailored cover letter in seconds.
        </p>
      </div>

      {!letter ? (
        <div className="space-y-6">
          {/* AI / Template Toggle */}
          <div className="flex justify-center">
            <div className="glass rounded-2xl p-1.5 flex gap-1 border border-white/10">
              <button
                onClick={() => setUseAI(true)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  useAI ? 'bg-primary text-white shadow-lg shadow-primary/30' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Bot className="w-4 h-4" /> AI Generated
                <span className="ml-1 text-xs px-1.5 py-0.5 rounded-full bg-white/20">Gemini</span>
              </button>
              <button
                onClick={() => setUseAI(false)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  !useAI ? 'bg-bg-tertiary text-text-primary' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Wand2 className="w-4 h-4" /> Template
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-text-secondary">
            {useAI
              ? '🤖 Gemini AI writes a unique, tailored letter based on your resume and the job description'
              : '📝 Smart template generates a professional letter from your resume data'}
          </p>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-3 bg-red-500/15 border border-red-500/30 text-red-400 px-5 py-4 rounded-xl">
              <AlertCircle className="w-5 h-5 shrink-0" /> {error}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Controls */}
            <div className="space-y-5">
              {/* Resume Selector */}
              <div className="glass rounded-2xl p-6 space-y-4">
                <h3 className="text-base font-semibold flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" /> Select Your Resume
                </h3>
                {loadingResumes ? (
                  <div className="h-10 bg-bg-tertiary animate-pulse rounded-xl" />
                ) : resumes.length === 0 ? (
                  <div className="text-sm text-text-secondary bg-bg-tertiary/50 rounded-xl p-4 text-center">
                    No resumes found. <a href="/builder" className="text-primary underline">Create one first →</a>
                  </div>
                ) : (
                  <div className="relative">
                    <select
                      value={selectedResumeId}
                      onChange={e => setSelectedResumeId(e.target.value)}
                      className="input appearance-none pr-10 cursor-pointer"
                    >
                      {resumes.map(r => (
                        <option key={r.id} value={String(r.id)} style={{ background: '#1e293b' }}>
                          {r.title}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 absolute right-3 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none" />
                  </div>
                )}
              </div>

              {/* Tone Selector */}
              <div className="glass rounded-2xl p-6 space-y-3">
                <h3 className="text-base font-semibold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-accent" /> Choose Tone
                </h3>
                <div className="space-y-2">
                  {toneOptions.map(opt => (
                    <button
                      key={opt.value}
                      onClick={() => setTone(opt.value)}
                      className={`w-full flex items-center justify-between px-4 py-3 rounded-xl border transition-all text-left ${tone === opt.value ? 'border-primary bg-primary/10 text-primary' : 'border-white/10 bg-bg-tertiary/30 text-text-secondary hover:border-primary/40'}`}
                    >
                      <span className="font-medium text-sm">{opt.label}</span>
                      <span className="text-xs opacity-60">{opt.desc}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Right: Job Description */}
            <div className="glass rounded-2xl p-6 flex flex-col gap-4">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <FileText className="w-4 h-4 text-green-400" /> Job Description
              </h3>
              <textarea
                className="input flex-1 resize-none custom-scrollbar min-h-[280px] text-sm"
                placeholder={"Paste the full job description here...\n\nWe are looking for a Senior Software Engineer with experience in React, Spring Boot, Docker..."}
                value={jobDesc}
                onChange={e => setJobDesc(e.target.value)}
              />
            </div>
          </div>

          {/* Generate Button */}
          <div className="flex justify-center pt-2">
            <button
              id="generate-cover-letter-btn"
              onClick={handleGenerate}
              disabled={generating || loadingResumes}
              className={`btn btn-primary px-12 py-4 text-base flex items-center gap-3 ${generating ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {generating ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  {useAI ? 'Gemini is writing your letter...' : 'Generating your letter...'}
                </>
              ) : (
                <>
                  {useAI ? <Bot className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
                  {useAI ? 'Generate with AI' : 'Generate Cover Letter'}
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        /* ── Result Panel ── */
        <div className="fade-in space-y-6">
          {/* Action Bar */}
          <div className="flex flex-wrap gap-3 justify-between items-center">
            <h2 className="text-xl font-bold flex items-center gap-2">
              <CheckCircle className="w-5 h-5 text-green-400" />
              Your Cover Letter is Ready!
              {isAIGenerated && (
                <span className="text-xs font-normal text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full flex items-center gap-1">
                  <Bot className="w-3 h-3" /> AI Written
                </span>
              )}
            </h2>
            <div className="flex gap-3">
              <button onClick={handleCopy} className="btn glass border-bg-tertiary flex items-center gap-2 text-sm hover:bg-bg-tertiary">
                {copied ? <><CheckCircle className="w-4 h-4 text-green-400" /> Copied!</> : <><Copy className="w-4 h-4" /> Copy</>}
              </button>
              <button onClick={handleExportPDF} className="btn glass border-bg-tertiary flex items-center gap-2 text-sm hover:bg-bg-tertiary">
                <Download className="w-4 h-4" /> Export PDF
              </button>
              <button onClick={() => setLetter('')} className="btn btn-primary text-sm flex items-center gap-2">
                <RefreshCw className="w-4 h-4" /> Regenerate
              </button>
            </div>
          </div>

          {/* Editable letter */}
          <div className="glass rounded-2xl p-2">
            <div ref={letterRef} className="bg-white text-gray-900 rounded-xl p-10 shadow-inner">
              <textarea
                className="w-full min-h-[700px] resize-none outline-none text-sm leading-relaxed font-mono text-gray-800 bg-transparent"
                value={letter}
                onChange={e => setLetter(e.target.value)}
                placeholder="Your cover letter will appear here..."
              />
            </div>
          </div>

          <p className="text-center text-xs text-text-secondary">✏️ You can edit the letter directly in the box above before copying or exporting.</p>
        </div>
      )}
    </div>
  );
};

export default CoverLetter;
