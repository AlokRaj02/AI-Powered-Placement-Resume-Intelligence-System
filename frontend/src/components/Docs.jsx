import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, BookOpen, CheckCircle2, Compass, FileSearch, Lightbulb, Sparkles } from 'lucide-react';
import axios from 'axios';
import { Button } from './ui/button';
import { StatusDot } from './ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './ui/card';
import { Alert, Progress, Skeleton } from './ui/feedback';
import { EmptyState, PageHeader, SectionHeading } from './ui/page';
import { scoreTone } from '@/lib/utils';

const Docs = () => {
  const navigate = useNavigate();
  const [cvInfo, setCvInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const loadCVData = async () => {
      try {
        const localData = localStorage.getItem('latest_analysis');
        if (localData) {
          setCvInfo(JSON.parse(localData));
          setLoading(false);
          return;
        }
        const token = localStorage.getItem('token');
        if (token) {
          const res = await axios.get('/api/history');
          if (res.data && res.data.length > 0) {
            const mostRecent = res.data[0];
            setCvInfo(mostRecent);
            localStorage.setItem('latest_analysis', JSON.stringify(mostRecent));
          }
        }
      } catch (err) {
        console.error('Error fetching CV details:', err);
        setError('We couldn’t load your latest analysis.');
      } finally {
        setLoading(false);
      }
    };
    loadCVData();
  }, []);

  const header = (
    <PageHeader
      eyebrow={
        <Button variant="link" className="text-muted-foreground hover:text-foreground" onClick={() => navigate(-1)}>
          <ArrowLeft className="size-3.5" /> Back
        </Button>
      }
      title="Skill insights"
      description="A plain-language brief of the skills, frameworks and methods found in your latest resume — useful for interview prep."
    />
  );

  if (loading) {
    return (
      <div>
        {header}
        <div className="grid gap-4 lg:grid-cols-3">
          <Skeleton className="h-40 lg:col-span-2" />
          <Skeleton className="h-40" />
        </div>
      </div>
    );
  }

  if (!cvInfo) {
    return (
      <div>
        {header}
        {error && <Alert variant="destructive" className="mb-4">{error}</Alert>}
        <EmptyState
          icon={FileSearch}
          title="No resume analyzed yet"
          description="Upload your resume and a target job description to generate your personalised skill brief."
          action={<Button onClick={() => navigate('/')}>Analyze a resume</Button>}
        />
      </div>
    );
  }

  const tone = scoreTone(cvInfo.score);
  const explanations = cvInfo.cv_explanations || [];

  return (
    <div className="animate-fade-up">
      {header}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SectionHeading
            icon={BookOpen}
            title="Identified competencies"
            description={`${explanations.length} skill${explanations.length === 1 ? '' : 's'} explained from your resume`}
          />
          {explanations.length > 0 ? (
            <div className="grid gap-3 sm:grid-cols-2">
              {explanations.map((item, idx) => (
                <Card key={idx} className="p-5">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Sparkles className="size-3.5 text-brand" /> {item.skill}
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                </Card>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={BookOpen}
              title="No skill descriptions for this record"
              description="Older analyses don't include explanations. Run a new analysis to see them here."
            />
          )}
        </div>

        <div className="grid content-start gap-4">
          <Card>
            <CardHeader className="pb-4">
              <CardDescription>Match index</CardDescription>
              <div className="flex items-baseline gap-2">
                <span className="text-4xl font-semibold tracking-tight tabular-nums">{cvInfo.score}</span>
                <span className="text-sm text-muted-foreground">/ 100</span>
              </div>
            </CardHeader>
            <CardContent>
              <Progress value={cvInfo.score} tone={tone} label="Match index" />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle><Compass /> Skill gaps</CardTitle>
              <CardDescription>Requirements not yet evidenced in your resume.</CardDescription>
            </CardHeader>
            <CardContent>
              {cvInfo.missing_skills && cvInfo.missing_skills.length > 0 ? (
                <ul className="grid gap-2">
                  {cvInfo.missing_skills.map((skill, idx) => (
                    <li key={idx} className="flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm">
                      <StatusDot tone="warning" /> {skill}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="flex items-center gap-2 text-sm text-success">
                  <CheckCircle2 className="size-4" /> Every targeted competency is present.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="border-brand/20 bg-brand/[0.04]">
            <CardHeader>
              <CardTitle className="[&_svg]:text-brand"><Lightbulb /> How to use this</CardTitle>
              <CardDescription className="leading-relaxed">
                Review each competency so you can explain it confidently in interviews, and use the gaps
                list to decide what to learn or highlight next.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Docs;
