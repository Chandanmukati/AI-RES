import { useState, useRef } from 'react';
import { UploadCloud, CheckCircle, XCircle, AlertCircle, Sparkles, RefreshCw, FileText, X, Bot, Zap } from 'lucide-react';
import pdfToText from 'react-pdftotext';
import { analyzeAtsWithAI } from '../services/gemini';

// ── Smart ATS scoring (client-side fallback) ──────────────────────────────
const analyzeResume = (resumeText, jobDesc) => {
  const normalize = (s) => s.toLowerCase().replace(/[^a-z0-9\s]/g, ' ');
  const words = (s) => new Set(normalize(s).split(/\s+/).filter(w => w.length > 3));

  const jobWords  = words(jobDesc);
  const resumeWords = words(resumeText);

  const allJobKeywords = [...jobWords];
  const found   = allJobKeywords.filter(w => resumeWords.has(w));
  const missing = allJobKeywords.filter(w => !resumeWords.has(w)).slice(0, 10);
  const keywordScore = allJobKeywords.length > 0 ? Math.round((found.length / allJobKeywords.length) * 100) : 0;

  const sections = ['experience', 'education', 'skills', 'summary', 'objective', 'projects'];
  const sectionCount = sections.filter(s => normalize(resumeText).includes(s)).length;
  const formattingScore = Math.min(100, Math.round((sectionCount / sections.length) * 100) + 20);

  const avgWordLen = resumeText.split(/\s+/).reduce((a, w) => a + w.length, 0) / (resumeText.split(/\s+/).length || 1);
  const readabilityScore = Math.max(40, Math.min(95, Math.round(100 - (avgWordLen - 4) * 8)));

  const overall = Math.round(keywordScore * 0.5 + formattingScore * 0.3 + readabilityScore * 0.2);

  const suggestions = [];
  if (keywordScore < 70) suggestions.push('Add more keywords from the job description to improve ATS match.');
  if (sectionCount < 4) suggestions.push('Include all key sections: Summary, Experience, Education, and Skills.');
  if (!normalize(resumeText).match(/\d+%|\d+x|\d+ (years|months|projects|users|million)/))
    suggestions.push('Quantify your achievements with numbers (e.g., "Improved performance by 40%").');
  if (!normalize(resumeText).includes('led') && !normalize(resumeText).includes('built') && !normalize(resumeText).includes('developed'))
    suggestions.push('Use strong action verbs: "Led", "Built", "Developed", "Architected".');
  if (resumeText.length < 300)
    suggestions.push('Your resume seems short. Expand with more detail about your experience and achievements.');
  if (suggestions.length === 0) suggestions.push('Great job! Your resume aligns well with this job description.');

  const keywordsFound   = [...jobWords].filter(w => resumeWords.has(w)).slice(0, 8);
  const keywordsMissing = missing.slice(0, 8);

  return { score: overall, keywordMatch: keywordScore, formatting: formattingScore, readability: readabilityScore, suggestions, keywordsFound, keywordsMissing, strengths: [], summary: '' };
};

// ── Score ring ────────────────────────────────────────────────────────────
const ScoreRing = ({ score, label, color }) => {
  const radius = 36;
  const circ = 2 * Math.PI * radius;
  const dash = (score / 100) * circ;
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative w-24 h-24">
        <svg className="rotate-[-90deg]" width="96" height="96">
          <circle cx="48" cy="48" r={radius} stroke="rgba(255,255,255,0.08)" strokeWidth="8" fill="none" />
          <circle cx="48" cy="48" r={radius} stroke={color} strokeWidth="8" fill="none"
            strokeDasharray={`${dash} ${circ}`} strokeLinecap="round"
            style={{ transition: 'stroke-dasharray 0.8s ease' }} />
        </svg>
        <span className="absolute inset-0 flex items-center justify-center text-xl font-bold" style={{ color }}>
          {score}%
        </span>
      </div>
      <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider text-center">{label}</span>
    </div>
  );
};

