import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ArrowLeft, BarChart2, Building, Building2, CalendarDays, CheckCircle2, Database, Download,
  Edit3, FileCheck, FileText, GraduationCap, IndianRupee, KeyRound, Lock, LogOut, Mail, Phone,
  Plus, RefreshCw, RotateCcw, Search, ShieldAlert, ShieldCheck, Trash2, UserCheck, Users, XCircle,
} from 'lucide-react';
import { AuthContext } from '../../context/AuthContext';
import { Button } from '../ui/button';
import { Badge, StatusDot } from '../ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input, Textarea, Select, Field, Checkbox, Label } from '../ui/input';
import { Alert, Progress, Skeleton, Spinner } from '../ui/feedback';
import { Tabs, TabsContent, TabsList, TabsTrigger, TabCount } from '../ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import { EmptyState, IconTile, MetaList, PageHeader, SectionHeading, StatCard } from '../ui/page';
import { cn, formatDate, humanize, initials } from '@/lib/utils';
import { statusVariant } from './PlacementModule';

const API_BASE = import.meta.env.VITE_DJANGO_API_BASE || '/api/p06';

const APPLICATION_STATUSES = ['APPLIED', 'SHORTLISTED', 'ONLINE_TEST', 'INTERVIEW', 'SELECTED', 'REJECTED'];

const emptyDriveForm = () => ({
  company_name: '',
  role_title: '',
  description: '',
  package_lpa: '14.0',
  min_cgpa: '7.5',
  drive_date: new Date().toISOString().split('T')[0],
  eligibility_departments: 'Computer Science, Information Technology',
  mandatory_skills: 'Java, SQL, Problem Solving',
  preferred_skills: 'Docker, AWS'
});

const emptyAdminForm = () => ({
  username: '',
  email: '',
  password: '',
  designation: 'Placement Coordinator',
  department: 'Training & Placement Cell',
  phone_number: '+91-9876543210'
});

const OVERRIDE_DEFAULTS = {
  APPROVED: 'Approved by Placement Officer waiver.',
  REJECTED: 'Disciplinary criteria violation or low attendance.',
};

function LoadingGrid({ count = 3, className = 'h-64' }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => <Skeleton key={i} className={cn('rounded-xl', className)} />)}
    </div>
  );
}

