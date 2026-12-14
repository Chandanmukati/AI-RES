import { useState, useEffect } from 'react';
import { Save, Download, Eye, Sparkles, Plus, Trash2, RefreshCw, AlertCircle, CheckCircle, Layout, X, Wand2 } from 'lucide-react';
import { useParams, useNavigate } from 'react-router-dom';
import { apiGetResumes, apiCreateResume, apiUpdateResume } from '../services/api';
import { generateSummary, generateBullets, suggestSkills } from '../services/gemini';
import html2pdf from 'html2pdf.js';

// ── Helpers ──────────────────────────────────────────────────────────────────
const uid = () => Math.random().toString(36).slice(2, 9);
const emptyExp = () => ({ _id: uid(), company: '', role: '', startDate: '', endDate: '', current: false, bullets: [''] });
const emptyEdu = () => ({ _id: uid(), school: '', degree: '', field: '', startDate: '', endDate: '', gpa: '' });

// ── ATS scoring ────────────────────────────────────────────────────────────
const computeAtsScore = (personal, experiences, education, skills) => {
  const text = [
    personal.summary,
    ...experiences.map(e => [e.role, e.company, ...e.bullets].join(' ')),
    ...education.map(e => [e.school, e.degree, e.field].join(' ')),
    ...skills,
  ].join(' ').toLowerCase();

  const sections = ['experience', 'education', 'skills', 'summary'];
  const sectionCount = sections.filter(s => text.includes(s)).length;
  const formattingScore = Math.min(100, Math.round((sectionCount / sections.length) * 100) + 20);

  const hasNumbers = /\d+%|\d+x|\d+ (years|months|projects|users|million)/.test(text);
  const hasActionVerbs = /(led|built|developed|architected|designed|managed|created|improved|optimized|launched)/.test(text);
  const isLongEnough = text.length > 400;

  let bonus = 0;
  if (hasNumbers) bonus += 15;
  if (hasActionVerbs) bonus += 10;
  if (isLongEnough) bonus += 10;
  if (personal.fullName && personal.email && personal.phone) bonus += 10;

  return Math.min(100, Math.round(formattingScore * 0.5 + bonus));
};