// ── Main Component ─────────────────────────────────────────────────────────
const AtsAnalyzer = () => {
  const [resumeText, setResumeText] = useState('');
  const [jobDesc, setJobDesc] = useState('');
  const [fileName, setFileName] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState('');
  const [useAI, setUseAI] = useState(true); // AI mode toggle
  const fileRef = useRef();

  const handleFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setFileName(file.name);
    
    if (file.type === 'application/pdf') {
      try {
        const text = await pdfToText(file);
        setResumeText(text);
      } catch (error) {
        console.error("Failed to extract text from pdf", error);
        setError("Failed to extract text from the PDF. Please try a different file or paste the text directly.");
      }
    } else {
      const reader = new FileReader();
      reader.onload = (ev) => setResumeText(ev.target.result);
      reader.readAsText(file);
    }
  };

  const handleAnalyze = async () => {
    setError('');
    if (!resumeText.trim()) { setError('Please upload a resume or paste your resume text.'); return; }
    if (!jobDesc.trim())    { setError('Please paste the job description.'); return; }
    setIsAnalyzing(true);
    setResults(null);

    try {
      if (useAI) {
        // AI-powered analysis via Gemini
        const aiResults = await analyzeAtsWithAI(resumeText, jobDesc);
        setResults(aiResults);
      } else {
        // Local heuristic analysis
        await new Promise(r => setTimeout(r, 1200));
        setResults(analyzeResume(resumeText, jobDesc));
      }
    } catch (err) {
      setError(err.message || 'Analysis failed. Please try again or switch to Local mode.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleReset = () => {
    setResults(null);
    setError('');
    setResumeText('');
    setJobDesc('');
    setFileName('');
  };

  return (
    <div className="max-w-5xl mx-auto px-6 py-12 slide-up">
      {/* Header */}
      <div className="text-center mb-12">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass border border-primary/30 text-primary text-sm font-medium mb-6">
          <Sparkles className="w-4 h-4" /> AI-Powered Analysis
        </div>
        <h1 className="text-4xl md:text-5xl font-bold mb-4">ATS Resume Analyzer</h1>
        <p className="text-text-secondary text-lg max-w-2xl mx-auto">
          Paste your resume and a job description to instantly see how well you match and get actionable improvement tips.
        </p>
      </div>

      {!results ? (
        <>
          {/* AI / Local Toggle */}
          <div className="flex justify-center mb-8">
            <div className="glass rounded-2xl p-1.5 flex gap-1 border border-white/10">
              <button
                onClick={() => setUseAI(true)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  useAI ? 'bg-primary text-white shadow-lg shadow-primary/30' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Bot className="w-4 h-4" /> AI Analysis
                <span className="ml-1 text-xs px-1.5 py-0.5 rounded-full bg-white/20">Gemini</span>
              </button>
              <button
                onClick={() => setUseAI(false)}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  !useAI ? 'bg-bg-tertiary text-text-primary' : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                <Zap className="w-4 h-4" /> Local (Fast)
              </button>
            </div>
          </div>

          {/* Mode description */}
          <p className="text-center text-xs text-text-secondary mb-8">
            {useAI
              ? '🤖 Gemini AI will perform a deep semantic analysis with detailed insights'
              : '⚡ Instant local analysis using keyword matching and heuristics'}
          </p>

          {/* Input Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
            {/* Resume Upload / Paste */}
            <div className="glass rounded-2xl p-6 flex flex-col gap-4">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" /> Your Resume
              </h3>

              {/* Drop zone */}
              <div
                onClick={() => fileRef.current?.click()}
                className="border-2 border-dashed border-bg-tertiary hover:border-primary/50 rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:bg-primary/5 transition-all group"
              >
                <div className="bg-primary/10 p-3 rounded-full mb-3 group-hover:bg-primary/20 transition-colors">
                  <UploadCloud className="w-6 h-6 text-primary" />
                </div>
                {fileName ? (
                  <div className="flex items-center gap-2 text-sm text-green-400">
                    <CheckCircle className="w-4 h-4" /> {fileName}
                    <button onClick={(e) => { e.stopPropagation(); setFileName(''); setResumeText(''); }} className="text-red-400 hover:text-red-300">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <p className="text-sm font-medium text-text-secondary">Upload PDF, .txt file</p>
                    <p className="text-xs text-text-secondary/60 mt-1">or paste text below</p>
                  </>
                )}
                <input ref={fileRef} type="file" accept=".pdf,.txt,.md" className="hidden" onChange={handleFile} />
              </div>

              <textarea
                className="input flex-1 resize-none custom-scrollbar min-h-[180px] text-sm"
                placeholder="Or paste your resume text here..."
                value={resumeText}
                onChange={e => setResumeText(e.target.value)}
              />
            </div>

            {/* Job Description */}
            <div className="glass rounded-2xl p-6 flex flex-col gap-4">
              <h3 className="text-base font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-accent" /> Target Job Description
              </h3>
              <textarea
                className="input flex-1 resize-none custom-scrollbar min-h-[300px] text-sm"
                placeholder={"Paste the full job description here...\n\nWe are looking for a Senior Software Engineer with experience in React, Spring Boot, Docker, and CI/CD pipelines..."}
                value={jobDesc}
                onChange={e => setJobDesc(e.target.value)}
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <div className="flex items-center gap-3 bg-red-500/15 border border-red-500/30 text-red-400 px-5 py-4 rounded-xl mb-6">
              <AlertCircle className="w-5 h-5 shrink-0" /> {error}
            </div>
          )}

          {/* Analyze Button */}
          <div className="flex justify-center">
            <button
              id="ats-analyze-btn"
              onClick={handleAnalyze}
              disabled={isAnalyzing}
              className={`btn btn-primary px-10 py-4 text-base flex items-center gap-3 ${isAnalyzing ? 'opacity-70 cursor-not-allowed' : ''}`}
            >
              {isAnalyzing ? (
                <>
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  {useAI ? 'Gemini is analyzing...' : 'Analyzing your resume...'}
                </>
              ) : (
                <>
                  {useAI ? <Bot className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
                  {useAI ? 'Analyze with AI' : 'Analyze ATS Match'}
                </>
              )}
            </button>
          </div>
        </>
      ) : (
        /* ── Results ── */
        <div className="fade-in">
          {/* Analysis Mode Badge */}
          <div className="flex justify-center mb-6">
            <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-semibold border ${
              results.summary
                ? 'bg-primary/10 border-primary/30 text-primary'
                : 'bg-bg-tertiary border-white/10 text-text-secondary'
            }`}>
              {results.summary ? <><Bot className="w-4 h-4" /> AI Analysis</> : <><Zap className="w-4 h-4" /> Local Analysis</>}
            </span>
          </div>

          {/* AI Summary */}
          {results.summary && (
            <div className="glass rounded-2xl p-6 mb-8 border border-primary/20">
              <h3 className="text-base font-semibold mb-3 flex items-center gap-2 text-primary">
                <Sparkles className="w-4 h-4" /> AI Assessment
              </h3>
              <p className="text-text-secondary text-sm leading-relaxed">{results.summary}</p>
            </div>
          )}

          {/* Score Rings */}
          <div className="glass rounded-2xl p-8 mb-8">
            <div className="flex flex-wrap justify-center gap-10">
              <ScoreRing score={results.score}          label="Overall Match"   color="#6366f1" />
              <ScoreRing score={results.keywordMatch}   label="Keyword Match"   color="#22c55e" />
              <ScoreRing score={results.formatting}     label="Formatting"      color="#3b82f6" />
              <ScoreRing score={results.readability}    label="Readability"     color="#f59e0b" />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
            {/* Suggestions */}
            <div className="lg:col-span-2 space-y-6">
              {/* Strengths (AI only) */}
              {results.strengths?.length > 0 && (
                <div className="glass rounded-2xl p-6">
                  <h3 className="text-lg font-semibold mb-5 flex items-center gap-2 text-green-400">
                    <CheckCircle className="w-5 h-5" /> Your Strengths
                  </h3>
                  <ul className="space-y-3">
                    {results.strengths.map((s, i) => (
                      <li key={i} className="flex gap-3 bg-green-500/10 border border-green-500/20 p-4 rounded-xl text-sm text-text-secondary">
                        <span className="text-green-400 shrink-0 mt-0.5">✓</span>
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {/* Actionable Insights */}
              <div className="glass rounded-2xl p-6">
                <h3 className="text-lg font-semibold mb-5 flex items-center gap-2">
                  <AlertCircle className="w-5 h-5 text-yellow-400" /> Actionable Insights
                </h3>
                <ul className="space-y-3">
                  {results.suggestions.map((s, i) => (
                    <li key={i} className="flex gap-3 bg-bg-tertiary/50 p-4 rounded-xl text-sm text-text-secondary">
                      <span className="bg-primary/20 text-primary w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</span>
                      {s}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Keywords */}
            <div className="space-y-6">
              <div className="glass rounded-2xl p-5">
                <h3 className="text-base font-semibold mb-4 flex items-center gap-2 text-green-400">
                  <CheckCircle className="w-4 h-4" /> Keywords Found
                </h3>
                <div className="flex flex-wrap gap-2">
                  {results.keywordsFound.length > 0
                    ? results.keywordsFound.map((kw, i) => (
                        <span key={i} className="px-3 py-1 rounded-full bg-green-500/20 text-green-400 text-xs font-medium">{kw}</span>
                      ))
                    : <p className="text-xs text-text-secondary">No keyword overlap found.</p>
                  }
                </div>
              </div>
              <div className="glass rounded-2xl p-5">
                <h3 className="text-base font-semibold mb-4 flex items-center gap-2 text-red-400">
                  <XCircle className="w-4 h-4" /> Missing Keywords
                </h3>
                <div className="flex flex-wrap gap-2">
                  {results.keywordsMissing.length > 0
                    ? results.keywordsMissing.map((kw, i) => (
                        <span key={i} className="px-3 py-1 rounded-full bg-red-500/20 text-red-400 text-xs font-medium">{kw}</span>
                      ))
                    : <p className="text-xs text-text-secondary">No missing keywords — great match!</p>
                  }
                </div>
              </div>
            </div>
          </div>

          {/* Analyze Again */}
          <div className="flex justify-center">
            <button onClick={handleReset} className="btn glass border-bg-tertiary flex items-center gap-2 hover:bg-bg-tertiary transition-colors px-8 py-3">
              <RefreshCw className="w-4 h-4" /> Analyze Another Resume
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default AtsAnalyzer;