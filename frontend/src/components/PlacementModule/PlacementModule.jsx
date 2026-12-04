import React, { useState, useEffect, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'sonner';
import {
  ArrowRight, Award, BookOpen, Briefcase, Building2, CalendarDays, Check, CheckCircle2,
  Edit3, ExternalLink, FileCheck, GraduationCap, IndianRupee, Layers, LogOut, RefreshCw,
  Search, Send, ShieldCheck, Sliders, Sparkles, Unlock, X, XCircle,
} from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import AuthModal from '../auth/AuthModal';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input, Textarea, Field } from '../ui/input';
import { Alert, Progress, Skeleton, Spinner } from '../ui/feedback';
import { Tabs, TabsContent, TabsList, TabsTrigger, TabCount } from '../ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { EmptyState, IconTile, MetaList, PageHeader, SectionHeading } from '../ui/page';
import { cn, formatDate, humanize, initials } from '@/lib/utils';

const DJANGO_API_BASE = import.meta.env.VITE_DJANGO_API_BASE || '/api/p06';

const STAGES = ['APPLIED', 'SHORTLISTED', 'ONLINE_TEST', 'INTERVIEW', 'SELECTED'];

// eslint-disable-next-line react-refresh/only-export-components
export const statusVariant = (st) => {
  switch (st) {
    case 'SELECTED': return 'success';
    case 'INTERVIEW':
    case 'ONLINE_TEST':
    case 'SHORTLISTED': return 'info';
    case 'REJECTED': return 'destructive';
    default: return 'brand';
  }
};

