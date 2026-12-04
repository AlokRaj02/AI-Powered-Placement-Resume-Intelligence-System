import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight, Briefcase, CheckCircle2, FileText, Lock, ScanSearch, ShieldCheck, Sparkles,
  Target, UploadCloud, Wand2, X,
} from 'lucide-react';
import axios from 'axios';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Textarea } from './ui/input';
import { Alert, Spinner } from './ui/feedback';
import { IconTile } from './ui/page';
import { cn } from '@/lib/utils';

const FEATURES = [
  {
    icon: Target,
    title: 'Semantic match engine',
    body: 'Scores skill alignment and domain context — not just keyword overlap — so you see how a recruiter would actually read your resume.',
  },
  {
    icon: Wand2,
    title: 'Interactive optimizer',
    body: 'Edit your resume side by side with the gap analysis, generate tailored bullet points, and re-score in seconds.',
  },
  {
    icon: ShieldCheck,
    title: 'ATS-ready guidance',
    body: 'Flags missing competencies, structure and formatting issues that commonly block resumes from reaching a human reviewer.',
  },
];

const STEPS = ['Upload your resume', 'Paste the job description', 'Get a scored, actionable report'];

const UploadForm = () => {
  const [file, setFile] = useState(null);
  const [jobDescription, setJobDescription] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState('');
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  const handleDragOver = (e) => { e.preventDefault(); setIsDragging(true); };
  const handleDragLeave = () => setIsDragging(false);

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) handleFileSelection(e.dataTransfer.files[0]);
  };

  const handleFileChange = (e) => {
    if (e.target.files?.length) handleFileSelection(e.target.files[0]);
    e.target.value = '';
  };

  const handleFileSelection = (selectedFile) => {
    if (
      selectedFile.type.includes('pdf') ||
      selectedFile.type.includes('word') ||
      selectedFile.name.endsWith('.docx') ||
      selectedFile.name.endsWith('.pdf')
    ) {
      setFile(selectedFile); setError('');
    } else {
      setError('Please upload a PDF or DOCX resume.'); setFile(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file || !jobDescription) return setError('Both a resume and a job description are required.');
    setIsAnalyzing(true); setError('');

    const formData = new FormData();
    formData.append('resume', file);
    formData.append('job_description', jobDescription);

    try {
      const response = await axios.post('/api/analyze', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      });
      localStorage.setItem('latest_analysis', JSON.stringify(response.data));
      navigate('/dashboard', { state: { result: response.data } });
    } catch (err) {
      setError(err.response?.data?.error || 'Analysis failed. Please check your connection and try again.');
    } finally { setIsAnalyzing(false); }
  };

  const openPicker = () => fileInputRef.current?.click();
  const wordCount = jobDescription.trim() ? jobDescription.trim().split(/\s+/).length : 0;
  const ready = Boolean(file && jobDescription.trim());

  return (
    <div className="animate-fade-up">
      {/* Hero */}
      <section className="mx-auto max-w-3xl pt-4 pb-10 text-center sm:pt-10 sm:pb-14">
        <Badge variant="outline" size="lg" className="mb-6 gap-1.5 bg-card/60 pl-1.5 font-normal text-muted-foreground shadow-xs backdrop-blur">
          <span className="inline-flex items-center gap-1 rounded-full bg-brand/10 px-2 py-0.5 text-xs font-medium text-brand">
            <Sparkles /> New
          </span>
          Semantic ATS matching, powered by Gemini
        </Badge>
        <h1 className="text-4xl font-semibold tracking-[-0.035em] text-balance sm:text-6xl sm:leading-[1.05]">
          Know exactly how your resume{' '}
          <span className="font-serif font-normal italic tracking-normal text-brand">fits</span> the role.
        </h1>
        <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-pretty text-muted-foreground sm:text-lg">
          Upload your CV, paste the job description, and get a match score with the exact skills and
          changes that will move it up.
        </p>
        <ol className="mt-8 hidden items-center justify-center gap-3 text-[13px] text-muted-foreground sm:flex">
          {STEPS.map((step, i) => (
            <li key={step} className="flex items-center gap-3">
              <span className="flex items-center gap-2">
                <span className="flex size-5 items-center justify-center rounded-full border bg-card font-mono text-[11px] text-foreground">
                  {i + 1}
                </span>
                {step}
              </span>
              {i < STEPS.length - 1 && <span className="h-px w-8 bg-border" />}
            </li>
          ))}
        </ol>
      </section>

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="relative mx-auto max-w-5xl rounded-2xl border bg-card shadow-xl shadow-black/[0.04] ring-1 ring-black/[0.02] dark:shadow-black/40"
      >
        <div className="grid md:grid-cols-2">
          {/* Resume */}
          <div className="flex flex-col gap-4 p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  <FileText className="size-4 text-muted-foreground" /> Resume
                </h2>
                <p className="mt-0.5 text-[13px] text-muted-foreground">PDF or DOCX, up to 5 MB</p>
              </div>
              {file && <Badge variant="success"><CheckCircle2 /> Ready</Badge>}
            </div>

            <div
              role="button"
              tabIndex={0}
              aria-label="Upload resume file"
              onClick={openPicker}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPicker(); }
              }}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              className={cn(
                'group flex min-h-64 flex-1 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-6 py-10 text-center transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30',
                isDragging
                  ? 'border-brand bg-brand/[0.06]'
                  : file
                    ? 'border-success/40 bg-success/[0.04]'
                    : 'bg-muted/40 hover:border-foreground/25 hover:bg-muted/70'
              )}
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".pdf,.doc,.docx"
                hidden
              />
              {file ? (
                <div className="flex w-full max-w-xs items-center gap-3 rounded-xl border bg-card p-3 text-left shadow-xs">
                  <IconTile icon={FileText} tone="success" size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{file.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {(file.size / 1024 / 1024).toFixed(2)} MB · click to replace
                    </div>
                  </div>
                  <Button
                    variant="muted"
                    size="icon-sm"
                    aria-label="Remove file"
                    onClick={(e) => { e.stopPropagation(); setFile(null); }}
                  >
                    <X />
                  </Button>
                </div>
              ) : (
                <>
                  <div className="mb-4 flex size-12 items-center justify-center rounded-2xl border bg-card shadow-xs transition-transform duration-300 group-hover:-translate-y-0.5">
                    <UploadCloud className="size-5 text-muted-foreground" />
                  </div>
                  <div className="text-sm font-medium">
                    {isDragging ? 'Drop to upload' : 'Drop your resume here'}
                  </div>
                  <div className="mt-1 text-[13px] text-muted-foreground">
                    or <span className="font-medium text-foreground underline underline-offset-4">browse files</span>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Job description */}
          <div className="flex flex-col gap-4 border-t p-5 sm:p-6 md:border-t-0 md:border-l">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="flex items-center gap-2 text-[15px] font-semibold">
                  <Briefcase className="size-4 text-muted-foreground" /> Job description
                </h2>
                <p className="mt-0.5 text-[13px] text-muted-foreground">Responsibilities, requirements, key skills</p>
              </div>
              <span className="font-mono text-xs text-muted-foreground tabular-nums">{wordCount} words</span>
            </div>
            <Textarea
              aria-label="Job description"
              className="min-h-64 flex-1 resize-none bg-muted/40 dark:bg-muted/40"
              placeholder="Paste the full job posting here…"
              value={jobDescription}
              onChange={(e) => setJobDescription(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t bg-muted/30 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 rounded-b-2xl">
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <Lock className="size-3.5" /> Your documents are only used to generate this report.
          </p>
          <Button type="submit" size="lg" disabled={!ready || isAnalyzing} className="w-full sm:w-auto">
            {isAnalyzing ? <Spinner /> : <ScanSearch />}
            {isAnalyzing ? 'Analyzing…' : 'Analyze match'}
            {!isAnalyzing && <ArrowRight className="-mr-1 opacity-60" />}
          </Button>
        </div>
      </form>

      {error && (
        <div className="mx-auto mt-4 max-w-5xl">
          <Alert variant="destructive">{error}</Alert>
        </div>
      )}

      {/* Features */}
      <section className="mx-auto mt-24 max-w-5xl sm:mt-32">
        <div className="mb-10 max-w-2xl">
          <p className="text-[13px] font-medium text-brand">Why Resume AI</p>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            Built around how candidates are actually screened.
          </h2>
        </div>
        <div className="grid gap-px overflow-hidden rounded-2xl border bg-border md:grid-cols-3">
          {FEATURES.map(({ icon, title, body }) => (
            <div key={title} className="bg-card p-6 sm:p-7">
              <IconTile icon={icon} size="sm" />
              <h3 className="mt-5 text-[15px] font-semibold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default UploadForm;
