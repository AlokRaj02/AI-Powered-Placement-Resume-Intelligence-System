import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, CheckCircle2, ChevronDown, Copy, Download, FileText, ListChecks, Plus,
  RefreshCw, Sparkles, Target,
} from 'lucide-react';
import axios from 'axios';
import { toast } from 'sonner';
import { Button } from './ui/button';
import { Badge, StatusDot } from './ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Textarea } from './ui/input';
import { Alert, Progress, ScoreRing, Skeleton, Spinner } from './ui/feedback';
import { EmptyState, PageHeader } from './ui/page';
import { cn, scoreTone } from '@/lib/utils';

const TARGET = 80;

const Optimizer = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const textareaRef = useRef(null);

  const [result, setResult] = useState(null);
  const [editedText, setEditedText] = useState('');
  const [jobDescription, setJobDescription] = useState('');

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [rescanError, setRescanError] = useState('');

  const [activeSkillSuggestions, setActiveSkillSuggestions] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestionError, setSuggestionError] = useState('');

  const [checkedItems, setCheckedItems] = useState(new Set());
  const [showJobDesc, setShowJobDesc] = useState(false);

  useEffect(() => {
    const initialResult = location.state?.result || JSON.parse(localStorage.getItem('latest_analysis') || 'null');
    if (initialResult) {
      setResult(initialResult);
      setEditedText(initialResult.resume_text || '');
      setJobDescription(initialResult.job_description || '');
    }
  }, [location]);

  if (!result) {
    return (
      <EmptyState
        icon={Sparkles}
        title="No resume to optimize yet"
        description="Run an analysis first — the optimizer opens your resume next to its gap report so you can edit and re-score."
        action={<Button onClick={() => navigate('/')}>Analyze a resume</Button>}
        className="mt-6"
      />
    );
  }

  const { score, missing_skills, feedback } = result;
  const tone = scoreTone(score);

  const handleRescan = async () => {
    if (!editedText || !jobDescription) {
      return setRescanError('Both resume text and a job description are required to re-score.');
    }
    setIsAnalyzing(true);
    setRescanError('');
    try {
      const response = await axios.post('/api/analyze', {
        resume_text: editedText,
        job_description: jobDescription
      }, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      setResult(response.data);
      localStorage.setItem('latest_analysis', JSON.stringify(response.data));
      toast.success('Score updated', { description: `New match score: ${response.data.score}` });
    } catch (err) {
      setRescanError(err.response?.data?.error || 'Re-score failed. Please check your connection.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const fetchSuggestions = async (skill) => {
    if (activeSkillSuggestions === skill) {
      setActiveSkillSuggestions('');
      return;
    }
    setActiveSkillSuggestions(skill);
    setSuggestions([]);
    setLoadingSuggestions(true);
    setSuggestionError('');
    try {
      const response = await axios.post('/api/optimize/suggest', {
        resume_text: editedText,
        job_description: jobDescription,
        missing_skill: skill
      }, {
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      setSuggestions(response.data.bullet_points || []);
    } catch (err) {
      setSuggestionError(err.response?.data?.error || 'Failed to generate suggestions.');
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleInsertSuggestion = (bulletText) => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const startPos = textarea.selectionStart;
    const endPos = textarea.selectionEnd;
    const insertion = `\n- ${bulletText}\n`;
    setEditedText(editedText.substring(0, startPos) + insertion + editedText.substring(endPos));
    toast.success('Bullet inserted at your cursor');
    setTimeout(() => {
      textarea.focus();
      const newCursorPos = startPos + insertion.length;
      textarea.setSelectionRange(newCursorPos, newCursorPos);
    }, 50);
  };

  const handleCopyText = () => {
    navigator.clipboard.writeText(editedText);
    toast.success('Resume copied to clipboard');
  };

  const handleDownload = () => {
    const element = document.createElement('a');
    const file = new Blob([editedText], { type: 'text/plain' });
    element.href = URL.createObjectURL(file);
    element.download = 'optimized-resume.txt';
    document.body.appendChild(element);
    element.click();
    document.body.removeChild(element);
    toast.success('Downloaded optimized-resume.txt');
  };

  const toggleCheckedItem = (index) => {
    const next = new Set(checkedItems);
    if (next.has(index)) next.delete(index); else next.add(index);
    setCheckedItems(next);
  };

  const words = editedText.split(/\s+/).filter(Boolean).length;
  const totalSteps = feedback?.suggestions?.length || 0;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={
          <Button variant="link" className="text-muted-foreground hover:text-foreground" onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="size-3.5" /> Back to report
          </Button>
        }
        title="Optimizer"
        description="Edit your resume alongside its gap analysis, insert AI-generated bullet points, then re-score."
      />

      <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        {/* Editor */}
        <Card className="flex flex-col overflow-hidden lg:sticky lg:top-20">
          <div className="flex items-center justify-between gap-3 border-b px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2 text-sm font-medium">
              <FileText className="size-4 text-muted-foreground" /> Resume text
            </div>
            <div className="font-mono text-xs text-muted-foreground tabular-nums">
              {words} words · {editedText.length} chars
            </div>
          </div>
          <textarea
            ref={textareaRef}
            aria-label="Resume text"
            className="scrollbar-thin min-h-[420px] w-full flex-1 resize-none bg-transparent px-4 py-4 font-mono text-[13px] leading-6 outline-none placeholder:text-muted-foreground/70 sm:px-5 lg:h-[calc(100dvh-17rem)]"
            value={editedText}
            onChange={(e) => setEditedText(e.target.value)}
            placeholder="Paste or edit your resume text here…"
          />
          {rescanError && (
            <div className="px-4 pb-3 sm:px-5">
              <Alert variant="destructive">{rescanError}</Alert>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-4 py-3 sm:px-5">
            <Button onClick={handleRescan} disabled={isAnalyzing} className="flex-1 sm:flex-none">
              {isAnalyzing ? <Spinner /> : <RefreshCw />}
              {isAnalyzing ? 'Re-scoring…' : 'Recalculate score'}
            </Button>
            <div className="ml-auto flex gap-2">
              <Button variant="outline" size="icon" onClick={handleCopyText} aria-label="Copy text" title="Copy text">
                <Copy />
              </Button>
              <Button variant="outline" size="icon" onClick={handleDownload} aria-label="Download as text" title="Download .txt">
                <Download />
              </Button>
            </div>
          </div>
        </Card>

        {/* Control panel */}
        <div className="grid gap-4 sm:gap-6">
          <Card className="flex items-center gap-5 p-5">
            <ScoreRing value={score} tone={tone} size={92} stroke={8}>
              <span className="text-2xl font-semibold tabular-nums">{score}</span>
            </ScoreRing>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Target className="size-4 text-muted-foreground" /> Match score
              </div>
              <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
                Aim for <span className="font-medium text-foreground">{TARGET}+</span> to clear most recruiter filters.
              </p>
              <Progress value={score} tone={tone} marker={TARGET} className="mt-3" label="Match score" />
            </div>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle><Sparkles /> Skill gaps</CardTitle>
              <CardDescription>Pick a missing skill to generate tailored bullet points you can insert at your cursor.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-2">
              {missing_skills && missing_skills.length > 0 ? (
                missing_skills.map((skill, idx) => {
                  const open = activeSkillSuggestions === skill;
                  return (
                    <div key={idx} className={cn('overflow-hidden rounded-lg border transition-colors', open && 'border-foreground/15 bg-muted/30')}>
                      <button
                        type="button"
                        aria-expanded={open}
                        onClick={() => fetchSuggestions(skill)}
                        className="flex w-full cursor-pointer items-center gap-3 px-3.5 py-2.5 text-left text-sm outline-none transition-colors hover:bg-muted/50 focus-visible:bg-muted/60"
                      >
                        <StatusDot tone="warning" />
                        <span className="flex-1 font-medium">{skill}</span>
                        <span className="text-xs text-muted-foreground">{open ? 'Hide' : 'Suggest'}</span>
                        <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
                      </button>
                      {open && (
                        <div className="animate-fade-in border-t px-3.5 py-3">
                          {loadingSuggestions ? (
                            <div className="grid gap-2">
                              <Skeleton className="h-12" />
                              <Skeleton className="h-12" />
                              <Skeleton className="h-12 w-4/5" />
                            </div>
                          ) : suggestionError ? (
                            <Alert variant="destructive">{suggestionError}</Alert>
                          ) : (
                            <div className="grid gap-2">
                              <p className="text-xs text-muted-foreground">Click a suggestion to insert it into your resume.</p>
                              {suggestions.map((bullet, bIdx) => (
                                <button
                                  key={bIdx}
                                  type="button"
                                  onClick={() => handleInsertSuggestion(bullet)}
                                  className="group flex cursor-pointer gap-2.5 rounded-lg border border-dashed bg-card p-3 text-left text-[13px] leading-relaxed outline-none transition-colors hover:border-brand/50 hover:bg-brand/[0.04] focus-visible:border-brand"
                                >
                                  <Plus className="mt-0.5 size-3.5 shrink-0 text-muted-foreground transition-colors group-hover:text-brand" />
                                  {bullet}
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <Alert variant="success" title="No gaps found">
                  Your resume covers every critical requirement in this job description.
                </Alert>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle><ListChecks /> Action steps</CardTitle>
                {totalSteps > 0 && (
                  <Badge variant="muted" className="tabular-nums">{checkedItems.size}/{totalSteps} done</Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="grid gap-1">
              {totalSteps > 0 ? (
                feedback.suggestions.map((sug, idx) => {
                  const done = checkedItems.has(idx);
                  return (
                    <label
                      key={idx}
                      className="flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 text-sm transition-colors hover:bg-muted/50"
                    >
                      <input
                        type="checkbox"
                        checked={done}
                        onChange={() => toggleCheckedItem(idx)}
                        className="mt-0.5 size-4 shrink-0 cursor-pointer accent-[var(--brand)]"
                      />
                      <span className={cn('leading-relaxed transition-colors', done && 'text-muted-foreground line-through')}>{sug}</span>
                    </label>
                  );
                })
              ) : (
                <p className="text-sm text-muted-foreground">No optimization suggestions available.</p>
              )}
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <button
              type="button"
              aria-expanded={showJobDesc}
              onClick={() => setShowJobDesc(!showJobDesc)}
              className="flex w-full cursor-pointer items-center justify-between gap-2 px-5 py-4 text-left text-sm font-semibold outline-none transition-colors hover:bg-muted/30 focus-visible:bg-muted/40"
            >
              <span className="flex items-center gap-2"><FileText className="size-4 text-muted-foreground" /> Target job description</span>
              <ChevronDown className={cn('size-4 text-muted-foreground transition-transform', showJobDesc && 'rotate-180')} />
            </button>
            {showJobDesc && (
              <div className="animate-fade-in border-t px-5 py-4">
                <Textarea
                  aria-label="Target job description"
                  className="scrollbar-thin min-h-40 resize-y text-[13px]"
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                />
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Optimizer;