function GateCard({ icon, tone, title, children, actions, footer }) {
  return (
    <div className="mx-auto max-w-md animate-fade-up pt-6 sm:pt-12">
      <Card className="p-8 text-center">
        <IconTile icon={icon} tone={tone} size="lg" className="mx-auto mb-5" />
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        <div className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">{children}</div>
        {actions && <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">{actions}</div>}
        {footer && <div className="mt-6 border-t pt-5 text-[13px] text-muted-foreground">{footer}</div>}
      </Card>
    </div>
  );
}

function StageTracker({ status }) {
  const activeIdx = STAGES.indexOf(status);
  return (
    <ol className="scrollbar-none mt-5 flex items-center overflow-x-auto pb-1">
      {STAGES.map((st, idx) => {
        const done = idx <= activeIdx;
        const current = idx === activeIdx;
        return (
          <li key={st} className="flex flex-1 items-center last:flex-none">
            <div className="flex flex-col items-center gap-1.5">
              <span
                className={cn(
                  'flex size-6 items-center justify-center rounded-full border text-[11px] font-medium transition-colors',
                  done ? 'border-brand bg-brand text-brand-foreground' : 'bg-card text-muted-foreground',
                  current && 'ring-4 ring-brand/15'
                )}
              >
                {done && !current ? <Check className="size-3.5" /> : idx + 1}
              </span>
              <span className={cn('text-[11px] whitespace-nowrap', done ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                {humanize(st)}
              </span>
            </div>
            {idx < STAGES.length - 1 && (
              <span className={cn('mx-2 mb-5 h-px min-w-6 flex-1', idx < activeIdx ? 'bg-brand' : 'bg-border')} />
            )}
          </li>
        );
      })}
    </ol>
  );
}

const PlacementModule = () => {
  const navigate = useNavigate();
  const { user, token, logout, isAdmin } = useContext(AuthContext);
  const studentId = user ? (user.id || user._id || user.email) : null;

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState('login');

  const [activeTab, setActiveTab] = useState('drives');
  const [searchQuery, setSearchQuery] = useState('');
  const [studentOverview, setStudentOverview] = useState(null);
  const [selectedDriveEval, setSelectedDriveEval] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const [applications, setApplications] = useState([]);
  const [appsLoading, setAppsLoading] = useState(false);

  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [profileForm, setProfileForm] = useState({
    student_name: '',
    department: '',
    cgpa: '8.0',
    skillsText: '',
    certificationsText: ''
  });
  const [profileSaving, setProfileSaving] = useState(false);

  const [simCgpa, setSimCgpa] = useState('8.5');
  const [simDepartment, setSimDepartment] = useState('Computer Science');
  const [simAddedSkills, setSimAddedSkills] = useState('Docker, Python, Machine Learning');
  const [simResult, setSimResult] = useState(null);
  const [simLoading, setSimLoading] = useState(false);

  const showToast = (msg) => toast(msg);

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
      const [, overviewRes] = await Promise.all([
        axios.get(`${DJANGO_API_BASE}/drives${searchQuery ? `?q=${encodeURIComponent(searchQuery)}` : ''}`, getAuthHeaders()),
        axios.get(
          `${DJANGO_API_BASE}/overview/${encodeURIComponent(studentId)}${user?.username ? `?name=${encodeURIComponent(user.username)}` : ''}`,
          getAuthHeaders()
        )
      ]);
      setStudentOverview(overviewRes.data);
      if (overviewRes.data?.profile) {
        setSimCgpa(String(overviewRes.data.profile.cgpa || '8.0'));
        setSimDepartment(overviewRes.data.profile.department || 'Computer Science');
      }
    } catch (err) {
      console.error('Error fetching placement data:', err);
      setError(err.response?.data?.error || 'Could not connect to the placement service. Please try again.');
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
      toast.error('Failed to load drive details.');
    }
  };

  const handleApplyToDrive = async (driveId) => {
    try {
      const res = await axios.post(
        `${DJANGO_API_BASE}/applications/apply`,
        { student_id: studentId, drive_id: driveId },
        getAuthHeaders()
      );
      toast.success(res.data.message || 'Application submitted');
      await Promise.all([loadData(), fetchApplications()]);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Could not apply to this drive.');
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
      toast.success('Profile updated', { description: 'Eligibility has been recalculated.' });
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleSyncFromResume = async () => {
    if (!latestResumeAnalysis) {
      return showToast('Run a resume analysis first to sync skills.');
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
      toast.success(res.data.message || 'Skills synced from your latest resume');
      await loadData();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to sync skills from resume.');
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
      toast.error(err.response?.data?.error || 'Simulation failed.');
    } finally {
      setSimLoading(false);
    }
  };

  // 1. Not signed in
  if (!user) {
    return (
      <>
        <GateCard
          icon={GraduationCap}
          tone="success"
          title="Student placement portal"
          actions={
            <>
              <Button onClick={() => { setAuthMode('login'); setIsAuthOpen(true); }}>Sign in</Button>
              <Button variant="outline" onClick={() => { setAuthMode('register'); setIsAuthOpen(true); }}>
                Create student account
              </Button>
            </>
          }
          footer={
            <>
              Placement cell teacher or authority?{' '}
              <Button variant="link" className="text-[13px]" onClick={() => navigate('/placement/admin')}>
                Go to the authority portal
              </Button>
            </>
          }
        >
          Sign in with your student account to verify your skills, keep your academic profile up to
          date, check drive eligibility and apply to campus placements.
        </GateCard>
        <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} initialMode={authMode} initialRole="user" />
      </>
    );
  }

  // 2. Signed in as authority
  if (isAdmin) {
    return (
      <GateCard
        icon={ShieldCheck}
        tone="brand"
        title="You're signed in as a placement authority"
        actions={
          <>
            <Button onClick={() => navigate('/placement/admin')}>
              Open authority console <ArrowRight />
            </Button>
            <Button variant="outline" onClick={logout}>
              <LogOut /> Switch to student
            </Button>
          </>
        }
      >
        Signed in as <span className="font-medium text-foreground">{user.email}</span>. Drives,
        candidate registers and eligibility controls live in the authority console.
      </GateCard>
    );
  }

  const profile = studentOverview?.profile;
  const evaluations = studentOverview?.evaluations || [];
  const visibleEvaluations = evaluations.filter((item) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const d = item.drive;
    return (
      d.company_name.toLowerCase().includes(q) ||
      d.role_title.toLowerCase().includes(q) ||
      (d.mandatory_skills || []).some((s) => s.toLowerCase().includes(q)) ||
      (d.preferred_skills || []).some((s) => s.toLowerCase().includes(q))
    );
  });
  const eligibleCount = evaluations.filter((e) => e.eligibility?.is_eligible).length;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={<><GraduationCap className="size-4" /> Student placement</>}
        title="Your placement hub"
        description="Keep your profile verified, check eligibility against approved drives, apply, and track every round."
        actions={
          <Button variant="outline" onClick={loadData} disabled={loading}>
            <RefreshCw className={cn(loading && 'animate-spin')} /> Refresh
          </Button>
        }
      />

      {error && <Alert variant="destructive" className="mb-6">{error}</Alert>}

      {/* Profile */}
      {profile ? (
        <Card className="mb-8 overflow-hidden">
          <div className="grid gap-6 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
            <div className="flex gap-4">
              <div className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-brand/80 to-brand text-lg font-semibold text-white">
                {initials(profile.student_name)}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate text-lg font-semibold tracking-tight">{profile.student_name}</h2>
                  <Badge variant="success" size="sm"><ShieldCheck /> Verified</Badge>
                </div>
                <div className="mt-0.5 text-sm text-muted-foreground">{profile.department}</div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
                  <span>CGPA <span className="font-semibold text-foreground tabular-nums">{profile.cgpa}</span></span>
                  <span className="truncate font-mono text-xs">{user.email}</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="outline" size="sm" onClick={handleOpenEditProfile}>
                    <Edit3 /> Edit profile
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleSyncFromResume}
                    title={latestResumeAnalysis ? 'Import skills from your latest resume analysis' : 'Analyze a resume first'}
                  >
                    <Sparkles className="text-brand" /> Sync from resume
                  </Button>
                </div>
              </div>
            </div>
            <div className="min-w-0 lg:border-l lg:pl-6">
              <div className="mb-2.5 text-xs font-medium text-muted-foreground">Skills & proficiency</div>
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(profile.skills || {}).length > 0 ? (
                  Object.entries(profile.skills).map(([skill, prof]) => (
                    <span key={skill} className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-xs">
                      {skill}
                      <span className="font-mono text-[11px] text-muted-foreground">{prof}</span>
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-muted-foreground">No skills yet — edit your profile or sync from a resume.</span>
                )}
              </div>
              {profile.certifications?.length > 0 && (
                <>
                  <div className="mt-4 mb-2 text-xs font-medium text-muted-foreground">Certifications</div>
                  <div className="text-sm">{profile.certifications.join(' · ')}</div>
                </>
              )}
            </div>
          </div>
        </Card>
      ) : loading ? (
        <Skeleton className="mb-8 h-40 rounded-xl" />
      ) : null}

      <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v); if (v === 'applications') fetchApplications(); }}>
        <TabsList variant="underline" className="mb-6">
          <TabsTrigger value="drives"><Briefcase /> Drives <TabCount>{evaluations.length}</TabCount></TabsTrigger>
          <TabsTrigger value="applications"><FileCheck /> Applications <TabCount>{applications.length}</TabCount></TabsTrigger>
          <TabsTrigger value="simulator"><Sliders /> What-if simulator</TabsTrigger>
        </TabsList>

        {/* Drives */}
        <TabsContent value="drives">
          <form onSubmit={handleSearchSubmit} className="mb-6 flex gap-2">
            <Input
              icon={Search}
              aria-label="Search drives"
              placeholder="Search by company, role or skill…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="h-10"
            />
            <Button type="submit" variant="outline" className="h-10">Search</Button>
          </form>

          {evaluations.length > 0 && (
            <p className="mb-4 text-sm text-muted-foreground">
              You&apos;re eligible for <span className="font-medium text-foreground">{eligibleCount}</span> of {evaluations.length} approved drives.
            </p>
          )}

          {loading && !studentOverview ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((i) => <Skeleton key={i} className="h-80 rounded-xl" />)}
            </div>
          ) : visibleEvaluations.length === 0 ? (
            <EmptyState
              icon={Briefcase}
              title={searchQuery ? 'No drives match your search' : 'No approved drives yet'}
              description={searchQuery ? 'Try a different company, role or skill.' : 'New campus drives will appear here once the placement cell approves them.'}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {visibleEvaluations.map((item) => {
                const { drive, eligibility, readiness, application } = item;
                const isEligible = eligibility?.is_eligible;
                const r = readiness?.readiness_score || 0;
                return (
                  <Card key={drive.id} className="flex flex-col transition-shadow hover:shadow-md">
                    <div className="flex flex-1 flex-col p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border bg-muted/50 text-sm font-semibold">
                            {initials(drive.company_name)}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate font-semibold">{drive.company_name}</h3>
                            <div className="truncate text-[13px] text-muted-foreground">{drive.role_title}</div>
                          </div>
                        </div>
                        <Badge variant={isEligible ? 'success' : 'destructive'}>
                          {isEligible ? <CheckCircle2 /> : <XCircle />}
                          {isEligible ? 'Eligible' : 'Not eligible'}
                        </Badge>
                      </div>

                      {drive.description && (
                        <p className="mt-4 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{drive.description}</p>
                      )}

                      <MetaList
                        className="mt-4"
                        items={[
                          { label: 'Min CGPA', value: drive.min_cgpa, icon: GraduationCap },
                          drive.package_lpa ? { label: 'Package', value: `${drive.package_lpa} LPA`, icon: IndianRupee } : null,
                          { label: 'Departments', value: (drive.eligibility_departments || []).join(', ') || 'All', icon: Building2, full: true },
                        ]}
                      />

                      <div className="mt-4">
                        <div className="mb-2 text-xs text-muted-foreground">Required skills</div>
                        <div className="flex flex-wrap gap-1.5">
                          {(drive.mandatory_skills || []).map((skill) => {
                            const isMatched = readiness?.matched_skills?.some((m) => m.name.toLowerCase() === skill.toLowerCase());
                            return (
                              <Badge key={skill} variant={isMatched ? 'success' : 'outline'} className={cn(!isMatched && 'text-muted-foreground')}>
                                {isMatched ? <Check /> : <X />} {skill}
                              </Badge>
                            );
                          })}
                        </div>
                      </div>

                      {!isEligible && eligibility?.gap_reasons?.length > 0 && (
                        <ul className="mt-4 grid gap-1 rounded-lg bg-destructive/[0.06] px-3 py-2.5 text-xs text-destructive">
                          {eligibility.gap_reasons.map((reason, idx) => (
                            <li key={idx} className="flex gap-1.5"><span aria-hidden>•</span>{reason}</li>
                          ))}
                        </ul>
                      )}

                      <div className="mt-auto pt-5">
                        <div className="mb-2 flex items-center justify-between text-xs">
                          <span className="text-muted-foreground">Readiness</span>
                          <span className="font-mono font-medium tabular-nums">{r}%</span>
                        </div>
                        <Progress value={r} tone={r >= 70 ? 'success' : 'warning'} label="Readiness" />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 border-t px-5 py-3">
                      <Button variant="ghost" size="sm" onClick={() => handleViewDriveDetails(drive.id)}>
                        <Sparkles /> Prep plan
                      </Button>
                      <div className="ml-auto">
                        {application ? (
                          <Badge variant={statusVariant(application.status)} size="lg">
                            <FileCheck /> {humanize(application.status)}
                          </Badge>
                        ) : (
                          <Button
                            size="sm"
                            onClick={() => handleApplyToDrive(drive.id)}
                            disabled={!isEligible}
                            title={isEligible ? 'Submit your application' : 'Meet the eligibility criteria to apply'}
                          >
                            <Send /> Apply
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* Applications */}
        <TabsContent value="applications">
          {appsLoading ? (
            <div className="grid gap-3">
              {[0, 1].map((i) => <Skeleton key={i} className="h-32 rounded-xl" />)}
            </div>
          ) : applications.length === 0 ? (
            <EmptyState
              icon={FileCheck}
              title="No applications yet"
              description="Apply to an eligible drive and you'll be able to track every hiring round here."
              action={<Button onClick={() => setActiveTab('drives')}>Browse drives</Button>}
            />
          ) : (
            <div className="grid gap-3">
              {applications.map((app) => (
                <Card key={app.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-semibold">
                        {app.drive_details?.company_name || `Drive #${app.drive_id}`}
                        {app.drive_details?.role_title && (
                          <span className="font-normal text-muted-foreground"> · {app.drive_details.role_title}</span>
                        )}
                      </h3>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13px] text-muted-foreground">
                        <span className="flex items-center gap-1"><CalendarDays className="size-3.5" /> Applied {formatDate(app.applied_at)}</span>
                        {app.notes && <span>Note: {app.notes}</span>}
                      </div>
                    </div>
                    <Badge variant={statusVariant(app.status)} size="lg">{humanize(app.status)}</Badge>
                  </div>
                  {app.status !== 'REJECTED' && <StageTracker status={app.status} />}
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Simulator */}
        <TabsContent value="simulator" className="grid gap-6">
          <Card>
            <CardHeader>
              <CardTitle><Sliders /> What-if eligibility simulator</CardTitle>
              <CardDescription>
                See which drives unlock if you raise your CGPA or learn new skills — your saved profile isn&apos;t changed.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleRunSimulator} className="grid items-end gap-4 sm:grid-cols-2 lg:grid-cols-[140px_1fr_1.4fr_auto]">
                <Field label="CGPA" htmlFor="sim-cgpa">
                  <Input id="sim-cgpa" type="number" step="0.1" min="0" max="10" value={simCgpa} onChange={(e) => setSimCgpa(e.target.value)} />
                </Field>
                <Field label="Department" htmlFor="sim-dept">
                  <Input id="sim-dept" value={simDepartment} onChange={(e) => setSimDepartment(e.target.value)} />
                </Field>
                <Field label="Skills to add" htmlFor="sim-skills">
                  <Input
                    id="sim-skills"
                    value={simAddedSkills}
                    onChange={(e) => setSimAddedSkills(e.target.value)}
                    placeholder="e.g. Docker, Python, Machine Learning"
                  />
                </Field>
                <Button type="submit" disabled={simLoading}>
                  {simLoading ? <Spinner /> : <Sliders />} {simLoading ? 'Simulating…' : 'Run simulation'}
                </Button>
              </form>
            </CardContent>
          </Card>

          {simResult && (
            <div className="animate-fade-up">
              <SectionHeading
                title="Simulation impact"
                actions={
                  <Badge variant="success" size="lg">
                    <Unlock /> {simResult.newly_unlocked_count} newly unlocked
                  </Badge>
                }
              />
              <Card className="divide-y overflow-hidden">
                {simResult.simulations.map((s) => (
                  <div
                    key={s.drive_id}
                    className={cn('flex flex-wrap items-center justify-between gap-3 px-5 py-4', s.newly_unlocked && 'bg-success/[0.05]')}
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium">{s.company_name}</span>
                        <span className="text-sm text-muted-foreground">{s.role_title}</span>
                        {s.newly_unlocked && <Badge variant="success" size="sm"><Unlock /> Unlocked</Badge>}
                      </div>
                      {s.remaining_gaps?.length > 0 && (
                        <div className="mt-1 text-xs text-destructive">Still missing: {s.remaining_gaps.join(' · ')}</div>
                      )}
                    </div>
                    <div className="text-right">
                      <div className="flex items-center justify-end gap-2 font-mono text-sm tabular-nums">
                        <span className="text-muted-foreground">{s.current_readiness}%</span>
                        <ArrowRight className="size-3.5 text-muted-foreground" />
                        <span className="font-semibold text-success">{s.simulated_readiness}%</span>
                      </div>
                      <div className={cn('mt-0.5 text-xs', s.simulated_eligible ? 'text-success' : 'text-warning')}>
                        {s.simulated_eligible ? 'Eligible under simulation' : 'Still not eligible'}
                      </div>
                    </div>
                  </div>
                ))}
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {/* Edit profile */}
      <Dialog open={isEditProfileOpen} onOpenChange={setIsEditProfileOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit your profile</DialogTitle>
            <DialogDescription>Changes are saved to your record and eligibility is recalculated immediately.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveProfile} className="grid gap-4">
            <Field label="Full name" htmlFor="pf-name">
              <Input id="pf-name" required value={profileForm.student_name} onChange={(e) => setProfileForm({ ...profileForm, student_name: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
              <Field label="Department" htmlFor="pf-dept">
                <Input id="pf-dept" required value={profileForm.department} onChange={(e) => setProfileForm({ ...profileForm, department: e.target.value })} />
              </Field>
              <Field label="CGPA" htmlFor="pf-cgpa">
                <Input id="pf-cgpa" type="number" step="0.01" min="0" max="10" required value={profileForm.cgpa} onChange={(e) => setProfileForm({ ...profileForm, cgpa: e.target.value })} />
              </Field>
            </div>
            <Field
              label="Skills & proficiency"
              htmlFor="pf-skills"
              hint={<>Comma separated, as <code className="rounded bg-muted px-1 py-0.5 text-[11px]">Skill:score</code> — e.g. Java:85, SQL:80, Docker:75</>}
            >
              <Textarea id="pf-skills" rows={3} className="font-mono text-[13px]" value={profileForm.skillsText} onChange={(e) => setProfileForm({ ...profileForm, skillsText: e.target.value })} />
            </Field>
            <Field label="Certifications" htmlFor="pf-certs" hint="Comma separated">
              <Input id="pf-certs" value={profileForm.certificationsText} onChange={(e) => setProfileForm({ ...profileForm, certificationsText: e.target.value })} />
            </Field>
            <DialogFooter className="mt-2">
              <Button type="button" variant="outline" onClick={() => setIsEditProfileOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={profileSaving}>
                {profileSaving && <Spinner />} {profileSaving ? 'Saving…' : 'Save & recalculate'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Prep plan */}
      <Dialog open={!!selectedDriveEval} onOpenChange={(open) => !open && setSelectedDriveEval(null)}>
        <DialogContent className="max-w-2xl gap-6">
          {selectedDriveEval && (
            <>
              <DialogHeader>
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <Badge variant={selectedDriveEval.eligibility.is_eligible ? 'success' : 'destructive'}>
                    {selectedDriveEval.eligibility.is_eligible ? 'Eligible' : 'Not eligible'}
                  </Badge>
                  <Badge variant="muted">{selectedDriveEval.readiness.readiness_score}% ready</Badge>
                </div>
                <DialogTitle className="text-xl">
                  {selectedDriveEval.drive.company_name}
                  <span className="font-normal text-muted-foreground"> · {selectedDriveEval.drive.role_title}</span>
                </DialogTitle>
                <DialogDescription>Your personalised gap analysis and preparation plan for this drive.</DialogDescription>
              </DialogHeader>

              <div className="grid gap-3 rounded-xl border bg-muted/30 p-4 text-sm">
                <div className="flex items-center gap-2 font-medium"><Award className="size-4 text-muted-foreground" /> Gap analysis</div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Mandatory skills matched</span>
                  <span className="font-mono font-medium tabular-nums">
                    {selectedDriveEval.readiness.matched_skills.filter((s) => s.type === 'mandatory').length} / {selectedDriveEval.drive.mandatory_skills.length}
                  </span>
                </div>
                {selectedDriveEval.readiness.missing_mandatory_skills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-xs text-muted-foreground">Missing (required)</span>
                    {selectedDriveEval.readiness.missing_mandatory_skills.map((s) => <Badge key={s} variant="destructive">{s}</Badge>)}
                  </div>
                )}
                {selectedDriveEval.readiness.missing_preferred_skills.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="mr-1 text-xs text-muted-foreground">Missing (preferred)</span>
                    {selectedDriveEval.readiness.missing_preferred_skills.map((s) => <Badge key={s} variant="warning">{s}</Badge>)}
                  </div>
                )}
              </div>

              {selectedDriveEval.preparation_plan?.recommended_steps?.length > 0 && (
                <div>
                  <div className="mb-3 flex items-center gap-2 text-sm font-medium"><BookOpen className="size-4 text-muted-foreground" /> Preparation roadmap</div>
                  <ol className="relative grid gap-4 border-l pl-6">
                    {selectedDriveEval.preparation_plan.recommended_steps.map((step) => (
                      <li key={step.step} className="relative">
                        <span className="absolute top-0 -left-[33px] flex size-5 items-center justify-center rounded-full border bg-card font-mono text-[10px] font-medium">
                          {step.step}
                        </span>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-medium">{step.title}</span>
                          <Badge variant="muted" size="sm">{step.priority} · {step.target_days} days</Badge>
                        </div>
                        <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{step.description}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              )}

              {selectedDriveEval.preparation_plan?.recommended_projects?.length > 0 && (
                <div>
                  <div className="mb-3 flex items-center gap-2 text-sm font-medium"><Layers className="size-4 text-muted-foreground" /> Suggested mini-projects</div>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {selectedDriveEval.preparation_plan.recommended_projects.map((proj, i) => (
                      <div key={i} className="rounded-lg border p-3.5">
                        <div className="text-sm font-medium">{proj.title}</div>
                        <Badge variant="info" size="sm" className="mt-1">{proj.skill}</Badge>
                        <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{proj.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedDriveEval.preparation_plan?.learning_resources?.length > 0 && (
                <div>
                  <div className="mb-3 flex items-center gap-2 text-sm font-medium"><ExternalLink className="size-4 text-muted-foreground" /> Learning resources</div>
                  <div className="flex flex-wrap gap-2">
                    {selectedDriveEval.preparation_plan.learning_resources.map((res, i) => (
                      <Button key={i} asChild variant="outline" size="sm">
                        <a href={res.url} target="_blank" rel="noreferrer">
                          {res.title} <ExternalLink className="size-3 text-muted-foreground" />
                        </a>
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              <DialogFooter>
                <Button onClick={() => setSelectedDriveEval(null)}>Done</Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PlacementModule;
