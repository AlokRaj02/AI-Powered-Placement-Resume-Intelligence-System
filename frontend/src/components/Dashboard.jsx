import React, { useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, Award, CheckCircle2, Download, FileSearch, Lightbulb, ListChecks, Sliders,
  Target, TriangleAlert,
} from 'lucide-react';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Progress, ScoreRing, Spinner } from './ui/feedback';
import { EmptyState, PageHeader } from './ui/page';
import { formatDate, scoreTone } from '@/lib/utils';

const VERDICT = {
  success: { label: 'Strong match', text: "Great match — you're a strong candidate for this role." },
  warning: { label: 'Moderate match', text: 'Good foundation, but a few missing skills are worth addressing.' },
  destructive: { label: 'Low match', text: 'Significant gaps for this role. Focus on the missing skills below.' },
};

const Dashboard = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const dashboardRef = useRef(null);
  const [exporting, setExporting] = useState(false);

  const result = location.state?.result || JSON.parse(localStorage.getItem('latest_analysis') || 'null');

  if (!result) {
    return (
      <EmptyState
        icon={FileSearch}
        title="No analysis yet"
        description="Upload a resume and a job description to generate your first match report."
        action={<Button onClick={() => navigate('/')}>Start an analysis</Button>}
        className="mt-6"
      />
    );
  }

  const { score, missing_skills, feedback, skills_breakdown } = result;
  const tone = scoreTone(score);
  const verdict = VERDICT[tone];

  const downloadPDF = async () => {
    const element = dashboardRef.current;
    if (!element) return;
    setExporting(true);
    const opt = {
      margin: 10,
      filename: 'resume-analysis-report.pdf',
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        // Always export a light, printable report and reveal the PDF-only header.
        onclone: (doc) => {
          doc.documentElement.classList.remove('dark');
          doc.querySelectorAll('[data-pdf-only]').forEach((n) => n.classList.replace('hidden', 'flex'));
          // SVGs are rasterized with styles copied from the on-screen theme, so
          // re-resolve their colors from the (light) clone's design tokens.
          const rootStyle = doc.defaultView.getComputedStyle(doc.documentElement);
          doc.querySelectorAll('[data-color-token]').forEach((node) => {
            const color = rootStyle.getPropertyValue(`--${node.dataset.colorToken}`).trim();
            if (color) {
              node.setAttribute('stroke', color);
              node.style.stroke = color;
            }
          });
        },
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
    };
    try {
      const { default: html2pdf } = await import('html2pdf.js');
      await html2pdf().set(opt).from(element).save();
    } finally {
      setExporting(false);
    }
  };

  const displaySkills = skills_breakdown && skills_breakdown.length > 0
    ? skills_breakdown
    : [
        { name: 'Core Skill Alignment', score: Math.round(score) },
        { name: 'Technical Competency', score: Math.min(100, Math.round(score * 1.05)) },
        { name: 'Domain Suitability', score: Math.max(0, Math.round(score * 0.9)) },
        { name: 'Role Experience', score: Math.max(0, Math.round(score * 0.95)) }
      ];

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow={
          <Button variant="link" className="text-muted-foreground hover:text-foreground" onClick={() => navigate('/')}>
            <ArrowLeft className="size-3.5" /> New analysis
          </Button>
        }
        title="Match report"
        description={`Generated ${formatDate(new Date(), { dateStyle: 'long' })}`}
        actions={
          <>
            <Button variant="outline" onClick={() => navigate('/optimizer', { state: { result } })}>
              <Sliders /> Optimize resume
            </Button>
            <Button onClick={downloadPDF} disabled={exporting}>
              {exporting ? <Spinner /> : <Download />} Export PDF
            </Button>
          </>
        }
      />

      <div ref={dashboardRef} className="grid gap-4 bg-background sm:gap-6">
        <div data-pdf-only className="hidden items-center justify-between border-b pb-4">
          <div>
            <div className="text-xl font-semibold tracking-tight">Resume match report</div>
            <div className="text-sm text-muted-foreground">Generated {formatDate(new Date(), { dateStyle: 'long' })}</div>
          </div>
          <div className="text-sm font-semibold text-brand">Resume AI</div>
        </div>
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-5">
          {/* Score */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle><Target /> Overall match</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center gap-5 pt-2 text-center">
              <ScoreRing value={score} tone={tone} size={168} stroke={12}>
                <span className="text-4xl font-semibold tracking-tight tabular-nums">{score}</span>
                <span className="text-xs text-muted-foreground">out of 100</span>
              </ScoreRing>
              <div className="space-y-2">
                <Badge variant={tone} size="lg">{verdict.label}</Badge>
                <p className="mx-auto max-w-xs text-sm leading-relaxed text-muted-foreground">{verdict.text}</p>
              </div>
            </CardContent>
          </Card>

          {/* Breakdown */}
          <Card className="lg:col-span-3">
            <CardHeader>
              <CardTitle><Award /> Skill breakdown</CardTitle>
              <CardDescription>How your resume scores against each competency in the job description.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-5">
              {displaySkills.map((skill, i) => (
                <div key={i} className="grid gap-2">
                  <div className="flex items-center justify-between gap-4 text-sm">
                    <span className="truncate font-medium">{skill.name}</span>
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">{skill.score}%</span>
                  </div>
                  <Progress value={skill.score} tone={scoreTone(skill.score)} label={skill.name} className="h-2" />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        <div className="grid gap-4 sm:gap-6 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle><TriangleAlert /> Missing skills</CardTitle>
              <CardDescription>Requirements we couldn&apos;t find evidence of in your resume.</CardDescription>
            </CardHeader>
            <CardContent>
              {missing_skills && missing_skills.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {missing_skills.map((skill, idx) => (
                    <Badge key={idx} variant="warning" size="lg">{skill}</Badge>
                  ))}
                </div>
              ) : (
                <p className="flex items-center gap-2 text-sm text-success">
                  <CheckCircle2 className="size-4" /> No major skills missing.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle><Lightbulb /> Suggested improvements</CardTitle>
              <CardDescription>Concrete edits to strengthen this application.</CardDescription>
            </CardHeader>
            <CardContent>
              {feedback?.suggestions?.length > 0 ? (
                <ol className="grid gap-3">
                  {feedback.suggestions.map((sug, idx) => (
                    <li key={idx} className="flex gap-3 text-sm leading-relaxed">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted font-mono text-[11px] text-muted-foreground">
                        {idx + 1}
                      </span>
                      <span>{sug}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-muted-foreground">No suggestions available.</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle><ListChecks /> ATS optimization tips</CardTitle>
            <CardDescription>Formatting and structure changes that help automated screeners parse your resume.</CardDescription>
          </CardHeader>
          <CardContent>
            {feedback?.ats_tips?.length > 0 ? (
              <ul className="grid gap-3 md:grid-cols-2">
                {feedback.ats_tips.map((tip, idx) => (
                  <li key={idx} className="flex gap-3 rounded-lg border bg-muted/30 p-3.5 text-sm leading-relaxed">
                    <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-brand" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No ATS tips given.</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
