import { useState, useEffect } from 'react';
import { FileText, Plus, BarChart2, Download, Trash2, Edit3, AlertCircle, RefreshCw, Clock, Target } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiGetResumes, apiDeleteResume } from '../services/api';

const Dashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [resumes, setResumes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deletingId, setDeletingId] = useState(null);

  const fetchResumes = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await apiGetResumes();
      setResumes(data || []);
    } catch (err) {
      setError(err.message || 'Failed to load resumes.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchResumes(); }, []);

  const handleDelete = async (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!window.confirm('Delete this resume? This cannot be undone.')) return;
    setDeletingId(id);
    try {
      await apiDeleteResume(id);
      setResumes((prev) => prev.filter((r) => r.id !== id));
    } catch (err) {
      alert('Failed to delete resume: ' + err.message);
    } finally {
      setDeletingId(null);
    }
  };

  const handleEdit = (id, e) => {
    e.preventDefault();
    e.stopPropagation();
    navigate(`/builder/${id}`);
  };

  const avgAts = resumes.length > 0
    ? Math.round(resumes.filter(r => r.atsScore).reduce((acc, r) => acc + r.atsScore, 0) / resumes.filter(r => r.atsScore).length) || '--'
    : '--';

  const formatDate = (dateStr) => {
    if (!dateStr) return 'Recently';
    const d = new Date(dateStr);
    const now = new Date();
    const diff = Math.floor((now - d) / 1000);
    if (diff < 60) return 'Just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
    return d.toLocaleDateString();
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-12 slide-up">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-10">
        <div>
          <h1 className="text-3xl font-bold mb-1">
            Welcome back, <span className="bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">{user?.name?.split(' ')[0] || 'User'}</span> 👋
          </h1>
          <p className="text-text-secondary">Manage your resumes and track your ATS performance.</p>
        </div>
        <Link to="/builder" id="new-resume-btn" className="btn btn-primary flex items-center gap-2 shrink-0">
          <Plus className="w-5 h-5" />
          New Resume
        </Link>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-12">
        <div className="glass card flex items-center gap-6">
          <div className="bg-primary/20 p-4 rounded-xl shrink-0">
            <FileText className="text-primary w-8 h-8" />
          </div>
          <div>
            <h3 className="text-3xl font-bold">{loading ? '—' : resumes.length}</h3>
            <p className="text-text-secondary text-sm">Total Resumes</p>
          </div>
        </div>

        <div className="glass card flex items-center gap-6">
          <div className="bg-accent/20 p-4 rounded-xl shrink-0">
            <BarChart2 className="text-accent w-8 h-8" />
          </div>
          <div>
            <h3 className="text-3xl font-bold">{loading ? '—' : (typeof avgAts === 'number' ? `${avgAts}%` : '--')}</h3>
            <p className="text-text-secondary text-sm">Avg. ATS Score</p>
          </div>
        </div>

        <div className="glass card flex items-center gap-6">
          <div className="bg-green-500/20 p-4 rounded-xl shrink-0">
            <Target className="text-green-400 w-8 h-8" />
          </div>
          <div>
            <h3 className="text-3xl font-bold">{loading ? '—' : resumes.filter(r => (r.atsScore || 0) >= 80).length}</h3>
            <p className="text-text-secondary text-sm">High-Score Resumes</p>
          </div>
        </div>
      </div>

      {/* Resume Grid */}
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">My Resumes</h2>
        {!loading && resumes.length > 0 && (
          <button onClick={fetchResumes} className="text-sm text-text-secondary hover:text-primary flex items-center gap-1 transition-colors">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        )}
      </div>

      {/* Error State */}
      {error && (
        <div className="flex items-center gap-3 bg-red-500/15 border border-red-500/30 text-red-400 px-5 py-4 rounded-xl mb-6">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
          <button onClick={fetchResumes} className="ml-auto text-sm underline hover:no-underline">Retry</button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map(i => (
            <div key={i} className="glass card animate-pulse">
              <div className="h-10 w-10 bg-bg-tertiary rounded-lg mb-4" />
              <div className="h-4 bg-bg-tertiary rounded w-3/4 mb-2" />
              <div className="h-3 bg-bg-tertiary rounded w-1/2 mb-6" />
              <div className="h-px bg-bg-tertiary mb-4" />
              <div className="h-3 bg-bg-tertiary rounded w-full" />
            </div>
          ))}
        </div>
      )}

      {/* Resume Cards */}
      {!loading && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {resumes.map((resume) => (
            <div
              key={resume.id}
              onClick={() => navigate(`/builder/${resume.id}`)}
              className="glass card group hover:border-primary/50 cursor-pointer transition-all duration-200 hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/10"
            >
              <div className="flex justify-between items-start mb-4">
                <div className="bg-bg-tertiary p-3 rounded-lg">
                  <FileText className="text-primary w-6 h-6" />
                </div>
                <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    id={`edit-resume-${resume.id}`}
                    title="Edit"
                    onClick={(e) => handleEdit(resume.id, e)}
                    className="p-2 hover:bg-bg-tertiary rounded-lg text-text-secondary hover:text-primary transition-colors"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    id={`delete-resume-${resume.id}`}
                    title="Delete"
                    onClick={(e) => handleDelete(resume.id, e)}
                    disabled={deletingId === resume.id}
                    className="p-2 hover:bg-bg-tertiary rounded-lg text-text-secondary hover:text-red-400 transition-colors disabled:opacity-50"
                  >
                    {deletingId === resume.id
                      ? <RefreshCw className="w-4 h-4 animate-spin" />
                      : <Trash2 className="w-4 h-4" />
                    }
                  </button>
                </div>
              </div>

              <h3 className="text-lg font-semibold mb-1 line-clamp-1">{resume.title}</h3>
              <p className="text-sm text-text-secondary mb-4 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Updated {formatDate(resume.updatedAt)}
              </p>

              <div className="flex items-center justify-between pt-4 border-t border-bg-tertiary">
                <span className="text-sm text-text-secondary">ATS Score</span>
                {resume.atsScore != null ? (
                  <span className={`text-sm font-bold px-2.5 py-1 rounded-full ${
                    resume.atsScore >= 90 ? 'bg-green-500/20 text-green-400' :
                    resume.atsScore >= 75 ? 'bg-yellow-500/20 text-yellow-400' :
                    'bg-red-500/20 text-red-400'
                  }`}>
                    {resume.atsScore}/100
                  </span>
                ) : (
                  <span className="text-xs text-text-secondary px-2.5 py-1 bg-bg-tertiary rounded-full">Not analyzed</span>
                )}
              </div>
            </div>
          ))}

          {/* Create New Card */}
          <Link
            to="/builder"
            id="create-resume-card"
            className="glass card border-dashed border-2 border-bg-tertiary flex flex-col items-center justify-center text-text-secondary hover:text-primary hover:border-primary/50 hover:bg-primary/5 transition-all cursor-pointer min-h-[220px] group"
          >
            <div className="w-14 h-14 rounded-2xl bg-bg-tertiary group-hover:bg-primary/20 flex items-center justify-center mb-4 transition-colors">
              <Plus className="w-7 h-7" />
            </div>
            <span className="font-semibold text-base">Create New Resume</span>
            <span className="text-xs mt-1 opacity-70">Start from scratch</span>
          </Link>
        </div>
      )}

      {/* Empty State */}
      {!loading && !error && resumes.length === 0 && (
        <div className="flex flex-col items-center justify-center py-24 text-center">
          <div className="w-20 h-20 bg-primary/10 rounded-2xl flex items-center justify-center mb-6">
            <FileText className="w-10 h-10 text-primary/50" />
          </div>
          <h3 className="text-xl font-semibold mb-2">No resumes yet</h3>
          <p className="text-text-secondary mb-8 max-w-sm">Create your first AI-powered resume and land your dream job faster.</p>
          <Link to="/builder" className="btn btn-primary px-8 py-3">
            <Plus className="w-5 h-5" /> Build Your First Resume
          </Link>
        </div>
      )}
    </div>
  );
};

export default Dashboard;