const PlacementAdmin = () => {
  const navigate = useNavigate();
  const { user, token, login, logout, isAdmin } = useContext(AuthContext);

  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const effectiveToken = token || localStorage.getItem('token') || localStorage.getItem('placement_admin_token') || '';
  const isUserAdmin = isAdmin || user?.role === 'admin' || user?.email?.toLowerCase() === 'admin@placement.edu';

  const [adminTab, setAdminTab] = useState('drives');

  const [drives, setDrives] = useState([]);
  const [drivesLoading, setDrivesLoading] = useState(false);
  const [driveSearch, setDriveSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [studentsData, setStudentsData] = useState([]);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [selectedDriveFilter, setSelectedDriveFilter] = useState('');
  const [studentSearch, setStudentSearch] = useState('');

  const [isDriveModalOpen, setIsDriveModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add');
  const [editingDriveId, setEditingDriveId] = useState(null);
  const [driveFormData, setDriveFormData] = useState(emptyDriveForm);
  const [modalError, setModalError] = useState('');
  const [driveSaving, setDriveSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null); // { id, company }
  const [overrideTarget, setOverrideTarget] = useState(null); // { studentId, studentName, driveId, company, status, remarks }

  const showToast = (msg) => toast(msg);

  const [adminsList, setAdminsList] = useState([]);
  const [adminsLoading, setAdminsLoading] = useState(false);

  const [adminApplications, setAdminApplications] = useState([]);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [batchAnalytics, setBatchAnalytics] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [recruiterCandidates, setRecruiterCandidates] = useState([]);
  const [recruiterLoading, setRecruiterLoading] = useState(false);
  const [recFilterDrive, setRecFilterDrive] = useState('');
  const [recFilterDept, setRecFilterDept] = useState('');
  const [recFilterMinReadiness, setRecFilterMinReadiness] = useState('0');
  const [recFilterEligibleOnly, setRecFilterEligibleOnly] = useState(false);
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [adminFormData, setAdminFormData] = useState(emptyAdminForm);
  const [adminModalError, setAdminModalError] = useState('');

  const getAuthHeaders = () => ({
    headers: { Authorization: `Bearer ${effectiveToken}` }
  });

  const fetchAdminDrives = async () => {
    if (!effectiveToken || !isUserAdmin) return;
    setDrivesLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/admin/drives`, getAuthHeaders());
      setDrives(res.data);
    } catch (err) {
      console.error('Failed to fetch admin drives:', err);
    } finally {
      setDrivesLoading(false);
    }
  };

  const fetchAdminStudents = async () => {
    if (!effectiveToken || !isUserAdmin) return;
    setStudentsLoading(true);
    try {
      const url = selectedDriveFilter
        ? `${API_BASE}/admin/students?drive_id=${selectedDriveFilter}`
        : `${API_BASE}/admin/students`;
      const res = await axios.get(url, getAuthHeaders());
      setStudentsData(res.data.students || []);
    } catch (err) {
      console.error('Failed to fetch admin students:', err);
    } finally {
      setStudentsLoading(false);
    }
  };

  const fetchAdminsList = async () => {
    if (!effectiveToken || !isUserAdmin) return;
    setAdminsLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/admin/admins-list`, getAuthHeaders());
      setAdminsList(res.data.admins || []);
    } catch (err) {
      console.error('Failed to fetch admins list:', err);
    } finally {
      setAdminsLoading(false);
    }
  };

  const handleCreateAdmin = async (e) => {
    e.preventDefault();
    setAdminModalError('');
    if (!adminFormData.username || !adminFormData.email || !adminFormData.password) {
      return setAdminModalError('Name, email, and password are required.');
    }
    try {
      await axios.post(`${API_BASE}/admin/create-admin`, adminFormData, getAuthHeaders());
      toast.success('Administrator created', { description: adminFormData.email });
      setIsAdminModalOpen(false);
      setAdminFormData(emptyAdminForm());
      fetchAdminsList();
    } catch (err) {
      setAdminModalError(err.response?.data?.error || 'Failed to create administrator.');
    }
  };

  useEffect(() => {
    if (isUserAdmin) {
      if (adminTab === 'drives') {
        fetchAdminDrives();
      } else if (adminTab === 'students') {
        fetchAdminStudents();
        if (drives.length === 0) fetchAdminDrives();
      } else if (adminTab === 'candidates') {
        fetchAdminDrives();
        fetchCandidateRegister();
      } else if (adminTab === 'applications') {
        fetchAdminApplications();
      } else if (adminTab === 'admins') {
        fetchAdminsList();
      } else if (adminTab === 'analytics') {
        fetchAdminsList();
        fetchAdminDrives();
        fetchAdminStudents();
        fetchBatchAnalyticsAndLogs();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isUserAdmin, adminTab, selectedDriveFilter, effectiveToken]);

  const handleAuthorityLogin = async (e) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      const res = await axios.post('/api/auth/login', {
        email: authEmail,
        password: authPassword,
        loginAsRole: 'admin'
      });
      login(res.data.token, res.data.email, res.data.role, res.data.username, res.data.id);
      setAuthEmail('');
      setAuthPassword('');
    } catch (err) {
      setAuthError(err.response?.data?.error || 'Invalid teacher / placement authority credentials.');
    } finally {
      setAuthLoading(false);
    }
  };

  const fetchCandidateRegister = async (overrides = {}) => {
    if (!effectiveToken || !isUserAdmin) return;
    setRecruiterLoading(true);
    try {
      const params = new URLSearchParams();
      const dId = overrides.driveId !== undefined ? overrides.driveId : recFilterDrive;
      const dept = overrides.dept !== undefined ? overrides.dept : recFilterDept;
      const minR = overrides.minReadiness !== undefined ? overrides.minReadiness : recFilterMinReadiness;
      const eligOnly = overrides.eligibleOnly !== undefined ? overrides.eligibleOnly : recFilterEligibleOnly;

      if (dId) params.set('drive_id', dId);
      if (dept) params.set('department', dept);
      if (Number(minR) > 0) params.set('min_readiness', minR);
      if (eligOnly) params.set('eligible_only', 'true');

      const qs = params.toString();
      const res = await axios.get(`${API_BASE}/recruiter/students${qs ? `?${qs}` : ''}`, {
        headers: {
          Authorization: `Bearer ${effectiveToken}`,
          'X-Recruiter-ID': user?.id || 'authority_admin',
          'X-Recruiter-Email': user?.email || 'authority@placement.edu'
        }
      });
      setRecruiterCandidates(res.data.candidates || []);
    } catch (err) {
      console.error('Failed to fetch candidate register:', err);
    } finally {
      setRecruiterLoading(false);
    }
  };

  const handleExportRegisterCSV = () => {
    const header = ['Student ID', 'Name', 'Department', 'CGPA', 'Max Readiness (%)', 'Eligible', 'Top Skills'];
    const rows = recruiterCandidates.map((c) => [
      c.student.student_id,
      `"${c.student.student_name}"`,
      `"${c.student.department}"`,
      c.student.cgpa,
      c.max_readiness ?? 0,
      c.any_eligible ? 'YES' : 'NO',
      `"${Object.keys(c.student.skills || {}).join('; ')}"`
    ]);
    const csvContent = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'candidate_readiness_register.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const fetchAdminApplications = async () => {
    if (!effectiveToken || !isUserAdmin) return;
    setApplicationsLoading(true);
    try {
      const res = await axios.get(`${API_BASE}/admin/applications`, getAuthHeaders());
      setAdminApplications(res.data.applications || []);
    } catch (err) {
      console.error('Failed to fetch applications:', err);
    } finally {
      setApplicationsLoading(false);
    }
  };

  const handleUpdateApplicationStatus = async (appId, newStatus) => {
    try {
      await axios.patch(`${API_BASE}/admin/applications/${appId}`, { status: newStatus }, getAuthHeaders());
      toast.success(`Application #${appId} moved to ${humanize(newStatus)}`);
      fetchAdminApplications();
    } catch {
      toast.error('Failed to update application status.');
    }
  };

  const fetchBatchAnalyticsAndLogs = async () => {
    try {
      const [batchRes, logsRes] = await Promise.all([
        axios.get(`${API_BASE}/analytics/batch`),
        axios.get(`${API_BASE}/admin/audit-logs`, getAuthHeaders())
      ]);
      setBatchAnalytics(batchRes.data);
      setAuditLogs(logsRes.data.logs || []);
    } catch (err) {
      console.error('Failed to load batch analytics / audit logs:', err);
    }
  };

  const handleExportDriveCSV = async (driveId, companyName) => {
    try {
      const res = await axios.get(`${API_BASE}/admin/drives/${driveId}/export`, {
        ...getAuthHeaders(),
        responseType: 'blob'
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${companyName.toLowerCase()}_candidates.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported candidates for ${companyName}`);
    } catch {
      toast.error('Failed to export candidates CSV.');
    }
  };

  const handleToggleDriveStatus = async (driveId, newStatus) => {
    try {
      await axios.patch(
        `${API_BASE}/admin/drives/${driveId}/status`,
        { approval_status: newStatus },
        getAuthHeaders()
      );
      toast.success(`Drive #${driveId} ${newStatus === 'APPROVED' ? 'approved' : 'rejected'}`);
      fetchAdminDrives();
    } catch {
      toast.error('Failed to update drive status.');
    }
  };

  const handleDeleteDrive = async () => {
    if (!deleteTarget) return;
    const { id: driveId, company } = deleteTarget;
    try {
      await axios.delete(`${API_BASE}/admin/drives/${driveId}`, getAuthHeaders());
      toast.success(`Drive for ${company} deleted`);
      setDeleteTarget(null);
      fetchAdminDrives();
    } catch {
      toast.error('Failed to delete drive.');
    }
  };

  const handleOpenAddModal = () => {
    setModalMode('add');
    setEditingDriveId(null);
    setDriveFormData(emptyDriveForm());
    setModalError('');
    setIsDriveModalOpen(true);
  };

  const handleOpenEditModal = (drive) => {
    setModalMode('edit');
    setEditingDriveId(drive.id);
    setDriveFormData({
      company_name: drive.company_name,
      role_title: drive.role_title,
      description: drive.description,
      package_lpa: drive.package_lpa.toString(),
      min_cgpa: drive.min_cgpa.toString(),
      drive_date: drive.drive_date,
      eligibility_departments: drive.eligibility_departments.join(', '),
      mandatory_skills: drive.mandatory_skills.join(', '),
      preferred_skills: drive.preferred_skills.join(', ')
    });
    setModalError('');
    setIsDriveModalOpen(true);
  };

  const handleSaveDrive = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!driveFormData.company_name || !driveFormData.role_title || !driveFormData.min_cgpa) {
      return setModalError('Company name, role title, and minimum CGPA are required.');
    }
    setDriveSaving(true);
    try {
      if (modalMode === 'add') {
        await axios.post(`${API_BASE}/admin/drives`, driveFormData, getAuthHeaders());
        toast.success('Recruitment drive created');
      } else {
        await axios.put(`${API_BASE}/admin/drives/${editingDriveId}`, driveFormData, getAuthHeaders());
        toast.success('Recruitment drive updated');
      }
      setIsDriveModalOpen(false);
      fetchAdminDrives();
    } catch (err) {
      setModalError(err.response?.data?.error || 'Failed to save drive details.');
    } finally {
      setDriveSaving(false);
    }
  };

  const submitOverride = async (studentId, driveId, actionStatus, remarks = '') => {
    try {
      await axios.patch(
        `${API_BASE}/admin/students/${studentId}/eligibility`,
        { driveId, status: actionStatus, remarks },
        getAuthHeaders()
      );
      showToast(`Student ${studentId} marked as ${humanize(actionStatus)}`);
      setOverrideTarget(null);
      fetchAdminStudents();
    } catch {
      toast.error('Failed to update student eligibility.');
    }
  };

  const handleOverrideEligibility = (studentId, driveId, actionStatus, extra = {}) => {
    if (actionStatus === 'RESET') {
      submitOverride(studentId, driveId, 'RESET');
      return;
    }
    setOverrideTarget({ studentId, driveId, status: actionStatus, remarks: OVERRIDE_DEFAULTS[actionStatus], ...extra });
  };

  const filteredDrives = drives.filter(d => {
    const matchesSearch =
      d.company_name.toLowerCase().includes(driveSearch.toLowerCase()) ||
      d.role_title.toLowerCase().includes(driveSearch.toLowerCase()) ||
      d.mandatory_skills.some(s => s.toLowerCase().includes(driveSearch.toLowerCase()));
    if (statusFilter === 'ALL') return matchesSearch;
    if (statusFilter === 'APPROVED') return matchesSearch && d.approval_status === 'APPROVED';
    if (statusFilter === 'REJECTED') return matchesSearch && d.approval_status === 'REJECTED';
    return matchesSearch;
  });

  const filteredStudents = studentsData.filter(s => {
    const q = studentSearch.toLowerCase();
    return (
      s.profile.student_name.toLowerCase().includes(q) ||
      s.profile.student_id.toLowerCase().includes(q) ||
      s.profile.department.toLowerCase().includes(q)
    );
  });

  // ==========================================
  // Not signed in: authority login
  // ==========================================
  if (!user) {
    return (
      <div className="mx-auto max-w-sm animate-fade-up pt-6 sm:pt-12">
        <div className="mb-8 text-center">
          <IconTile icon={Lock} tone="brand" size="lg" className="mx-auto mb-5" />
          <h1 className="text-2xl font-semibold tracking-tight">Authority sign in</h1>
          <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
            Restricted to placement cell teachers and authorities managing drives, candidate registers and eligibility.
          </p>
        </div>
        <Card className="p-6">
          {authError && <Alert variant="destructive" className="mb-4">{authError}</Alert>}
          <form onSubmit={handleAuthorityLogin} className="grid gap-4">
            <Field label="Email or username" htmlFor="authority-email">
              <Input
                id="authority-email"
                icon={Mail}
                required
                autoComplete="username"
                placeholder="name@university.edu"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
              />
            </Field>
            <Field label="Password" htmlFor="authority-password">
              <Input
                id="authority-password"
                type="password"
                icon={KeyRound}
                required
                autoComplete="current-password"
                placeholder="••••••••"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
              />
            </Field>
            <Button type="submit" variant="brand" size="lg" disabled={authLoading} className="mt-1 w-full">
              {authLoading && <Spinner />} {authLoading ? 'Signing in…' : 'Sign in'}
            </Button>
          </form>
        </Card>
        <p className="mt-6 text-center text-[13px] text-muted-foreground">
          Are you a student?{' '}
          <Button variant="link" className="text-[13px]" onClick={() => navigate('/placement')}>
            Go to the student portal
          </Button>
        </p>
      </div>
    );
  }

  // ==========================================
  // Signed in as a student
  // ==========================================
  if (!isUserAdmin) {
    return (
      <div className="mx-auto max-w-md animate-fade-up pt-6 sm:pt-12">
        <Card className="p-8 text-center">
          <IconTile icon={ShieldAlert} tone="destructive" size="lg" className="mx-auto mb-5" />
          <h1 className="text-xl font-semibold tracking-tight">This area is restricted</h1>
          <p className="mt-2 text-sm leading-relaxed text-pretty text-muted-foreground">
            You&apos;re signed in as a student (<span className="font-medium text-foreground">{user.email}</span>). Drive
            management, candidate registers and eligibility overrides are reserved for placement cell teachers and authorities.
          </p>
          <div className="mt-6 flex flex-col justify-center gap-2 sm:flex-row">
            <Button onClick={() => navigate('/placement')}>
              <ArrowLeft /> Student portal
            </Button>
            <Button variant="outline" onClick={logout}>
              <LogOut /> Sign out
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  // ==========================================
  // Authority console
  // ==========================================
  const approvedActive = drives.filter(d => d.approval_status === 'APPROVED' && d.is_active).length;
  const rejectedInactive = drives.filter(d => d.approval_status === 'REJECTED' || !d.is_active).length;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={
          <>
            <Badge variant="brand"><ShieldCheck /> Placement authority</Badge>
            <span className="truncate">{user.email}</span>
          </>
        }
        title="Placement console"
        description="Manage company drives, review student eligibility, move candidates through hiring rounds, and monitor batch readiness."
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/placement')}>
              <GraduationCap /> Student view
            </Button>
            <Button variant="muted" onClick={() => { logout(); navigate('/'); }}>
              <LogOut /> Sign out
            </Button>
          </>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label="Total drives" value={drives.length} icon={Building2} />
        <StatCard label="Active & approved" value={approvedActive} tone="success" icon={CheckCircle2} />
        <StatCard label="Rejected / inactive" value={rejectedInactive} tone={rejectedInactive ? 'destructive' : 'default'} icon={XCircle} />
        <StatCard
          label="Candidate pool"
          value={studentsData.length || '—'}
          hint={studentsData.length ? 'Students with profiles' : 'Open Eligibility to load'}
          icon={Users}
        />
      </div>

      <Tabs value={adminTab} onValueChange={setAdminTab}>
        <TabsList variant="underline" className="mb-6">
          <TabsTrigger value="drives"><Building /> Drives <TabCount>{drives.length}</TabCount></TabsTrigger>
          <TabsTrigger value="students"><UserCheck /> Eligibility</TabsTrigger>
          <TabsTrigger value="candidates"><Users /> Candidate register</TabsTrigger>
          <TabsTrigger value="applications"><FileCheck /> Applications</TabsTrigger>
          <TabsTrigger value="admins"><ShieldCheck /> Admins {adminsList.length > 0 && <TabCount>{adminsList.length}</TabCount>}</TabsTrigger>
          <TabsTrigger value="analytics"><BarChart2 /> Analytics</TabsTrigger>
        </TabsList>

        {/* DRIVES */}
        <TabsContent value="drives">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center">
            <Input
              icon={Search}
              aria-label="Filter drives"
              placeholder="Filter by company, role or skill…"
              value={driveSearch}
              onChange={(e) => setDriveSearch(e.target.value)}
              className="h-10"
            />
            <div className="flex items-center gap-2">
              <Tabs value={statusFilter} onValueChange={setStatusFilter}>
                <TabsList className="h-10">
                  {['ALL', 'APPROVED', 'REJECTED'].map((f) => (
                    <TabsTrigger key={f} value={f} className="px-3">{humanize(f)}</TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
              <Button onClick={handleOpenAddModal} className="h-10">
                <Plus /> New drive
              </Button>
            </div>
          </div>

          {drivesLoading && drives.length === 0 ? (
            <LoadingGrid />
          ) : filteredDrives.length === 0 ? (
            <EmptyState
              icon={Building2}
              title="No matching drives"
              description={drives.length ? 'Try a different search or status filter.' : 'Create your first recruitment drive to get started.'}
              action={<Button onClick={handleOpenAddModal}><Plus /> New drive</Button>}
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filteredDrives.map((drive) => {
                const isApproved = drive.approval_status === 'APPROVED';
                return (
                  <Card key={drive.id} className="flex flex-col">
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
                        <Badge variant={isApproved ? 'success' : 'destructive'}>
                          {isApproved ? <CheckCircle2 /> : <XCircle />} {humanize(drive.approval_status)}
                        </Badge>
                      </div>

                      {drive.description && (
                        <p className="mt-4 line-clamp-2 text-[13px] leading-relaxed text-muted-foreground">{drive.description}</p>
                      )}

                      <MetaList
                        className="mt-4 rounded-lg border bg-muted/30 p-3"
                        items={[
                          { label: 'Package', value: `${drive.package_lpa} LPA`, icon: IndianRupee },
                          { label: 'Min CGPA', value: drive.min_cgpa, icon: GraduationCap },
                          { label: 'Drive date', value: formatDate(drive.drive_date), icon: CalendarDays },
                          { label: 'Departments', value: drive.eligibility_departments.join(', '), icon: Building2 },
                        ]}
                      />

                      <div className="mt-4">
                        <div className="mb-2 text-xs text-muted-foreground">Mandatory skills</div>
                        <div className="flex flex-wrap gap-1.5">
                          {drive.mandatory_skills.map((skill, idx) => (
                            <Badge key={idx} variant="outline" className="font-normal">{skill}</Badge>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 border-t px-4 py-3">
                      {isApproved ? (
                        <Button variant="destructive-soft" size="sm" onClick={() => handleToggleDriveStatus(drive.id, 'REJECTED')}>
                          <XCircle /> Reject
                        </Button>
                      ) : (
                        <Button variant="success-soft" size="sm" onClick={() => handleToggleDriveStatus(drive.id, 'APPROVED')}>
                          <CheckCircle2 /> Approve
                        </Button>
                      )}
                      <div className="ml-auto flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => handleOpenEditModal(drive)}>
                          <Edit3 /> Edit
                        </Button>
                        <Button variant="ghost" size="icon-sm" onClick={() => handleExportDriveCSV(drive.id, drive.company_name)} title="Export candidates CSV" aria-label="Export candidates CSV">
                          <Download />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={() => setDeleteTarget({ id: drive.id, company: drive.company_name })}
                          title="Delete drive"
                          aria-label="Delete drive"
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* ELIGIBILITY */}
        <TabsContent value="students">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row">
            <Input
              icon={Search}
              aria-label="Search candidates"
              placeholder="Search by name, student ID or department…"
              value={studentSearch}
              onChange={(e) => setStudentSearch(e.target.value)}
              className="h-10"
            />
            <Select
              aria-label="Filter by drive"
              value={selectedDriveFilter}
              onChange={(e) => setSelectedDriveFilter(e.target.value)}
              className="h-10"
              wrapperClassName="sm:w-72"
            >
              <option value="">All recruitment drives</option>
              {drives.map(d => (
                <option key={d.id} value={d.id}>{d.company_name} — {d.role_title}</option>
              ))}
            </Select>
          </div>

          {studentsLoading && studentsData.length === 0 ? (
            <div className="grid gap-4">{[0, 1].map((i) => <Skeleton key={i} className="h-64 rounded-xl" />)}</div>
          ) : filteredStudents.length === 0 ? (
            <EmptyState icon={UserCheck} title="No candidates match your search" description="Try another name, ID or department." />
          ) : (
            <div className="grid gap-4">
              {filteredStudents.map((item) => {
                const { profile, drives: studentDrives } = item;
                return (
                  <Card key={profile.student_id} className="overflow-hidden">
                    <div className="flex flex-col gap-4 border-b p-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                          {initials(profile.student_name)}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="font-semibold">{profile.student_name}</h3>
                            <code className="rounded bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground">{profile.student_id}</code>
                          </div>
                          <div className="mt-0.5 text-[13px] text-muted-foreground">
                            {profile.department} · CGPA <span className="font-medium text-foreground tabular-nums">{profile.cgpa}</span>
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-1.5 lg:max-w-[55%] lg:justify-end">
                        {Object.entries(profile.skills || {}).map(([skill, prof]) => (
                          <span key={skill} className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-0.5 text-xs">
                            {skill} <span className="font-mono text-[11px] text-muted-foreground">{prof}</span>
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="grid gap-3 bg-muted/20 p-5 md:grid-cols-2 xl:grid-cols-3">
                      {studentDrives.map((dRec) => {
                        const isEligible = dRec.eligibility.is_eligible;
                        const override = dRec.admin_override;
                        return (
                          <div key={dRec.drive_id} className="flex flex-col rounded-lg border bg-card p-4">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate text-sm font-medium">{dRec.drive_company}</div>
                                <div className="truncate text-xs text-muted-foreground">{dRec.drive_role}</div>
                              </div>
                              <Badge variant={isEligible ? 'success' : 'destructive'} size="sm">{humanize(dRec.eligibility.status)}</Badge>
                            </div>

                            <div className="mt-3">
                              <div className="mb-1.5 flex justify-between text-xs">
                                <span className="text-muted-foreground">Readiness</span>
                                <span className="font-mono tabular-nums">{dRec.readiness.readiness_score}%</span>
                              </div>
                              <Progress value={dRec.readiness.readiness_score} tone="brand" label="Readiness" />
                            </div>

                            {!isEligible && dRec.eligibility.gap_reasons?.length > 0 && (
                              <p className="mt-3 text-xs leading-relaxed text-destructive">
                                {dRec.eligibility.gap_reasons.join(' · ')}
                              </p>
                            )}

                            {override && (
                              <div className="mt-3 rounded-md bg-brand/[0.07] px-2.5 py-1.5 text-xs text-brand">
                                <span className="font-medium">Override:</span> {override.remarks || override.status}
                              </div>
                            )}

                            <div className="mt-auto flex gap-1.5 pt-4">
                              <Button
                                variant="success-soft"
                                size="xs"
                                className="flex-1"
                                onClick={() => handleOverrideEligibility(profile.student_id, dRec.drive_id, 'APPROVED', { studentName: profile.student_name, company: dRec.drive_company })}
                              >
                                <CheckCircle2 /> Approve
                              </Button>
                              <Button
                                variant="destructive-soft"
                                size="xs"
                                className="flex-1"
                                onClick={() => handleOverrideEligibility(profile.student_id, dRec.drive_id, 'REJECTED', { studentName: profile.student_name, company: dRec.drive_company })}
                              >
                                <XCircle /> Reject
                              </Button>
                              {override && (
                                <Button
                                  variant="outline"
                                  size="xs"
                                  onClick={() => handleOverrideEligibility(profile.student_id, dRec.drive_id, 'RESET')}
                                  title="Reset to system decision"
                                >
                                  <RotateCcw /> Reset
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        {/* CANDIDATE REGISTER */}
        <TabsContent value="candidates">
          <SectionHeading
            title="Candidate readiness register"
            description="Filter candidates by drive, department or readiness. Access is restricted to placement authorities and logged."
            actions={
              <Button variant="outline" size="sm" onClick={handleExportRegisterCSV} disabled={!recruiterCandidates.length}>
                <Download /> Export CSV
              </Button>
            }
          />
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-end gap-3 border-b bg-muted/20 p-4">
              <Field label="Drive" htmlFor="rec-drive" className="min-w-52 flex-1">
                <Select
                  id="rec-drive"
                  value={recFilterDrive}
                  onChange={(e) => { setRecFilterDrive(e.target.value); fetchCandidateRegister({ driveId: e.target.value }); }}
                >
                  <option value="">All company drives</option>
                  {drives.map((d) => <option key={d.id} value={d.id}>{d.company_name} — {d.role_title}</option>)}
                </Select>
              </Field>
              <Field label="Department" htmlFor="rec-dept" className="min-w-40 flex-1">
                <Input id="rec-dept" placeholder="Any department" value={recFilterDept} onChange={(e) => setRecFilterDept(e.target.value)} />
              </Field>
              <Field label="Min readiness %" htmlFor="rec-min" className="w-32">
                <Input id="rec-min" type="number" min="0" max="100" value={recFilterMinReadiness} onChange={(e) => setRecFilterMinReadiness(e.target.value)} />
              </Field>
              <Label className="flex h-9 cursor-pointer items-center gap-2 font-normal">
                <Checkbox
                  checked={recFilterEligibleOnly}
                  onChange={(e) => { setRecFilterEligibleOnly(e.target.checked); fetchCandidateRegister({ eligibleOnly: e.target.checked }); }}
                />
                Eligible only
              </Label>
              <Button onClick={() => fetchCandidateRegister()} className="ml-auto">Apply filters</Button>
            </div>

            {recruiterLoading ? (
              <div className="grid gap-2 p-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-10" />)}</div>
            ) : recruiterCandidates.length === 0 ? (
              <div className="px-6 py-14 text-center text-sm text-muted-foreground">No candidates match these filters.</div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead className="text-right">CGPA</TableHead>
                    <TableHead>Top skills</TableHead>
                    <TableHead className="w-48">Max readiness</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recruiterCandidates.map((c) => (
                    <TableRow key={c.student.student_id}>
                      <TableCell>
                        <div className="font-medium">{c.student.student_name}</div>
                        <code className="text-[11px] text-muted-foreground">{c.student.student_id}</code>
                      </TableCell>
                      <TableCell className="text-muted-foreground">{c.student.department}</TableCell>
                      <TableCell className="text-right font-mono tabular-nums">{c.student.cgpa}</TableCell>
                      <TableCell className="max-w-64 truncate text-muted-foreground">
                        {Object.keys(c.student.skills || {}).slice(0, 4).join(', ')}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <Progress value={c.max_readiness ?? 0} tone="brand" className="w-20" label="Max readiness" />
                          <span className="font-mono text-xs tabular-nums">{c.max_readiness ?? 0}%</span>
                          <span className="text-xs text-muted-foreground">· {c.readiness_records.length} drives</span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </Card>
        </TabsContent>

        {/* APPLICATIONS */}
        <TabsContent value="applications">
          <SectionHeading
            title="Applications pipeline"
            description="Move candidates through hiring rounds: Applied → Shortlisted → Online test → Interview → Selected."
            actions={
              <Button variant="outline" size="sm" onClick={fetchAdminApplications} disabled={applicationsLoading}>
                <RefreshCw className={cn(applicationsLoading && 'animate-spin')} /> Refresh
              </Button>
            }
          />
          {applicationsLoading && adminApplications.length === 0 ? (
            <Card className="grid gap-2 p-4">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-12" />)}</Card>
          ) : adminApplications.length === 0 ? (
            <EmptyState icon={FileCheck} title="No applications yet" description="Students can apply to approved drives from their placement hub." />
          ) : (
            <Card className="overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Student</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Company & role</TableHead>
                    <TableHead>Applied</TableHead>
                    <TableHead className="w-48">Round</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {adminApplications.map((app) => (
                    <TableRow key={app.id}>
                      <TableCell>
                        <div className="font-medium">{app.student_name}</div>
                        <code className="text-[11px] text-muted-foreground">{app.student_id}</code>
                      </TableCell>
                      <TableCell>
                        <div>{app.department}</div>
                        <div className="text-xs text-muted-foreground">CGPA <span className="font-mono tabular-nums">{app.cgpa}</span></div>
                      </TableCell>
                      <TableCell>
                        <div className="font-medium">{app.drive_details?.company_name || `Drive #${app.drive_id}`}</div>
                        <div className="text-xs text-muted-foreground">{app.drive_details?.role_title}</div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-muted-foreground">{formatDate(app.applied_at)}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <StatusDot tone={statusVariant(app.status)} className="size-2" />
                          <Select
                            aria-label={`Round for ${app.student_name}`}
                            value={app.status}
                            onChange={(e) => handleUpdateApplicationStatus(app.id, e.target.value)}
                            className="h-8 text-[13px]"
                            wrapperClassName="flex-1"
                          >
                            {APPLICATION_STATUSES.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
                          </Select>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </TabsContent>

        {/* ADMINS */}
        <TabsContent value="admins">
          <SectionHeading
            title="Administrators"
            description={<>Placement officers stored in the dedicated <code className="rounded bg-muted px-1 py-0.5 text-[11px]">resume_analyzer.admins</code> collection.</>}
            actions={
              <>
                <Button variant="outline" size="sm" onClick={fetchAdminsList} disabled={adminsLoading}>
                  <RefreshCw className={cn(adminsLoading && 'animate-spin')} /> Refresh
                </Button>
                <Button size="sm" onClick={() => { setAdminModalError(''); setIsAdminModalOpen(true); }}>
                  <Plus /> Add administrator
                </Button>
              </>
            }
          />
          {adminsLoading && adminsList.length === 0 ? (
            <LoadingGrid className="h-48" />
          ) : adminsList.length === 0 ? (
            <EmptyState icon={ShieldCheck} title="No administrators found" description="Provision an administrator to grant console access." />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {adminsList.map((adm, idx) => (
                <Card key={adm._id || idx} className="flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <div className="flex size-11 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-brand/80 to-brand text-sm font-semibold text-white">
                      {initials(adm.username || 'A')}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate font-semibold">{adm.username}</h3>
                      <div className="truncate text-[13px] text-muted-foreground">{adm.designation || 'Placement Officer'}</div>
                    </div>
                    <Badge variant="success" size="sm"><ShieldCheck /> Verified</Badge>
                  </div>
                  <dl className="mt-5 mb-5 grid gap-2 text-[13px]">
                    <div className="flex items-center gap-2"><Mail className="size-3.5 text-muted-foreground" /><span className="truncate">{adm.email}</span></div>
                    <div className="flex items-center gap-2"><Building2 className="size-3.5 text-muted-foreground" /><span className="truncate">{adm.department || 'Training & Placement Cell'}</span></div>
                    {adm.phone_number && <div className="flex items-center gap-2"><Phone className="size-3.5 text-muted-foreground" />{adm.phone_number}</div>}
                    <div className="flex items-center gap-2"><KeyRound className="size-3.5 text-muted-foreground" />Role: <span className="font-medium">{adm.role || 'admin'}</span></div>
                  </dl>
                  <div className="mt-auto flex items-center justify-between border-t pt-3 text-xs text-muted-foreground">
                    <span>ID <code className="text-[11px]">{(adm._id || '').slice(-6) || 'root'}</code></span>
                    <span className="flex items-center gap-1.5 text-success"><span className="size-1.5 rounded-full bg-success" />Active</span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ANALYTICS */}
        <TabsContent value="analytics" className="grid gap-10">
          {batchAnalytics ? (
            <section>
              <SectionHeading icon={BarChart2} title="Batch placement & skill gaps" description="Campus-wide eligibility and readiness across all approved drives." />
              <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
                <StatCard label="Batch eligibility rate" value={`${batchAnalytics.overall_eligibility_rate_pct}%`} tone="success" />
                <StatCard label="Avg readiness" value={`${batchAnalytics.avg_readiness_score}%`} tone="brand" />
                <StatCard label="Avg offer package" value={`${batchAnalytics.avg_package_lpa} LPA`} tone="info" />
                <StatCard label="Applications / selected" value={`${batchAnalytics.total_applications} / ${batchAnalytics.selected_count}`} tone="warning" />
              </div>
              {batchAnalytics.top_skill_gaps?.length > 0 && (
                <Card className="mt-4">
                  <CardHeader>
                    <CardTitle>Top mandatory skill gaps</CardTitle>
                    <CardDescription>Prioritise these for workshops and training sessions.</CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-3">
                    {(() => {
                      const max = Math.max(...batchAnalytics.top_skill_gaps.map((g) => g.missing_count), 1);
                      return batchAnalytics.top_skill_gaps.map((g) => (
                        <div key={g.skill} className="grid grid-cols-[minmax(0,10rem)_1fr_auto] items-center gap-3 text-sm">
                          <span className="truncate">{g.skill}</span>
                          <Progress value={(g.missing_count / max) * 100} tone="destructive" className="h-2" label={g.skill} />
                          <span className="font-mono text-xs text-muted-foreground tabular-nums">{g.missing_count}</span>
                        </div>
                      ));
                    })()}
                  </CardContent>
                </Card>
              )}
            </section>
          ) : (
            <LoadingGrid count={4} className="h-24" />
          )}

          <section>
            <SectionHeading icon={Database} title="Data collections" description="MongoDB cluster overview." />
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              <StatCard label="admins" value={adminsList.length || 1} hint="Placement officers & clearances" tone="brand" />
              <StatCard label="users" value="Active" hint="Registered student profiles" />
              <StatCard label="analyses" value="Archive" hint="Parsed resumes & AI reports" />
              <StatCard label="drives" value={drives.length} hint="Hiring schedules & skill matrix" />
            </div>
          </section>

          <section>
            <SectionHeading icon={ShieldCheck} title="Security & access" />
            <div className="grid gap-3 md:grid-cols-3">
              {[
                { title: 'Role-based access', body: "Endpoints verify tokens carry role: 'admin' before any drive change or student waiver." },
                { title: 'Password hashing', body: 'Administrator credentials are hashed with salted bcrypt before they are stored.' },
                { title: 'Signed sessions', body: 'Sessions use signed JSON Web Tokens with expiry and renewal.' },
              ].map((s) => (
                <Card key={s.title} className="p-5">
                  <div className="flex items-center gap-2 text-sm font-medium"><Lock className="size-3.5 text-success" /> {s.title}</div>
                  <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">{s.body}</p>
                </Card>
              ))}
            </div>
          </section>

          <section>
            <SectionHeading icon={FileText} title="Recruiter access log" description={`${auditLogs.length} recent queries`} />
            {auditLogs.length === 0 ? (
              <EmptyState icon={FileText} title="No access logged yet" description="Candidate register queries will be recorded here." />
            ) : (
              <Card className="overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Recruiter</TableHead>
                      <TableHead>Action</TableHead>
                      <TableHead>Drive</TableHead>
                      <TableHead className="text-right">Timestamp</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditLogs.slice(0, 15).map((log, i) => (
                      <TableRow key={log.id || i}>
                        <TableCell>{log.recruiter_email}</TableCell>
                        <TableCell><code className="rounded bg-muted px-1.5 py-0.5 text-[11px]">{log.action}</code></TableCell>
                        <TableCell className="text-muted-foreground">{log.drive_company || 'All drives'}</TableCell>
                        <TableCell className="text-right whitespace-nowrap text-muted-foreground">
                          {formatDate(log.timestamp, { dateStyle: 'medium', timeStyle: 'short' })}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </Card>
            )}
          </section>
        </TabsContent>
      </Tabs>

      {/* Provision admin */}
      <Dialog open={isAdminModalOpen} onOpenChange={setIsAdminModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add administrator</DialogTitle>
            <DialogDescription>Grant a placement officer access to this console.</DialogDescription>
          </DialogHeader>
          {adminModalError && <Alert variant="destructive">{adminModalError}</Alert>}
          <form onSubmit={handleCreateAdmin} className="grid gap-4">
            <Field label="Full name" htmlFor="adm-name">
              <Input id="adm-name" required placeholder="e.g. Dr. Rajesh Kumar" value={adminFormData.username} onChange={(e) => setAdminFormData({ ...adminFormData, username: e.target.value })} />
            </Field>
            <Field label="University email" htmlFor="adm-email">
              <Input id="adm-email" type="email" required placeholder="placement.officer@university.edu" value={adminFormData.email} onChange={(e) => setAdminFormData({ ...adminFormData, email: e.target.value })} />
            </Field>
            <Field label="Initial password" htmlFor="adm-pass">
              <Input id="adm-pass" type="password" required autoComplete="new-password" placeholder="Create a secure password" value={adminFormData.password} onChange={(e) => setAdminFormData({ ...adminFormData, password: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Designation" htmlFor="adm-desig">
                <Input id="adm-desig" placeholder="Placement Coordinator" value={adminFormData.designation} onChange={(e) => setAdminFormData({ ...adminFormData, designation: e.target.value })} />
              </Field>
              <Field label="Phone" htmlFor="adm-phone">
                <Input id="adm-phone" placeholder="+91-9876543210" value={adminFormData.phone_number} onChange={(e) => setAdminFormData({ ...adminFormData, phone_number: e.target.value })} />
              </Field>
            </div>
            <DialogFooter className="mt-2">
              <Button type="button" variant="outline" onClick={() => setIsAdminModalOpen(false)}>Cancel</Button>
              <Button type="submit">Create administrator</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Add / edit drive */}
      <Dialog open={isDriveModalOpen} onOpenChange={setIsDriveModalOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{modalMode === 'add' ? 'New recruitment drive' : 'Edit drive'}</DialogTitle>
            <DialogDescription>
              {modalMode === 'add'
                ? 'Students are evaluated against these criteria automatically once the drive is approved.'
                : 'Changes apply immediately to eligibility for all students.'}
            </DialogDescription>
          </DialogHeader>
          {modalError && <Alert variant="destructive">{modalError}</Alert>}
          <form onSubmit={handleSaveDrive} className="grid gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company" htmlFor="dr-company">
                <Input id="dr-company" required placeholder="e.g. Google, Atlassian" value={driveFormData.company_name} onChange={(e) => setDriveFormData({ ...driveFormData, company_name: e.target.value })} />
              </Field>
              <Field label="Role title" htmlFor="dr-role">
                <Input id="dr-role" required placeholder="e.g. SDE-1, Cloud Engineer" value={driveFormData.role_title} onChange={(e) => setDriveFormData({ ...driveFormData, role_title: e.target.value })} />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Package (LPA)" htmlFor="dr-pkg">
                <Input id="dr-pkg" type="number" step="0.5" value={driveFormData.package_lpa} onChange={(e) => setDriveFormData({ ...driveFormData, package_lpa: e.target.value })} />
              </Field>
              <Field label="Min CGPA" htmlFor="dr-cgpa">
                <Input id="dr-cgpa" type="number" step="0.1" required value={driveFormData.min_cgpa} onChange={(e) => setDriveFormData({ ...driveFormData, min_cgpa: e.target.value })} />
              </Field>
              <Field label="Drive date" htmlFor="dr-date" className="col-span-2 sm:col-span-1">
                <Input id="dr-date" type="date" value={driveFormData.drive_date} onChange={(e) => setDriveFormData({ ...driveFormData, drive_date: e.target.value })} />
              </Field>
            </div>
            <Field label="Eligible departments" htmlFor="dr-depts" hint="Comma separated">
              <Input id="dr-depts" placeholder="Computer Science, Information Technology, Electronics" value={driveFormData.eligibility_departments} onChange={(e) => setDriveFormData({ ...driveFormData, eligibility_departments: e.target.value })} />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Mandatory skills" htmlFor="dr-mand" hint="Comma separated">
                <Input id="dr-mand" required placeholder="Java, SQL, Problem Solving" value={driveFormData.mandatory_skills} onChange={(e) => setDriveFormData({ ...driveFormData, mandatory_skills: e.target.value })} />
              </Field>
              <Field label="Preferred skills" htmlFor="dr-pref" hint="Comma separated">
                <Input id="dr-pref" placeholder="Docker, Kubernetes, AWS" value={driveFormData.preferred_skills} onChange={(e) => setDriveFormData({ ...driveFormData, preferred_skills: e.target.value })} />
              </Field>
            </div>
            <Field label="Job description" htmlFor="dr-desc">
              <Textarea id="dr-desc" rows={4} placeholder="Responsibilities, team and hiring scope…" value={driveFormData.description} onChange={(e) => setDriveFormData({ ...driveFormData, description: e.target.value })} />
            </Field>
            <DialogFooter className="mt-2">
              <Button type="button" variant="outline" onClick={() => setIsDriveModalOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={driveSaving}>
                {driveSaving && <Spinner />} {modalMode === 'add' ? 'Create drive' : 'Save changes'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <DialogContent className="max-w-md" hideClose>
          <DialogHeader className="pr-0">
            <IconTile icon={Trash2} tone="destructive" className="mb-2" />
            <DialogTitle>Delete the {deleteTarget?.company} drive?</DialogTitle>
            <DialogDescription>
              This permanently removes the drive and can&apos;t be undone. Students will no longer see it.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button>
            <Button variant="destructive" onClick={handleDeleteDrive}><Trash2 /> Delete drive</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Eligibility override */}
      <Dialog open={!!overrideTarget} onOpenChange={(open) => !open && setOverrideTarget(null)}>
        <DialogContent className="max-w-md">
          {overrideTarget && (
            <form
              className="grid gap-5"
              onSubmit={(e) => {
                e.preventDefault();
                const fallback = overrideTarget.status === 'APPROVED' ? 'Approved by Placement Officer.' : 'Administrative hold.';
                submitOverride(overrideTarget.studentId, overrideTarget.driveId, overrideTarget.status, overrideTarget.remarks.trim() || fallback);
              }}
            >
              <DialogHeader>
                <DialogTitle>
                  {overrideTarget.status === 'APPROVED' ? 'Approve eligibility' : 'Reject eligibility'}
                </DialogTitle>
                <DialogDescription>
                  {overrideTarget.studentName ? <><span className="font-medium text-foreground">{overrideTarget.studentName}</span> · {overrideTarget.company}. </> : null}
                  This overrides the automatic eligibility decision.
                </DialogDescription>
              </DialogHeader>
              <Field
                label={overrideTarget.status === 'APPROVED' ? 'Justification / waiver notes' : 'Reason for rejection'}
                htmlFor="override-remarks"
              >
                <Textarea
                  id="override-remarks"
                  rows={3}
                  autoFocus
                  value={overrideTarget.remarks}
                  onChange={(e) => setOverrideTarget({ ...overrideTarget, remarks: e.target.value })}
                />
              </Field>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setOverrideTarget(null)}>Cancel</Button>
                <Button type="submit" variant={overrideTarget.status === 'APPROVED' ? 'default' : 'destructive'}>
                  {overrideTarget.status === 'APPROVED' ? <CheckCircle2 /> : <XCircle />}
                  {overrideTarget.status === 'APPROVED' ? 'Approve' : 'Reject'}
                </Button>
              </DialogFooter>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PlacementAdmin;
