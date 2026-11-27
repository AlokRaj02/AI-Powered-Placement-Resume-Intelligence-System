import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { AuthContext } from '../../context/AuthContext';
import AuthModal from '../auth/AuthModal';
import {
  Briefcase, CheckCircle, XCircle, Award, BookOpen, Search,
  ShieldAlert, Sparkles, RefreshCw, Lock, Edit3, Send,
  Sliders, Layers, ExternalLink, FileCheck, GraduationCap, LogOut, ShieldCheck
} from 'lucide-react';
import './PlacementModule.css';

const DJANGO_API_BASE = import.meta.env.VITE_DJANGO_API_BASE || '/api/p06';

const PlacementModule = () => {
  const navigate = useNavigate();
  const { user, token, logout, isAdmin } = useContext(AuthContext);
  const studentId = user ? (user.id || user._id || user.email) : null;

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');

  const [activeTab, setActiveTab] = useState('drives'); // 'drives' | 'applications' | 'simulator'
  const [drives, setDrives] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [studentOverview, setStudentOverview] = useState(null);
  const [selectedDriveEval, setSelectedDriveEval] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [toast, setToast] = useState('');

  // Applications State
  const [applications, setApplications] = useState([]);
  const [appsLoading, setAppsLoading] = useState(false);

  // Edit Profile Modal State
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    student_name: '',
    department: '',
    cgpa: '8.0',
    skillsText: '',
    certificationsText: ''
  });
  const [profileSaving, setProfileSaving] = useState(false);

  // What-If Simulator State
  const [simCgpa, setSimCgpa] = useState('8.5');
  const [simDepartment, setSimDepartment] = useState('Computer Science');
  const [simAddedSkills, setSimAddedSkills] = useState('Docker, Python, Machine Learning');
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const getAuthHeaders = () => {
    const t = token || localStorage.getItem('token');
    return t ? { headers: { Authorization: `Bearer ${t}` } } : {};
  };

  const latestResumeAnalysis = (() => {
    try {
      return JSON.parse(localStorage.getItem('latest_analysis') || 'null');
    } catch {
      return null;
    }
  })();

  const loadData = async () => {
    if (!user || isAdmin || !studentId) return;
    setLoading(true);
    setError(null);
    try {
      const [driveRes, overviewRes] = await Promise.all([
        axios.get(`${DJANGO_API_BASE}/drives${searchQuery ? `?q=${encodeURIComponent(searchQuery)}` : ''}`, getAuthHeaders()),
        axios.get(
          `${DJANGO_API_BASE}/overview/${encodeURIComponent(studentId)}${user?.username ? `?name=${encodeURIComponent(user.username)}` : ''}`,
          getAuthHeaders()
        )
      ]);
      setDrives(driveRes.data);
      setStudentOverview(overviewRes.data);
      if (overviewRes.data?.profile) {
        setSimCgpa(String(overviewRes.data.profile.cgpa || '8.0'));
        setSimDepartment(overviewRes.data.profile.department || 'Computer Science');
      }
    } catch (err) {
      console.error('Error fetching placement data:', err);
      setError(err.response?.data?.error || 'Could not connect to Student Placement API. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const fetchApplications = async () => {
    if (!user || isAdmin || !studentId) return;
    setAppsLoading(true);
    try {
      const res = await axios.get(`${DJANGO_API_BASE}/applications/${encodeURIComponent(studentId)}`, getAuthHeaders());
      setApplications(res.data.applications || []);
    } catch (err) {
      console.error('Error fetching applications:', err);
    } finally {
      setAppsLoading(false);
    }
  };

  useEffect(() => {
    if (user && !isAdmin && studentId) {
      loadData();
      fetchApplications();
    }
  }, [user, isAdmin, studentId]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadData();
  };

  const handleViewDriveDetails = async (driveId) => {
    try {
      const evalRes = await axios.get(`${DJANGO_API_BASE}/evaluate/${encodeURIComponent(studentId)}/${driveId}`, getAuthHeaders());
      setSelectedDriveEval(evalRes.data);
    } catch (err) {
      console.error('Error fetching drive evaluation:', err);
      showToast('Failed to load drive details.');
    }
  };

  const handleApplyToDrive = async (driveId) => {
    try {
      const res = await axios.post(
        `${DJANGO_API_BASE}/applications/apply`,
        { student_id: studentId, drive_id: driveId },
        getAuthHeaders()
      );
      showToast(res.data.message || 'Application submitted!');
      await Promise.all([loadData(), fetchApplications()]);
    } catch (err) {
      showToast(err.response?.data?.error || 'Could not apply to drive.');
    }
  };

  const handleOpenEditProfile = () => {
    const p = studentOverview?.profile || {};
    const skillsStr = Object.entries(p.skills || {})
      .map(([k, v]) => `${k}:${v}`)
      .join(', ');
    setProfileForm({
      student_name: p.student_name || user?.username || 'Student',
      department: p.department || 'Computer Science',
      cgpa: String(p.cgpa ?? 8.0),
      skillsText: skillsStr,
      certificationsText: (p.certifications || []).join(', ')
    });
    setIsEditProfileOpen(true);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setProfileSaving(true);
    try {
      const parsedSkills = {};
      profileForm.skillsText.split(',').forEach((entry) => {
        const trimmed = entry.trim();
        if (!trimmed) return;
        const [rawName, rawScore] = trimmed.split(':');
        const name = (rawName || '').trim();
        if (name) {
          const score = Math.min(100, Math.max(10, parseInt(rawScore, 10) || 80));
          parsedSkills[name] = score;
        }
      });
      const certs = profileForm.certificationsText
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean);

      await axios.post(
        `${DJANGO_API_BASE}/profile/${encodeURIComponent(studentId)}`,
        {
          student_name: profileForm.student_name.trim(),
          email: user?.email,
          department: profileForm.department.trim(),
          cgpa: parseFloat(profileForm.cgpa) || 0,
          skills: parsedSkills,
          certifications: certs
        },
        getAuthHeaders()
      );
      setIsEditProfileOpen(false);
      showToast('Your profile was updated & eligibility recalculated!');
      await loadData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSyncFromResume = async () => {
    if (!latestResumeAnalysis) {
      return showToast('Run a Resume Analysis on the Hub first to sync skills!');
    }
    try {
      const res = await axios.post(
        `${DJANGO_API_BASE}/profile/${encodeURIComponent(studentId)}/sync-resume`,
        {
          student_name: studentOverview?.profile?.student_name || user?.username,
          skills_breakdown: latestResumeAnalysis.skills_breakdown || [],
          cv_explanations: latestResumeAnalysis.cv_explanations || []
        },
        getAuthHeaders()
      );
      showToast(res.data.message || 'Skills synced from your latest resume!');
      await loadData();
    } catch (err) {
      showToast(err.response?.data?.error || 'Failed to sync skills from resume.');
    }
  };

  const handleRunSimulator = async (e) => {
    e.preventDefault();
    setSimLoading(true);
    try {
      const res = await axios.post(
        `${DJANGO_API_BASE}/what-if/${encodeURIComponent(studentId)}`,
        {
          cgpa: parseFloat(simCgpa) || 0,
          department: simDepartment,
          added_skills: simAddedSkills.split(',').map((s) => s.trim()).filter(Boolean)
        },
        getAuthHeaders()
      );
      setSimResult(res.data);
    } catch (err) {
      showToast(err.response?.data?.error || 'Simulation failed.');
    } finally {
      setSimLoading(false);
    }
  };

  const statusBadgeColor = (st) => {
    switch (st) {
      case 'SELECTED': return { bg: 'rgba(16, 185, 129, 0.2)', color: '#10b981' };
      case 'INTERVIEW':
      case 'ONLINE_TEST':
      case 'SHORTLISTED': return { bg: 'rgba(56, 189, 248, 0.2)', color: '#38bdf8' };
      case 'REJECTED': return { bg: 'rgba(244, 63, 94, 0.2)', color: '#f43f5e' };
      default: return { bg: 'rgba(99, 102, 241, 0.2)', color: '#818cf8' };
    }
  };

  // 1. If not logged in: require Student Login
  if (!user) {
    return (
      <div style={{ maxWidth: '540px', margin: '3.5rem auto', padding: '1rem' }} className="animate-fade-in">
        <div className="card text-center" style={{ padding: '3rem 2rem', borderRadius: '16px', border: '1px solid var(--border-color)', background: 'var(--card-bg)' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: '16px', background: 'rgba(16, 185, 129, 0.12)', border: '1px solid rgba(16, 185, 129, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
            <GraduationCap size={32} color="#10b981" />
          </div>
          <h2 style={{ fontSize: '1.6rem', fontWeight: 800, marginBottom: '0.6rem' }}>
            Student Placement Portal
          </h2>
          <p className="text-muted" style={{ fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '1.75rem' }}>
            Sign in with your <strong>Student account</strong> to verify your skills, edit your academic profile, check drive eligibility, and apply to campus placements.
          </p>

          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
            <button
              onClick={() => { setAuthMode('login'); setIsAuthOpen(true); }}
              className="btn btn-primary"
              style={{ padding: '0.75rem 1.5rem', borderRadius: '8px', fontWeight: 700 }}
            >
              Student Sign In
            </button>
            <button
              onClick={() => { setAuthMode('register'); setIsAuthOpen(true); }}
              className="btn btn-outline"
              style={{ padding: '0.75rem 1.5rem', borderRadius: '8px', fontWeight: 600 }}
            >
              Register as Student
            </button>
          </div>

          <div style={{ borderTop: '1px solid var(--border-color)', paddingTop: '1rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Are you a Placement Cell Teacher or Authority?{' '}
            <button
              onClick={() => navigate('/placement/admin')}
              style={{ background: 'none', border: 'none', color: '#818cf8', fontWeight: 700, cursor: 'pointer', textDecoration: 'underline', padding: 0 }}
            >
              Go to Teacher / Authority Portal
            </button>
          </div>
        </div>
        <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} initialMode={authMode} initialRole="user" />
      </div>
    );
  }

  // 2. If logged in as Teacher / Authority: direct to Authority Portal
  if (isAdmin) {
    return (
      <div style={{ maxWidth: '540px', margin: '3.5rem auto', padding: '1rem' }} className="animate-fade-in">
        <div className="card text-center" style={{ padding: '3rem 2rem', borderRadius: '16px', border: '1px solid rgba(99, 102, 241, 0.3)', background: 'var(--card-bg)' }}>
          <div style={{ width: '64px', height: '64px', borderRadius: '16px', background: 'rgba(99, 102, 241, 0.12)', border: '1px solid rgba(99, 102, 241, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.5rem' }}>
            <ShieldCheck size={32} color="#818cf8" />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, marginBottom: '0.6rem' }}>
            Signed In as Placement Authority
          </h2>
          <p className="text-muted" style={{ fontSize: '0.9rem', lineHeight: 1.6, marginBottom: '1.5rem' }}>
            You are logged in as <strong>{user.email}</strong>. Company drives, candidate registers, and eligibility controls are managed inside the Teacher / Authority Portal.
          </p>
          <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <button onClick={() => navigate('/placement/admin')} className="btn btn-primary" style={{ padding: '0.7rem 1.4rem', borderRadius: '8px', fontWeight: 700 }}>
              Open Authority Portal
            </button>
            <button onClick={logout} className="btn btn-outline" style={{ padding: '0.7rem 1.2rem', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
              <LogOut size={15} /> Switch to Student
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="placement-container animate-fade-in">
      {toast && (
        <div style={{
          position: 'fixed', bottom: '24px', right: '24px', zIndex: 2000,
          background: '#1e293b', border: '1px solid #6366f1', color: '#f8fafc',
          padding: '0.85rem 1.25rem', borderRadius: '10px', boxShadow: '0 10px 25px rgba(0,0,0,0.4)',
          fontWeight: 600, fontSize: '0.88rem'
        }}>
          {toast}
        </div>
      )}

      {/* Student Header Banner */}
      <div className="placement-header">
        <div>
          <h1 className="placement-title">
            <GraduationCap size={28} color="var(--primary-color, #6366f1)" />
            Student Placement Portal
          </h1>
          <p className="placement-subtitle">
            Verify & update your own skills, check eligibility against approved drives, apply, and track your application status.
          </p>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div className="tab-nav" style={{ flexWrap: 'wrap' }}>
            <button
              className={`tab-btn ${activeTab === 'drives' ? 'active' : ''}`}
              onClick={() => setActiveTab('drives')}
            >
              <Briefcase size={16} /> Approved Drives ({studentOverview?.evaluations?.length || 0})
            </button>
            <button
              className={`tab-btn ${activeTab === 'applications' ? 'active' : ''}`}
              onClick={() => { setActiveTab('applications'); fetchApplications(); }}
            >
              <FileCheck size={16} /> My Applications ({applications.length})
            </button>
            <button
              className={`tab-btn ${activeTab === 'simulator' ? 'active' : ''}`}
              onClick={() => setActiveTab('simulator')}
            >
              <Sliders size={16} /> What-If Simulator
            </button>
          </div>
          <button onClick={loadData} className="btn btn-outline" style={{ padding: '0.5rem', borderRadius: '8px' }} title="Refresh Data">
            <RefreshCw size={16} />
          </button>
        </div>
      </div>

      {error && (
        <div style={{ background: 'rgba(244, 63, 94, 0.1)', border: '1px solid rgba(244, 63, 94, 0.3)', color: '#f43f5e', padding: '1rem', borderRadius: '8px', marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <ShieldAlert size={20} />
          <span>{error}</span>
        </div>
      )}

      {/* Student's Own Profile Card */}
      {studentOverview?.profile && (
        <div className="profile-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary, #94a3b8)', fontWeight: 600 }}>MY VERIFIED STUDENT PROFILE</div>
            <div style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text-color, #f8fafc)' }}>
              {studentOverview.profile.student_name}{' '}
              <span style={{ fontSize: '0.85rem', color: 'var(--primary-color, #6366f1)', fontWeight: 500 }}>
                ({studentOverview.profile.department})
              </span>
            </div>
            <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary, #94a3b8)', marginTop: '0.2rem' }}>
              CGPA: <strong style={{ color: '#10b981' }}>{studentOverview.profile.cgpa}</strong> | Account: <code>{user.email}</code>
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.65rem', flexWrap: 'wrap' }}>
              <button onClick={handleOpenEditProfile} className="btn btn-outline" style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                <Edit3 size={13} /> Edit My Profile & Skills
              </button>
              <button
                onClick={handleSyncFromResume}
                className="btn btn-outline"
                style={{ fontSize: '0.78rem', padding: '0.35rem 0.7rem', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '0.35rem', borderColor: 'rgba(16,185,129,0.4)', color: '#10b981' }}
                title={latestResumeAnalysis ? 'Import skills from your latest Resume Analysis' : 'Scan a resume on the Hub first'}
              >
                <Sparkles size={13} /> Sync Skills from My Resume
              </button>
            </div>
          </div>
          <div style={{ maxWidth: '580px' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary, #94a3b8)', marginBottom: '0.3rem' }}>MY SKILLS</div>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              {Object.entries(studentOverview.profile.skills || {}).map(([skill, prof]) => (
                <span key={skill} className="skill-tag matched">
                  {skill} ({prof}%)
                </span>
              ))}
            </div>
            {studentOverview.profile.certifications?.length > 0 && (
              <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.5rem' }}>
                <strong>Certifications:</strong> {studentOverview.profile.certifications.join(', ')}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: PLACEMENT DRIVES */}
      {activeTab === 'drives' && (
        <>
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
              <input
                type="text"
                placeholder="Search approved drives by company, role, or required skill..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{
                  width: '100%', padding: '0.65rem 1rem 0.65rem 2.5rem',
                  background: 'var(--card-bg, #1e293b)', border: '1px solid var(--border-color, rgba(255,255,255,0.1))',
                  borderRadius: '8px', color: 'var(--text-color, #fff)', outline: 'none'
                }}
              />
            </div>
            <button type="submit" className="btn btn-primary" style={{ padding: '0.65rem 1.25rem', borderRadius: '8px' }}>
              Search
            </button>
          </form>

          {loading ? (
            <div style={{ textAlign: 'center', padding: '3rem', color: '#94a3b8' }}>
              <RefreshCw size={24} className="spin" style={{ animation: 'spin 1s linear infinite' }} />
              <p style={{ marginTop: '0.5rem' }}>Checking your eligibility & readiness across drives...</p>
            </div>
          ) : (
            <div className="drives-grid">
              {studentOverview?.evaluations?.filter((item) => {
                if (!searchQuery.trim()) return true;
                const q = searchQuery.toLowerCase();
                const d = item.drive;
                return (
                  d.company_name.toLowerCase().includes(q) ||
                  d.role_title.toLowerCase().includes(q) ||
                  (d.mandatory_skills || []).some((s) => s.toLowerCase().includes(q)) ||
                  (d.preferred_skills || []).some((s) => s.toLowerCase().includes(q))
                );
              }).map((item) => {
                const { drive, eligibility, readiness, application } = item;
                const isEligible = eligibility?.is_eligible;
                const appBadge = application ? statusBadgeColor(application.status) : null;

                return (
                  <div key={drive.id} className="drive-card">
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.75rem', gap: '0.5rem' }}>
                        <div>
                          <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 700, color: 'var(--text-color, #f8fafc)' }}>
                            {drive.company_name}
                          </h3>
                          <div style={{ fontSize: '0.85rem', color: 'var(--primary-color, #6366f1)', fontWeight: 600 }}>
                            {drive.role_title}
                          </div>
                        </div>
                        <span className={isEligible ? 'badge-eligible' : 'badge-ineligible'}>
                          {isEligible ? <CheckCircle size={14} /> : <XCircle size={14} />}
                          {isEligible ? 'ELIGIBLE' : 'INELIGIBLE'}
                        </span>
                      </div>

                      <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary, #94a3b8)', marginBottom: '1rem', lineHeight: '1.4' }}>
                        {drive.description}
                      </p>

                      <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary, #94a3b8)', marginBottom: '0.75rem', display: 'flex', flexDirection: 'column', gap: '0.15rem' }}>
                        <div>Min CGPA: <strong>{drive.min_cgpa}</strong> {drive.package_lpa ? `| Package: ${drive.package_lpa} LPA` : ''}</div>
                        <div>Departments: <strong>{(drive.eligibility_departments || []).join(', ')}</strong></div>
                      </div>

                      <div style={{ marginBottom: '1rem' }}>
                        <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--text-secondary, #94a3b8)', marginBottom: '0.3rem' }}>
                          MANDATORY SKILLS
                        </div>
                        <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                          {(drive.mandatory_skills || []).map((skill) => {
                            const isMatched = readiness?.matched_skills?.some((m) => m.name.toLowerCase() === skill.toLowerCase());
                            return (
                              <span key={skill} className={`skill-tag ${isMatched ? 'matched' : 'missing'}`}>
                                {isMatched ? '✓' : '✗'} {skill}
                              </span>
                            );
                          })}
                        </div>
                      </div>

                      {!isEligible && eligibility?.gap_reasons?.length > 0 && (
                        <div style={{ background: 'rgba(244, 63, 94, 0.08)', border: '1px solid rgba(244, 63, 94, 0.2)', padding: '0.5rem 0.75rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.75rem', color: '#fb7185' }}>
                          <strong>Eligibility Gap:</strong>
                          <ul style={{ margin: '0.2rem 0 0 1rem', padding: 0 }}>
                            {eligibility.gap_reasons.map((reason, idx) => (
                              <li key={idx}>{reason}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      <div style={{ marginTop: '0.5rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.8rem', fontWeight: 600 }}>
                          <span style={{ color: 'var(--text-secondary, #94a3b8)' }}>My Readiness</span>
                          <span style={{ color: readiness?.readiness_score >= 70 ? '#10b981' : '#f59e0b' }}>
                            {readiness?.readiness_score}% Match
                          </span>
                        </div>
                        <div className="readiness-bar-bg">
                          <div
                            className="readiness-bar-fill"
                            style={{
                              width: `${readiness?.readiness_score || 0}%`,
                              background: readiness?.readiness_score >= 70 ? 'linear-gradient(90deg, #6366f1, #10b981)' : 'linear-gradient(90deg, #f59e0b, #ef4444)'
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1.25rem' }}>
                      <button
                        onClick={() => handleViewDriveDetails(drive.id)}
                        className="btn btn-outline"
                        style={{ flex: 1, padding: '0.5rem', borderRadius: '8px', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem' }}
                      >
                        <Sparkles size={14} /> Prep Plan
                      </button>
                      {application ? (
                        <span style={{
                          padding: '0.5rem 0.85rem', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 700,
                          background: appBadge.bg, color: appBadge.color, display: 'inline-flex', alignItems: 'center', gap: '0.3rem'
                        }}>
                          <FileCheck size={14} /> {application.status}
                        </span>
                      ) : (
                        <button
                          onClick={() => handleApplyToDrive(drive.id)}
                          disabled={!isEligible}
                          className="btn btn-primary"
                          style={{
                            padding: '0.5rem 0.9rem', borderRadius: '8px', fontSize: '0.82rem',
                            display: 'inline-flex', alignItems: 'center', gap: '0.35rem',
                            opacity: isEligible ? 1 : 0.45, cursor: isEligible ? 'pointer' : 'not-allowed'
                          }}
                          title={isEligible ? 'Submit application to this drive' : 'Meet eligibility criteria to apply'}
                        >
                          <Send size={14} /> Apply
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* TAB 2: MY APPLICATIONS */}
      {activeTab === 'applications' && (
        <div>
          <h3 style={{ color: '#f8fafc', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <FileCheck size={20} color="#6366f1" /> My Placement Applications & Round Status
          </h3>
          {appsLoading ? (
            <div style={{ textAlign: 'center', padding: '2rem' }}>Loading your applications...</div>
          ) : applications.length === 0 ? (
            <div className="profile-card" style={{ textAlign: 'center', padding: '2.5rem' }}>
              <p style={{ color: '#94a3b8', marginBottom: '1rem' }}>You have not applied to any placement drives yet.</p>
              <button onClick={() => setActiveTab('drives')} className="btn btn-primary">Browse Eligible Drives</button>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: '1rem' }}>
              {applications.map((app) => {
                const badge = statusBadgeColor(app.status);
                const stages = ['APPLIED', 'SHORTLISTED', 'ONLINE_TEST', 'INTERVIEW', 'SELECTED'];
                const activeIdx = stages.indexOf(app.status);
                return (
                  <div key={app.id} className="profile-card" style={{ marginBottom: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
                      <div>
                        <h4 style={{ margin: 0, fontSize: '1.1rem', color: '#f8fafc' }}>
                          {app.drive_details?.company_name || `Drive #${app.drive_id}`} — {app.drive_details?.role_title || ''}
                        </h4>
                        <div style={{ fontSize: '0.8rem', color: '#94a3b8', marginTop: '0.2rem' }}>
                          Applied on: {new Date(app.applied_at).toLocaleDateString()} {app.notes ? `| Note: ${app.notes}` : ''}
                        </div>
                      </div>
                      <span style={{ padding: '0.35rem 0.85rem', borderRadius: '20px', fontSize: '0.78rem', fontWeight: 700, background: badge.bg, color: badge.color }}>
                        {app.status}
                      </span>
                    </div>
                    {app.status !== 'REJECTED' && (
                      <div style={{ display: 'flex', gap: '0.4rem', marginTop: '1rem', flexWrap: 'wrap' }}>
                        {stages.map((st, idx) => (
                          <div key={st} style={{
                            flex: 1, minWidth: '90px', textAlign: 'center', padding: '0.35rem', borderRadius: '6px', fontSize: '0.7rem', fontWeight: 700,
                            background: idx <= activeIdx ? 'rgba(99, 102, 241, 0.22)' : 'rgba(255,255,255,0.04)',
                            color: idx <= activeIdx ? '#a5b4fc' : '#64748b',
                            border: idx === activeIdx ? '1px solid #6366f1' : '1px solid rgba(255,255,255,0.06)'
                          }}>
                            {st.replace('_', ' ')}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: WHAT-IF ELIGIBILITY SIMULATOR */}
      {activeTab === 'simulator' && (
        <div>
          <div className="profile-card">
            <h3 style={{ margin: '0 0 0.5rem 0', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Sliders size={20} color="#6366f1" /> Personal "What-If" Eligibility Simulator
            </h3>
            <p style={{ margin: '0 0 1.25rem 0', fontSize: '0.85rem', color: '#94a3b8' }}>
              Test how raising your CGPA or learning new skills unlocks additional company drives without modifying your saved profile.
            </p>
            <form onSubmit={handleRunSimulator} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', alignItems: 'end' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem' }}>Hypothetical CGPA</label>
                <input
                  type="number" step="0.1" min="0" max="10"
                  value={simCgpa} onChange={(e) => setSimCgpa(e.target.value)}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem' }}>Department</label>
                <input
                  type="text" value={simDepartment} onChange={(e) => setSimDepartment(e.target.value)}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.35rem' }}>New Skills to Add (comma-separated)</label>
                <input
                  type="text" value={simAddedSkills} onChange={(e) => setSimAddedSkills(e.target.value)}
                  placeholder="e.g. Docker, Python, Machine Learning"
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff' }}
                />
              </div>
              <button type="submit" className="btn btn-primary" disabled={simLoading} style={{ padding: '0.65rem 1.2rem', borderRadius: '8px' }}>
                {simLoading ? 'Simulating...' : 'Run Simulation'}
              </button>
            </form>
          </div>

          {simResult && (
            <div className="profile-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
                <h4 style={{ margin: 0, color: '#f8fafc' }}>Simulation Impact</h4>
                <span style={{ background: 'rgba(16, 185, 129, 0.15)', color: '#10b981', padding: '0.3rem 0.75rem', borderRadius: '20px', fontSize: '0.8rem', fontWeight: 700 }}>
                  +{simResult.newly_unlocked_count} Newly Unlocked Drive(s)
                </span>
              </div>
              <div style={{ display: 'grid', gap: '0.75rem' }}>
                {simResult.simulations.map((s) => (
                  <div key={s.drive_id} style={{
                    padding: '0.85rem 1rem', borderRadius: '8px',
                    background: s.newly_unlocked ? 'rgba(16, 185, 129, 0.08)' : 'rgba(0,0,0,0.2)',
                    border: s.newly_unlocked ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid rgba(255,255,255,0.06)',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem'
                  }}>
                    <div>
                      <strong style={{ color: '#f8fafc' }}>{s.company_name}</strong> — <span style={{ color: '#94a3b8', fontSize: '0.85rem' }}>{s.role_title}</span>
                      {s.newly_unlocked && (
                        <span style={{ marginLeft: '0.5rem', fontSize: '0.72rem', background: '#10b981', color: '#022c22', padding: '0.15rem 0.45rem', borderRadius: '4px', fontWeight: 800 }}>
                          UNLOCKED!
                        </span>
                      )}
                      {s.remaining_gaps?.length > 0 && (
                        <div style={{ fontSize: '0.75rem', color: '#fb7185', marginTop: '0.2rem' }}>Remaining: {s.remaining_gaps.join(' | ')}</div>
                      )}
                    </div>
                    <div style={{ fontSize: '0.85rem', textAlign: 'right' }}>
                      <div>Readiness: <strong>{s.current_readiness}%</strong> → <strong style={{ color: '#10b981' }}>{s.simulated_readiness}%</strong></div>
                      <div style={{ fontSize: '0.75rem', color: s.simulated_eligible ? '#10b981' : '#f59e0b' }}>
                        {s.simulated_eligible ? 'Eligible under simulation' : 'Still ineligible'}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* MODAL: EDIT STUDENT'S OWN PROFILE */}
      {isEditProfileOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(5px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ background: 'var(--card-bg, #1e293b)', border: '1px solid var(--border-color, rgba(255,255,255,0.1))', borderRadius: '16px', maxWidth: '540px', width: '100%', padding: '1.75rem' }} className="animate-fade-in">
            <h3 style={{ margin: '0 0 1rem 0', color: '#f8fafc', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Edit3 size={18} color="#6366f1" /> Update My Student Profile
            </h3>
            <form onSubmit={handleSaveProfile} style={{ display: 'grid', gap: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.25rem' }}>Full Name</label>
                <input
                  type="text" required value={profileForm.student_name}
                  onChange={(e) => setProfileForm({ ...profileForm, student_name: e.target.value })}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff' }}
                />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.25rem' }}>Department</label>
                  <input
                    type="text" required value={profileForm.department}
                    onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })}
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff' }}
                  />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.25rem' }}>CGPA</label>
                  <input
                    type="number" step="0.01" min="0" max="10" required value={profileForm.cgpa}
                    onChange={(e) => setProfileForm({ ...profileForm, cgpa: e.target.value })}
                    style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff' }}
                  />
                </div>
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.25rem' }}>
                  My Skills & Proficiency (format: <code>Java:85, SQL:80, Docker:75</code>)
                </label>
                <textarea
                  rows={3} value={profileForm.skillsText}
                  onChange={(e) => setProfileForm({ ...profileForm, skillsText: e.target.value })}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff' }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: '#94a3b8', marginBottom: '0.25rem' }}>My Certifications (comma-separated)</label>
                <input
                  type="text" value={profileForm.certificationsText}
                  onChange={(e) => setProfileForm({ ...profileForm, certificationsText: e.target.value })}
                  style={{ width: '100%', padding: '0.6rem', borderRadius: '8px', background: 'rgba(0,0,0,0.25)', border: '1px solid rgba(255,255,255,0.12)', color: '#fff' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: '0.5rem' }}>
                <button type="button" onClick={() => setIsEditProfileOpen(false)} className="btn btn-outline">Cancel</button>
                <button type="submit" disabled={profileSaving} className="btn btn-primary">
                  {profileSaving ? 'Saving...' : 'Save & Recalculate'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DETAIL MODAL FOR GAP ANALYSIS & FULL PREPARATION PLAN */}
      {selectedDriveEval && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(5px)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ background: 'var(--card-bg, #1e293b)', border: '1px solid var(--border-color, rgba(255,255,255,0.1))', borderRadius: '16px', maxWidth: '780px', width: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '1.75rem' }} className="animate-fade-in">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
              <div>
                <span className={selectedDriveEval.eligibility.is_eligible ? 'badge-eligible' : 'badge-ineligible'}>
                  {selectedDriveEval.eligibility.is_eligible ? 'ELIGIBLE' : 'INELIGIBLE'}
                </span>
                <h2 style={{ margin: '0.5rem 0 0 0', color: '#f8fafc', fontSize: '1.4rem' }}>
                  {selectedDriveEval.drive.company_name} — {selectedDriveEval.drive.role_title}
                </h2>
                <div style={{ color: '#6366f1', fontSize: '0.9rem', fontWeight: 600, marginTop: '0.2rem' }}>
                  Readiness Score: {selectedDriveEval.readiness.readiness_score}% Match
                </div>
              </div>
              <button onClick={() => setSelectedDriveEval(null)} style={{ background: 'transparent', border: 'none', color: '#94a3b8', fontSize: '1.5rem', cursor: 'pointer' }}>×</button>
            </div>

            <div style={{ background: 'rgba(0,0,0,0.2)', padding: '1rem', borderRadius: '10px', marginBottom: '1.25rem' }}>
              <h4 style={{ margin: '0 0 0.5rem 0', color: '#f8fafc', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <Award size={18} color="#6366f1" /> Skill & Eligibility Gap Analysis
              </h4>
              <div style={{ fontSize: '0.85rem', color: '#94a3b8' }}>
                <div>Mandatory Skills Matched: <strong style={{ color: '#10b981' }}>{selectedDriveEval.readiness.matched_skills.filter((s) => s.type === 'mandatory').length} / {selectedDriveEval.drive.mandatory_skills.length}</strong></div>
                {selectedDriveEval.readiness.missing_mandatory_skills.length > 0 && (
                  <div style={{ color: '#fb7185', marginTop: '0.3rem' }}>
                    Missing Mandatory Skills: <strong>{selectedDriveEval.readiness.missing_mandatory_skills.join(', ')}</strong>
                  </div>
                )}
                {selectedDriveEval.readiness.missing_preferred_skills.length > 0 && (
                  <div style={{ color: '#fbbf24', marginTop: '0.3rem' }}>
                    Missing Preferred Skills: <strong>{selectedDriveEval.readiness.missing_preferred_skills.join(', ')}</strong>
                  </div>
                )}
              </div>
            </div>

            <div style={{ marginBottom: '1.25rem' }}>
              <h4 style={{ margin: '0 0 0.75rem 0', color: '#f8fafc', fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <BookOpen size={18} color="#10b981" /> Recommended Preparation Roadmap
              </h4>
              {selectedDriveEval.preparation_plan?.recommended_steps?.map((step) => (
                <div key={step.step} className="prep-step-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.3rem' }}>
                    <strong style={{ color: '#818cf8', fontSize: '0.9rem' }}>Step {step.step}: {step.title}</strong>
                    <span style={{ fontSize: '0.7rem', background: 'rgba(99, 102, 241, 0.2)', color: '#a5b4fc', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                      {step.priority} ({step.target_days} Days)
                    </span>
                  </div>
                  <p style={{ margin: 0, fontSize: '0.82rem', color: '#94a3b8' }}>{step.description}</p>
                </div>
              ))}
            </div>

            {selectedDriveEval.preparation_plan?.recommended_projects?.length > 0 && (
              <div style={{ marginBottom: '1.25rem' }}>
                <h4 style={{ margin: '0 0 0.75rem 0', color: '#f8fafc', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Layers size={17} color="#38bdf8" /> Recommended Mini-Projects
                </h4>
                <div style={{ display: 'grid', gap: '0.6rem' }}>
                  {selectedDriveEval.preparation_plan.recommended_projects.map((proj, i) => (
                    <div key={i} style={{ padding: '0.75rem', borderRadius: '8px', background: 'rgba(56, 189, 248, 0.08)', border: '1px solid rgba(56, 189, 248, 0.2)' }}>
                      <div style={{ fontWeight: 700, fontSize: '0.88rem', color: '#38bdf8' }}>{proj.title} ({proj.skill})</div>
                      <div style={{ fontSize: '0.8rem', color: '#cbd5e1', marginTop: '0.2rem' }}>{proj.description}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedDriveEval.preparation_plan?.learning_resources?.length > 0 && (
              <div>
                <h4 style={{ margin: '0 0 0.6rem 0', color: '#f8fafc', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <ExternalLink size={16} color="#f59e0b" /> Curated Learning Resources
                </h4>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {selectedDriveEval.preparation_plan.learning_resources.map((res, i) => (
                    <a
                      key={i} href={res.url} target="_blank" rel="noreferrer"
                      style={{
                        padding: '0.45rem 0.75rem', borderRadius: '6px', fontSize: '0.78rem',
                        background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.3)',
                        color: '#fbbf24', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'
                      }}
                    >
                      {res.title} <ExternalLink size={12} />
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div style={{ textAlign: 'right', marginTop: '1.5rem' }}>
              <button onClick={() => setSelectedDriveEval(null)} className="btn btn-primary" style={{ padding: '0.5rem 1.25rem', borderRadius: '8px' }}>
                Close Plan
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PlacementModule;