// ── AI Result Modal ────────────────────────────────────────────────────────
const AiModal = ({ title, content, onApply, onClose, isSkills = false }) => {
  const [selected, setSelected] = useState(isSkills ? [] : null);

  const toggleSkill = (skill) => {
    setSelected(prev =>
      prev.includes(skill) ? prev.filter(s => s !== skill) : [...prev, skill]
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm fade-in">
      <div className="glass rounded-2xl w-full max-w-lg shadow-2xl border border-primary/30 overflow-hidden slide-up">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-primary" />
            </div>
            <h3 className="font-bold text-white">{title}</h3>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/10 transition-colors text-text-secondary">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 max-h-[60vh] overflow-y-auto custom-scrollbar">
          {isSkills ? (
            <div>
              <p className="text-sm text-text-secondary mb-4">Select the skills you want to add:</p>
              <div className="flex flex-wrap gap-2">
                {content.map((skill, i) => (
                  <button
                    key={i}
                    onClick={() => toggleSkill(skill)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-all border ${
                      selected.includes(skill)
                        ? 'bg-primary border-primary text-white'
                        : 'bg-bg-primary/50 border-white/10 text-text-secondary hover:border-primary/50 hover:text-text-primary'
                    }`}
                  >
                    {selected.includes(skill) ? '✓ ' : '+ '}{skill}
                  </button>
                ))}
              </div>
            </div>
          ) : Array.isArray(content) ? (
            <div className="space-y-3">
              <p className="text-sm text-text-secondary mb-3">AI-generated bullet points:</p>
              {content.map((bullet, i) => (
                <div key={i} className="flex items-start gap-3 p-3 rounded-xl bg-bg-primary/40 border border-white/5">
                  <span className="text-primary mt-0.5 shrink-0">▸</span>
                  <p className="text-sm text-text-primary leading-relaxed">{bullet}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-bg-primary/40 rounded-xl p-4 border border-white/5">
              <p className="text-sm text-text-primary leading-relaxed whitespace-pre-wrap">{content}</p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-white/10">
          <button
            onClick={onClose}
            className="flex-1 btn glass border-white/10 text-text-secondary hover:text-text-primary hover:bg-white/10"
          >
            Discard
          </button>
          <button
            onClick={() => onApply(isSkills ? selected : content)}
            disabled={isSkills && selected.length === 0}
            className="flex-1 btn btn-primary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <CheckCircle className="w-4 h-4" />
            Apply{isSkills && selected.length > 0 ? ` (${selected.length})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── AI Loading Spinner ─────────────────────────────────────────────────────
const AiSpinner = ({ label = 'Generating...' }) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
    <div className="glass rounded-2xl px-8 py-6 flex flex-col items-center gap-4 border border-primary/30 shadow-2xl">
      <div className="relative">
        <div className="w-12 h-12 rounded-full border-2 border-primary/30 border-t-primary animate-spin" />
        <Sparkles className="w-5 h-5 text-primary absolute inset-0 m-auto animate-pulse" />
      </div>
      <div className="text-center">
        <p className="font-semibold text-white">{label}</p>
        <p className="text-xs text-text-secondary mt-1">Powered by Gemini AI</p>
      </div>
    </div>
  </div>
);

// ── Sub-Components ─────────────────────────────────────────────────────────
const SectionCard = ({ title, children, onAdd, addLabel = 'Add Item' }) => (
  <div className="space-y-4 fade-in">
    {children}
    <button onClick={onAdd} className="w-full btn glass border-dashed border-bg-tertiary text-text-secondary hover:text-primary hover:border-primary/50 py-3 flex items-center justify-center gap-2 transition-all">
      <Plus className="w-4 h-4" /> {addLabel}
    </button>
  </div>
);

const Field = ({ label, children }) => (
  <div className="space-y-1.5">
    <label className="text-xs font-semibold text-text-secondary uppercase tracking-wider">{label}</label>
    {children}
  </div>
);

// ── TEMPLATES ─────────────────────────────────────────────────────────────
const TEMPLATES = [
  { id: 'classic', label: 'Classic', color: '#374151' },
  { id: 'modern',  label: 'Modern',  color: '#6366f1' },
  { id: 'creative',label: 'Creative',color: '#ec4899' },
  { id: 'minimal', label: 'Minimal', color: '#111827' },
  { id: 'sidebar', label: 'Sidebar', color: '#0f766e' },
];

// Classic Template
const TemplateClassic = ({ personal, experiences, education, skills }) => (
  <div className="p-10 min-h-[29.7cm] font-serif text-black">
    <div className="text-center border-b-2 border-gray-800 pb-5 mb-6">
      <h1 className="text-3xl font-bold text-gray-900 tracking-tight uppercase mb-2">{personal.fullName || 'YOUR NAME'}</h1>
      <div className="flex flex-wrap justify-center gap-3 text-sm text-gray-600">
        {personal.email && <span>{personal.email}</span>}
        {personal.email && personal.phone && <span>·</span>}
        {personal.phone && <span>{personal.phone}</span>}
        {personal.location && <><span>·</span><span>{personal.location}</span></>}
      </div>
      {(personal.linkedin || personal.portfolio) && (
        <div className="flex flex-wrap justify-center gap-3 text-xs text-blue-700 mt-1">
          {personal.linkedin && <span>{personal.linkedin}</span>}
          {personal.portfolio && <span>{personal.portfolio}</span>}
        </div>
      )}
    </div>
    {personal.summary && <div className="mb-5"><h2 className="text-sm font-bold border-b border-gray-300 pb-1 mb-2 uppercase tracking-widest">Summary</h2><p className="text-gray-700 text-sm leading-relaxed">{personal.summary}</p></div>}
    {experiences.some(e => e.role || e.company) && (
      <div className="mb-5">
        <h2 className="text-sm font-bold border-b border-gray-300 pb-1 mb-3 uppercase tracking-widest">Experience</h2>
        {experiences.filter(e => e.role || e.company).map((exp, i) => (
          <div key={i} className="mb-4">
            <div className="flex justify-between"><div><p className="font-bold text-sm">{exp.role || 'Job Title'}</p><p className="text-gray-600 text-xs italic">{exp.company}</p></div><p className="text-gray-500 text-xs">{exp.startDate ? new Date(exp.startDate+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}) : ''}{exp.startDate && ' – '}{exp.current ? 'Present' : exp.endDate ? new Date(exp.endDate+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}) : ''}</p></div>
            {exp.bullets.filter(Boolean).length > 0 && <ul className="mt-1 list-disc list-inside space-y-0.5">{exp.bullets.filter(Boolean).map((b,bi)=><li key={bi} className="text-gray-700 text-xs">{b}</li>)}</ul>}
          </div>
        ))}
      </div>
    )}
    {education.some(e => e.school || e.degree) && (
      <div className="mb-5">
        <h2 className="text-sm font-bold border-b border-gray-300 pb-1 mb-3 uppercase tracking-widest">Education</h2>
        {education.filter(e => e.school || e.degree).map((edu, i) => (
          <div key={i} className="mb-3 flex justify-between"><div><p className="font-bold text-sm">{edu.degree}{edu.field ? ` in ${edu.field}` : ''}</p><p className="text-gray-600 text-xs">{edu.school}{edu.gpa ? ` · GPA: ${edu.gpa}` : ''}</p></div><p className="text-gray-500 text-xs">{edu.startDate ? new Date(edu.startDate+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}) : ''}{edu.startDate && edu.endDate && ' – '}{edu.endDate ? new Date(edu.endDate+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}) : ''}</p></div>
        ))}
      </div>
    )}
    {skills.filter(Boolean).length > 0 && <div><h2 className="text-sm font-bold border-b border-gray-300 pb-1 mb-3 uppercase tracking-widest">Skills</h2><div className="flex flex-wrap gap-1.5">{skills.filter(Boolean).map((s,i)=><span key={i} className="px-2.5 py-1 bg-gray-100 border border-gray-200 text-gray-700 text-xs rounded-full">{s}</span>)}</div></div>}
  </div>
);

// Modern Template
const TemplateModern = ({ personal, experiences, education, skills }) => (
  <div className="p-10 min-h-[29.7cm] text-gray-800 font-sans">
    <div className="bg-indigo-600 text-white px-10 py-8 -mx-10 -mt-10 mb-8">
      <h1 className="text-4xl font-black tracking-tight mb-1">{personal.fullName || 'YOUR NAME'}</h1>
      <div className="flex flex-wrap gap-4 text-sm text-indigo-200 mt-2">
        {personal.email && <span>✉ {personal.email}</span>}
        {personal.phone && <span>📱 {personal.phone}</span>}
        {personal.location && <span>📍 {personal.location}</span>}
        {personal.linkedin && <span>🔗 {personal.linkedin}</span>}
      </div>
    </div>
    {personal.summary && <div className="mb-6"><h2 className="text-xs font-black uppercase tracking-[0.2em] text-indigo-600 mb-2">About Me</h2><p className="text-sm text-gray-600 leading-relaxed">{personal.summary}</p></div>}
    {experiences.some(e => e.role||e.company) && (
      <div className="mb-6">
        <h2 className="text-xs font-black uppercase tracking-[0.2em] text-indigo-600 mb-3">Experience</h2>
        {experiences.filter(e=>e.role||e.company).map((exp,i)=>(
          <div key={i} className="mb-4 pl-4 border-l-2 border-indigo-200">
            <div className="flex justify-between"><div><p className="font-bold text-sm">{exp.role}</p><p className="text-indigo-500 text-xs font-medium">{exp.company}</p></div><p className="text-xs text-gray-400">{exp.startDate?new Date(exp.startDate+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}):''}{exp.startDate&&' – '}{exp.current?'Present':exp.endDate?new Date(exp.endDate+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}):''}</p></div>
            {exp.bullets.filter(Boolean).length>0&&<ul className="mt-2 space-y-1">{exp.bullets.filter(Boolean).map((b,bi)=><li key={bi} className="text-xs text-gray-600 flex gap-2"><span className="text-indigo-400 mt-0.5">▸</span>{b}</li>)}</ul>}
          </div>
        ))}
      </div>
    )}
    {education.some(e=>e.school||e.degree)&&<div className="mb-6"><h2 className="text-xs font-black uppercase tracking-[0.2em] text-indigo-600 mb-3">Education</h2>{education.filter(e=>e.school||e.degree).map((edu,i)=><div key={i} className="mb-3"><p className="font-bold text-sm">{edu.degree}{edu.field?` in ${edu.field}`:''}</p><p className="text-xs text-gray-500">{edu.school}{edu.gpa?` · GPA: ${edu.gpa}`:''}</p></div>)}</div>}
    {skills.filter(Boolean).length>0&&<div><h2 className="text-xs font-black uppercase tracking-[0.2em] text-indigo-600 mb-3">Skills</h2><div className="flex flex-wrap gap-2">{skills.filter(Boolean).map((s,i)=><span key={i} className="px-3 py-1 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-full border border-indigo-200">{s}</span>)}</div></div>}
  </div>
);

// Creative Template
const TemplateCreative = ({ personal, experiences, education, skills }) => (
  <div className="p-10 min-h-[29.7cm] text-gray-800 font-sans">
    <div className="text-center mb-8">
      <div className="w-20 h-20 rounded-full bg-gradient-to-br from-pink-500 to-purple-600 flex items-center justify-center mx-auto mb-4 text-white text-2xl font-black">{personal.fullName?personal.fullName[0]:'?'}</div>
      <h1 className="text-3xl font-black mb-1 bg-gradient-to-r from-pink-600 to-purple-600 bg-clip-text text-transparent">{personal.fullName||'YOUR NAME'}</h1>
      <div className="flex flex-wrap justify-center gap-3 text-xs text-gray-500 mt-2">
        {personal.email&&<span>{personal.email}</span>}{personal.phone&&<span>·</span>}{personal.phone&&<span>{personal.phone}</span>}{personal.location&&<><span>·</span><span>{personal.location}</span></>}
      </div>
    </div>
    {personal.summary&&<div className="mb-6 bg-gradient-to-r from-pink-50 to-purple-50 rounded-xl p-4"><p className="text-sm text-gray-600 leading-relaxed italic">{personal.summary}</p></div>}
    {experiences.some(e=>e.role||e.company)&&<div className="mb-6"><h2 className="text-lg font-black text-pink-600 mb-3 flex items-center gap-2"><span className="w-8 h-0.5 bg-pink-400 inline-block"/>Experience</h2>{experiences.filter(e=>e.role||e.company).map((exp,i)=><div key={i} className="mb-4"><div className="flex justify-between"><div><p className="font-bold">{exp.role}</p><p className="text-pink-400 text-sm">{exp.company}</p></div><span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full h-fit">{exp.current?'Present':exp.endDate?new Date(exp.endDate+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}):''}</span></div>{exp.bullets.filter(Boolean).length>0&&<ul className="mt-2 space-y-1">{exp.bullets.filter(Boolean).map((b,bi)=><li key={bi} className="text-xs text-gray-600 flex gap-2"><span className="text-pink-300">●</span>{b}</li>)}</ul>}</div>)}</div>}
    {education.some(e=>e.school||e.degree)&&<div className="mb-6"><h2 className="text-lg font-black text-purple-600 mb-3 flex items-center gap-2"><span className="w-8 h-0.5 bg-purple-400 inline-block"/>Education</h2>{education.filter(e=>e.school||e.degree).map((edu,i)=><div key={i} className="mb-3"><p className="font-bold">{edu.degree}{edu.field?` in ${edu.field}`:''}</p><p className="text-sm text-gray-500">{edu.school}{edu.gpa?` · GPA: ${edu.gpa}`:''}</p></div>)}</div>}
    {skills.filter(Boolean).length>0&&<div><h2 className="text-lg font-black text-pink-600 mb-3 flex items-center gap-2"><span className="w-8 h-0.5 bg-pink-400 inline-block"/>Skills</h2><div className="flex flex-wrap gap-2">{skills.filter(Boolean).map((s,i)=><span key={i} className="px-3 py-1 bg-gradient-to-r from-pink-100 to-purple-100 text-purple-700 text-xs font-semibold rounded-full">{s}</span>)}</div></div>}
  </div>
);

// Minimal Template
const TemplateMinimal = ({ personal, experiences, education, skills }) => (
  <div className="p-12 min-h-[29.7cm] text-gray-900 font-sans bg-white">
    <div className="mb-10">
      <h1 className="text-5xl font-thin tracking-[0.1em] uppercase text-gray-900 mb-2">{personal.fullName||'YOUR NAME'}</h1>
      <div className="flex gap-4 text-xs text-gray-400 tracking-wider">
        {personal.email&&<span>{personal.email}</span>}
        {personal.phone&&<span>{personal.phone}</span>}
        {personal.location&&<span>{personal.location}</span>}
      </div>
    </div>
    {personal.summary&&<div className="mb-8 pb-8 border-b border-gray-100"><p className="text-sm text-gray-500 leading-loose max-w-lg">{personal.summary}</p></div>}
    {experiences.some(e=>e.role||e.company)&&<div className="mb-8"><h2 className="text-[10px] uppercase tracking-[0.3em] text-gray-400 mb-5">Experience</h2>{experiences.filter(e=>e.role||e.company).map((exp,i)=><div key={i} className="mb-6 grid grid-cols-[120px_1fr] gap-4"><p className="text-xs text-gray-400 pt-0.5">{exp.startDate?new Date(exp.startDate+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}):''}{exp.startDate&&<br/>}{exp.current?'Present':exp.endDate?new Date(exp.endDate+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}):''}</p><div><p className="font-semibold text-sm">{exp.role}</p><p className="text-xs text-gray-400 mb-2">{exp.company}</p>{exp.bullets.filter(Boolean).map((b,bi)=><p key={bi} className="text-xs text-gray-500 mb-1">— {b}</p>)}</div></div>)}</div>}
    {education.some(e=>e.school||e.degree)&&<div className="mb-8"><h2 className="text-[10px] uppercase tracking-[0.3em] text-gray-400 mb-5">Education</h2>{education.filter(e=>e.school||e.degree).map((edu,i)=><div key={i} className="mb-4 grid grid-cols-[120px_1fr] gap-4"><div/><div><p className="font-semibold text-sm">{edu.degree}{edu.field?` in ${edu.field}`:''}</p><p className="text-xs text-gray-400">{edu.school}{edu.gpa?` · GPA: ${edu.gpa}`:''}</p></div></div>)}</div>}
    {skills.filter(Boolean).length>0&&<div><h2 className="text-[10px] uppercase tracking-[0.3em] text-gray-400 mb-4">Skills</h2><p className="text-sm text-gray-500">{skills.filter(Boolean).join('  ·  ')}</p></div>}
  </div>
);

// Sidebar Template
const TemplateSidebar = ({ personal, experiences, education, skills }) => (
  <div className="min-h-[29.7cm] text-gray-800 font-sans flex">
    <div className="w-64 bg-teal-700 text-white p-8 flex-shrink-0">
      <div className="w-20 h-20 rounded-full bg-white/20 flex items-center justify-center text-2xl font-black mb-4">{personal.fullName?personal.fullName[0]:'?'}</div>
      <h1 className="text-xl font-bold leading-tight mb-4">{personal.fullName||'YOUR NAME'}</h1>
      <div className="space-y-2 text-xs text-teal-100 mb-8">
        {personal.email&&<p>{personal.email}</p>}
        {personal.phone&&<p>{personal.phone}</p>}
        {personal.location&&<p>{personal.location}</p>}
        {personal.linkedin&&<p>{personal.linkedin}</p>}
      </div>
      {skills.filter(Boolean).length>0&&<div><h2 className="text-[10px] uppercase tracking-[0.2em] text-teal-300 mb-3">Skills</h2><div className="flex flex-wrap gap-1.5">{skills.filter(Boolean).map((s,i)=><span key={i} className="px-2 py-0.5 bg-white/20 text-xs rounded text-white">{s}</span>)}</div></div>}
    </div>
    <div className="flex-1 p-8">
      {personal.summary&&<div className="mb-6"><h2 className="text-[10px] uppercase tracking-[0.2em] text-teal-700 mb-2 font-bold">Profile</h2><p className="text-sm text-gray-600 leading-relaxed">{personal.summary}</p></div>}
      {experiences.some(e=>e.role||e.company)&&<div className="mb-6"><h2 className="text-[10px] uppercase tracking-[0.2em] text-teal-700 mb-3 font-bold">Experience</h2>{experiences.filter(e=>e.role||e.company).map((exp,i)=><div key={i} className="mb-4"><div className="flex justify-between"><div><p className="font-bold text-sm">{exp.role}</p><p className="text-teal-600 text-xs">{exp.company}</p></div><p className="text-xs text-gray-400">{exp.current?'Present':exp.endDate?new Date(exp.endDate+'-01').toLocaleDateString('en-US',{month:'short',year:'numeric'}):''}</p></div>{exp.bullets.filter(Boolean).length>0&&<ul className="mt-1 space-y-0.5">{exp.bullets.filter(Boolean).map((b,bi)=><li key={bi} className="text-xs text-gray-600 flex gap-2"><span className="text-teal-400 mt-0.5">▸</span>{b}</li>)}</ul>}</div>)}</div>}
      {education.some(e=>e.school||e.degree)&&<div><h2 className="text-[10px] uppercase tracking-[0.2em] text-teal-700 mb-3 font-bold">Education</h2>{education.filter(e=>e.school||e.degree).map((edu,i)=><div key={i} className="mb-3"><p className="font-bold text-sm">{edu.degree}{edu.field?` in ${edu.field}`:''}</p><p className="text-xs text-gray-500">{edu.school}{edu.gpa?` · GPA: ${edu.gpa}`:''}</p></div>)}</div>}
    </div>
  </div>
);

const TEMPLATE_RENDERERS = { classic: TemplateClassic, modern: TemplateModern, creative: TemplateCreative, minimal: TemplateMinimal, sidebar: TemplateSidebar };

// ── Main Component ─────────────────────────────────────────────────────────
const ResumeBuilder = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [activeTab, setActiveTab] = useState('personal');
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [loading, setLoading] = useState(isEditing);
  const [selectedTemplate, setSelectedTemplate] = useState('classic');

  const [title, setTitle] = useState('My Resume');
  const [personal, setPersonal] = useState({ fullName: '', email: '', phone: '', linkedin: '', portfolio: '', location: '', summary: '' });
  const [experiences, setExperiences] = useState([emptyExp()]);
  const [education, setEducation] = useState([emptyEdu()]);
  const [skills, setSkills] = useState(['']);
  const [skillInput, setSkillInput] = useState('');

  // ── AI State ──────────────────────────────────────────────────────────────
  const [aiLoading, setAiLoading] = useState(false);
  const [aiLoadingLabel, setAiLoadingLabel] = useState('Generating...');
  const [aiModal, setAiModal] = useState(null); // { title, content, onApply, isSkills }
  const [aiError, setAiError] = useState('');

  useEffect(() => {
    if (!isEditing) return;
    (async () => {
      try {
        const all = await apiGetResumes();
        const found = all.find(r => String(r.id) === String(id));
        if (found) {
          setTitle(found.title);
          if (found.template) setSelectedTemplate(found.template);
          try {
            const parsed = JSON.parse(found.content || '{}');
            if (parsed.personal) setPersonal(parsed.personal);
            if (parsed.experiences?.length) setExperiences(parsed.experiences);
            if (parsed.education?.length) setEducation(parsed.education);
            if (parsed.skills?.length) setSkills(parsed.skills);
          } catch (_) {}
        }
      } catch (e) { console.error(e); }
      finally { setLoading(false); }
    })();
  }, [id, isEditing]);

  const handleSave = async () => {
    setSaving(true);
    setSaveStatus(null);
    const content = JSON.stringify({ personal, experiences, education, skills });
    const atsScore = computeAtsScore(personal, experiences, education, skills);
    try {
      if (isEditing) {
        await apiUpdateResume(id, title, content, atsScore, selectedTemplate);
      } else {
        const created = await apiCreateResume(title, content, atsScore, selectedTemplate);
        navigate(`/builder/${created.id}`, { replace: true });
      }
      setSaveStatus('saved');
      setTimeout(() => setSaveStatus(null), 3000);
    } catch (err) {
      setSaveStatus('error');
    } finally {
      setSaving(false);
    }
  };

  const updateExp = (idx, field, val) => setExperiences(prev => prev.map((e, i) => i === idx ? { ...e, [field]: val } : e));
  const addBullet = (idx) => setExperiences(prev => prev.map((e, i) => i === idx ? { ...e, bullets: [...e.bullets, ''] } : e));
  const updateBullet = (eIdx, bIdx, val) => setExperiences(prev => prev.map((e, i) => i === eIdx ? { ...e, bullets: e.bullets.map((b, bi) => bi === bIdx ? val : b) } : e));
  const removeBullet = (eIdx, bIdx) => setExperiences(prev => prev.map((e, i) => i === eIdx ? { ...e, bullets: e.bullets.filter((_, bi) => bi !== bIdx) } : e));
  const removeExp = (idx) => setExperiences(prev => prev.filter((_, i) => i !== idx));
  const updateEdu = (idx, field, val) => setEducation(prev => prev.map((e, i) => i === idx ? { ...e, [field]: val } : e));
  const removeEdu = (idx) => setEducation(prev => prev.filter((_, i) => i !== idx));

  const exportPDF = () => {
    const element = document.getElementById('resume-preview');
    if (!element) return;
    html2pdf().set({
      margin: 0, filename: `${title || 'resume'}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true },
      jsPDF: { unit: 'in', format: 'letter', orientation: 'portrait' }
    }).from(element).save();
  };

  const addSkill = () => {
    const trimmed = skillInput.trim();
    if (trimmed && !skills.includes(trimmed)) {
      setSkills(prev => [...prev.filter(Boolean), trimmed]);
      setSkillInput('');
    }
  };
  const removeSkill = (idx) => setSkills(prev => prev.filter((_, i) => i !== idx));

  // ── AI Handlers ───────────────────────────────────────────────────────────
  const withAI = async (label, fn) => {
    setAiError('');
    setAiLoadingLabel(label);
    setAiLoading(true);
    try {
      await fn();
    } catch (err) {
      setAiError(err.message || 'AI generation failed. Check your API key.');
      setTimeout(() => setAiError(''), 6000);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAiSummary = () => withAI('Crafting your summary...', async () => {
    const jobTitle = experiences[0]?.role || '';
    const result = await generateSummary(personal.fullName, jobTitle, skills.filter(Boolean));
    setAiModal({
      title: '✨ AI-Generated Summary',
      content: result,
      isSkills: false,
      onApply: (text) => {
        setPersonal(p => ({ ...p, summary: text }));
        setAiModal(null);
      }
    });
  });

  const handleAiBullets = (expIdx) => withAI('Writing achievement bullets...', async () => {
    const exp = experiences[expIdx];
    const result = await generateBullets(exp.role, exp.company, exp.bullets);
    setAiModal({
      title: `✨ AI Bullets — ${exp.role || 'Role'}`,
      content: result,
      isSkills: false,
      onApply: (bullets) => {
        setExperiences(prev => prev.map((e, i) => i === expIdx ? { ...e, bullets } : e));
        setAiModal(null);
      }
    });
  });

  const handleAiSkills = () => withAI('Suggesting relevant skills...', async () => {
    const jobTitle = experiences[0]?.role || title || 'Software Engineer';
    const result = await suggestSkills(jobTitle, skills.filter(Boolean));
    setAiModal({
      title: '✨ AI Skill Suggestions',
      content: result,
      isSkills: true,
      onApply: (selected) => {
        setSkills(prev => [...new Set([...prev.filter(Boolean), ...selected])]);
        setAiModal(null);
      }
    });
  });

  const tabs = [
    { id: 'personal',    label: 'Personal' },
    { id: 'experience',  label: 'Experience' },
    { id: 'education',   label: 'Education' },
    { id: 'skills',      label: 'Skills' },
    { id: 'template',    label: '🎨 Templates' },
  ];

  const PreviewComponent = TEMPLATE_RENDERERS[selectedTemplate] || TemplateClassic;

  if (loading) return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <RefreshCw className="w-8 h-8 text-primary animate-spin" />
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 flex flex-col lg:flex-row gap-8 min-h-[calc(100vh-80px)] slide-up">
      {/* AI Loading Overlay */}
      {aiLoading && <AiSpinner label={aiLoadingLabel} />}

      {/* AI Result Modal */}
      {aiModal && (
        <AiModal
          title={aiModal.title}
          content={aiModal.content}
          isSkills={aiModal.isSkills}
          onApply={aiModal.onApply}
          onClose={() => setAiModal(null)}
        />
      )}

      {/* AI Error Toast */}
      {aiError && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-3 bg-red-500/15 border border-red-500/30 text-red-400 px-5 py-4 rounded-xl shadow-2xl backdrop-blur-sm slide-up max-w-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <p className="text-sm">{aiError}</p>
          <button onClick={() => setAiError('')} className="ml-auto shrink-0 hover:text-red-300 transition-colors">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ── LEFT: Editor Panel ───────────────────────────────────────────── */}
      <div className="w-full lg:w-[48%] flex flex-col gap-5">
        {/* Title Row */}
        <div className="flex items-center gap-4">
          <input
            id="resume-title-input"
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            className="input text-lg font-semibold flex-1"
            placeholder="Resume title..."
          />
          <button
            id="save-resume-btn"
            onClick={handleSave}
            disabled={saving}
            className={`btn btn-primary shrink-0 flex items-center gap-2 ${saving ? 'opacity-70 cursor-not-allowed' : ''}`}
          >
            {saving
              ? <><RefreshCw className="w-4 h-4 animate-spin" /> Saving...</>
              : saveStatus === 'saved'
                ? <><CheckCircle className="w-4 h-4" /> Saved!</>
                : saveStatus === 'error'
                  ? <><AlertCircle className="w-4 h-4" /> Error</>
                  : <><Save className="w-4 h-4" /> Save</>}
          </button>
        </div>

        {/* Tabs */}
        <div className="flex overflow-x-auto gap-2 scrollbar-hide">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-5 py-2.5 rounded-xl whitespace-nowrap transition-all font-semibold text-sm ${activeTab === tab.id
                ? 'bg-primary text-white shadow-lg shadow-primary/30'
                : 'glass text-text-secondary hover:text-text-primary'}`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Form Panel */}
        <div className="glass rounded-2xl p-6 flex-1 overflow-y-auto custom-scrollbar max-h-[70vh]">

          {/* ── PERSONAL TAB ── */}
          {activeTab === 'personal' && (
            <div className="space-y-5 fade-in">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Field label="Full Name"><input type="text" className="input" placeholder="John Doe" value={personal.fullName} onChange={e => setPersonal({ ...personal, fullName: e.target.value })} /></Field>
                <Field label="Email"><input type="email" className="input" placeholder="name@example.com" value={personal.email} onChange={e => setPersonal({ ...personal, email: e.target.value })} /></Field>
                <Field label="Phone"><input type="tel" className="input" placeholder="+91 555 000 0000" value={personal.phone} onChange={e => setPersonal({ ...personal, phone: e.target.value })} /></Field>
                <Field label="Location"><input type="text" className="input" placeholder="City, State" value={personal.location} onChange={e => setPersonal({ ...personal, location: e.target.value })} /></Field>
                <Field label="LinkedIn"><input type="url" className="input" placeholder="linkedin.com/in/name" value={personal.linkedin} onChange={e => setPersonal({ ...personal, linkedin: e.target.value })} /></Field>
                <Field label="Portfolio / GitHub"><input type="url" className="input" placeholder="github.com/name" value={personal.portfolio} onChange={e => setPersonal({ ...personal, portfolio: e.target.value })} /></Field>
              </div>
              <Field label="Professional Summary">
                <div className="relative">
                  <textarea
                    className="input min-h-[120px] resize-y pr-24"
                    placeholder="Experienced software engineer with 5+ years building scalable web apps..."
                    value={personal.summary}
                    onChange={e => setPersonal({ ...personal, summary: e.target.value })}
                  />
                  <button
                    id="ai-summary-btn"
                    onClick={handleAiSummary}
                    className="absolute right-3 top-3 text-xs text-primary flex items-center gap-1 hover:text-accent transition-colors bg-bg-primary/80 px-2 py-1 rounded-lg border border-primary/30 hover:border-accent/50"
                  >
                    <Sparkles className="w-3 h-3" /> AI
                  </button>
                </div>
                <p className="text-xs text-text-secondary mt-1">Click <span className="text-primary font-semibold">✨ AI</span> to generate a professional summary automatically.</p>
              </Field>
            </div>
          )}

          {/* ── EXPERIENCE TAB ── */}
          {activeTab === 'experience' && (
            <SectionCard onAdd={() => setExperiences(prev => [...prev, emptyExp()])} addLabel="Add Experience">
              {experiences.map((exp, idx) => (
                <div key={exp._id} className="border border-white/10 rounded-xl p-4 space-y-3 bg-bg-primary/30 fade-in">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-text-secondary uppercase tracking-widest">Experience {idx + 1}</span>
                    {experiences.length > 1 && <button onClick={() => removeExp(idx)} className="text-red-400 hover:text-red-300 transition-colors p-1"><Trash2 className="w-4 h-4" /></button>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="Job Title"><input type="text" className="input text-sm" placeholder="Full Stack Developer" value={exp.role} onChange={e => updateExp(idx, 'role', e.target.value)} /></Field>
                    <Field label="Company"><input type="text" className="input text-sm" placeholder="Google" value={exp.company} onChange={e => updateExp(idx, 'company', e.target.value)} /></Field>
                    <Field label="Start Date"><input type="month" className="input text-sm" value={exp.startDate} onChange={e => updateExp(idx, 'startDate', e.target.value)} /></Field>
                    <Field label="End Date"><input type="month" className="input text-sm" value={exp.endDate} disabled={exp.current} onChange={e => updateExp(idx, 'endDate', e.target.value)} /></Field>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-text-secondary cursor-pointer select-none"><input type="checkbox" checked={exp.current} onChange={e => updateExp(idx, 'current', e.target.checked)} className="accent-primary" /> Currently working here</label>
                  <Field label="Key Achievements / Bullets">
                    <div className="space-y-2">
                      {exp.bullets.map((b, bi) => (
                        <div key={bi} className="flex gap-2">
                          <input type="text" className="input text-sm flex-1" placeholder="Led development of scalable microservices..." value={b} onChange={e => updateBullet(idx, bi, e.target.value)} />
                          {exp.bullets.length > 1 && <button onClick={() => removeBullet(idx, bi)} className="text-red-400 hover:text-red-300 transition-colors shrink-0"><Trash2 className="w-4 h-4" /></button>}
                        </div>
                      ))}
                      <div className="flex items-center gap-3 pt-1">
                        <button onClick={() => addBullet(idx)} className="text-xs text-primary hover:text-accent flex items-center gap-1 transition-colors">
                          <Plus className="w-3 h-3" /> Add bullet
                        </button>
                        <button
                          id={`ai-bullets-btn-${idx}`}
                          onClick={() => handleAiBullets(idx)}
                          disabled={!exp.role && !exp.company}
                          className="text-xs text-primary hover:text-accent flex items-center gap-1 transition-colors disabled:opacity-40 disabled:cursor-not-allowed border border-primary/30 rounded-lg px-2 py-1 hover:border-accent/50"
                        >
                          <Wand2 className="w-3 h-3" /> AI Bullets
                        </button>
                      </div>
                    </div>
                  </Field>
                </div>
              ))}
            </SectionCard>
          )}

          {/* ── EDUCATION TAB ── */}
          {activeTab === 'education' && (
            <SectionCard onAdd={() => setEducation(prev => [...prev, emptyEdu()])} addLabel="Add Education">
              {education.map((edu, idx) => (
                <div key={edu._id} className="border border-white/10 rounded-xl p-4 space-y-3 bg-bg-primary/30 fade-in">
                  <div className="flex justify-between items-center">
                    <span className="text-sm font-bold text-text-secondary uppercase tracking-widest">Education {idx + 1}</span>
                    {education.length > 1 && <button onClick={() => removeEdu(idx)} className="text-red-400 hover:text-red-300 transition-colors p-1"><Trash2 className="w-4 h-4" /></button>}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Field label="School / University"><input type="text" className="input text-sm" placeholder="MIT, IIT, NIT..." value={edu.school} onChange={e => updateEdu(idx, 'school', e.target.value)} /></Field>
                    <Field label="Degree"><input type="text" className="input text-sm" placeholder="B.Tech / M.Tech..." value={edu.degree} onChange={e => updateEdu(idx, 'degree', e.target.value)} /></Field>
                    <Field label="Field of Study"><input type="text" className="input text-sm" placeholder="Computer Science" value={edu.field} onChange={e => updateEdu(idx, 'field', e.target.value)} /></Field>
                    <Field label="CGPA (optional)"><input type="text" className="input text-sm" placeholder="9.1 / 10" value={edu.gpa} onChange={e => updateEdu(idx, 'gpa', e.target.value)} /></Field>
                    <Field label="Start Date"><input type="month" className="input text-sm" value={edu.startDate} onChange={e => updateEdu(idx, 'startDate', e.target.value)} /></Field>
                    <Field label="End Date"><input type="month" className="input text-sm" value={edu.endDate} onChange={e => updateEdu(idx, 'endDate', e.target.value)} /></Field>
                  </div>
                </div>
              ))}
            </SectionCard>
          )}

          {/* ── SKILLS TAB ── */}
          {activeTab === 'skills' && (
            <div className="space-y-5 fade-in">
              {/* AI Suggest Banner */}
              <div className="flex items-center justify-between p-4 rounded-xl bg-primary/10 border border-primary/20">
                <div>
                  <p className="text-sm font-semibold text-text-primary">✨ AI Skill Suggestions</p>
                  <p className="text-xs text-text-secondary mt-0.5">Let AI suggest relevant skills for your role</p>
                </div>
                <button
                  id="ai-skills-btn"
                  onClick={handleAiSkills}
                  className="btn btn-primary text-xs px-4 py-2 shrink-0 flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Suggest Skills
                </button>
              </div>

              <Field label="Add a Skill Manually">
                <div className="flex gap-2">
                  <input type="text" className="input flex-1" placeholder="e.g. React, Spring Boot, Docker..." value={skillInput} onChange={e => setSkillInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && addSkill()} />
                  <button onClick={addSkill} className="btn btn-primary shrink-0"><Plus className="w-4 h-4" /> Add</button>
                </div>
                <p className="text-xs text-text-secondary mt-1">Press Enter or click Add to insert a skill</p>
              </Field>
              {skills.filter(Boolean).length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-text-secondary uppercase tracking-wider mb-3">Your Skills</p>
                  <div className="flex flex-wrap gap-2">
                    {skills.filter(Boolean).map((skill, idx) => (
                      <span key={idx} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-primary/20 border border-primary/30 text-primary text-sm font-medium">
                        {skill}
                        <button onClick={() => removeSkill(idx)} className="hover:text-red-400 transition-colors">×</button>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── TEMPLATE TAB ── */}
          {activeTab === 'template' && (
            <div className="space-y-5 fade-in">
              <div>
                <p className="text-sm font-semibold text-text-primary mb-1">Choose a Resume Template</p>
                <p className="text-xs text-text-secondary mb-5">Select a template to instantly change your resume's look in the preview panel.</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2 gap-4">
                  {TEMPLATES.map(tpl => (
                    <button
                      key={tpl.id}
                      onClick={() => setSelectedTemplate(tpl.id)}
                      className={`relative rounded-2xl overflow-hidden border-2 transition-all duration-200 group ${selectedTemplate === tpl.id ? 'border-primary shadow-lg shadow-primary/30 scale-[1.02]' : 'border-white/10 hover:border-primary/40'}`}
                    >
                      <div className="h-32 flex flex-col" style={{ background: tpl.id === 'modern' ? '#6366f1' : tpl.id === 'creative' ? 'linear-gradient(135deg,#ec4899,#8b5cf6)' : tpl.id === 'sidebar' ? '#0f766e' : '#f9fafb' }}>
                        <div className="flex-1 flex items-center justify-center">
                          <Layout className="w-8 h-8 opacity-30" style={{ color: tpl.id === 'minimal' ? '#374151' : 'white' }} />
                        </div>
                      </div>
                      <div className="bg-bg-secondary px-4 py-3 flex items-center justify-between">
                        <span className="font-semibold text-sm">{tpl.label}</span>
                        {selectedTemplate === tpl.id && <CheckCircle className="w-4 h-4 text-primary" />}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
              <div className="bg-primary/10 border border-primary/20 rounded-xl p-4 text-sm text-text-secondary">
                <p className="text-primary font-semibold mb-1">💡 Tip</p>
                <p>Switch to the Preview panel on the right to see how your template looks. Templates are saved with your resume.</p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── RIGHT: Live Preview ──────────────────────────────────────────── */}
      <div className="w-full lg:w-[52%] flex flex-col gap-5">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <Eye className="w-5 h-5 text-primary" /> Live Preview
            <span className="text-xs font-normal text-text-secondary capitalize bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full">{selectedTemplate}</span>
          </h2>
          <button onClick={exportPDF} className="btn glass border-bg-tertiary text-sm px-4 py-2 flex items-center gap-2 hover:bg-bg-tertiary transition-colors">
            <Download className="w-4 h-4" /> Export PDF
          </button>
        </div>

        <div className="flex-1 bg-white rounded-2xl shadow-2xl overflow-y-auto custom-scrollbar text-black">
          <div id="resume-preview">
            <PreviewComponent personal={personal} experiences={experiences} education={education} skills={skills} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default ResumeBuilder;
