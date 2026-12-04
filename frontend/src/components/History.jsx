import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { ChevronDown, Clock, FileText, Lock, ScanSearch, Sliders } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { Card } from './ui/card';
import { Alert, Skeleton } from './ui/feedback';
import { EmptyState, PageHeader } from './ui/page';
import { cn, formatDate, scoreTone } from '@/lib/utils';

const toneText = { success: 'text-success', warning: 'text-warning', destructive: 'text-destructive' };
const toneBg = { success: 'bg-success/10', warning: 'bg-warning/10', destructive: 'bg-destructive/10' };

const History = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [authError, setAuthError] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const navigate = useNavigate();

  const toggleExpand = (id) => {
    setExpandedId(expandedId === id ? null : id);
  };

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const res = await axios.get('/api/history');
        setHistory(res.data);
      } catch (err) {
        if (err.response?.status === 401) {
          setAuthError(true);
        } else {
          setError('We couldn’t load your history. Please try again.');
        }
        console.error(err);
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, []);

  const header = (
    <PageHeader
      title="History"
      description="Every analysis you've run, newest first. Expand an entry to review the inputs or reopen it in the optimizer."
      actions={history.length > 0 && <Button onClick={() => navigate('/')}><ScanSearch /> New analysis</Button>}
    />
  );

  if (loading) {
    return (
      <div>
        {header}
        <div className="grid gap-3">
          {[0, 1, 2].map((i) => (
            <Card key={i} className="flex items-center gap-4 p-5">
              <Skeleton className="size-14 rounded-xl" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-3 w-64" />
              </div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (authError) {
    return (
      <div>
        {header}
        <EmptyState
          icon={Lock}
          title="Sign in to see your history"
          description="Your past analyses are saved to your account. Sign in from the top-right to access them."
        />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        {header}
        <Alert variant="destructive">{error}</Alert>
      </div>
    );
  }

  return (
    <div className="animate-fade-up">
      {header}

      {history.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No analyses yet"
          description="Run your first resume analysis and it will appear here."
          action={<Button onClick={() => navigate('/')}>Analyze a resume</Button>}
        />
      ) : (
        <div className="grid gap-3">
          {history.map((item) => {
            const tone = scoreTone(item.score);
            const open = expandedId === item.id;
            return (
              <Card key={item.id} className={cn('overflow-hidden transition-shadow', open && 'shadow-md')}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => toggleExpand(item.id)}
                  className="flex w-full cursor-pointer items-center gap-4 p-4 text-left outline-none transition-colors hover:bg-muted/30 focus-visible:bg-muted/40 sm:p-5"
                >
                  <div className={cn('flex size-14 shrink-0 flex-col items-center justify-center rounded-xl', toneBg[tone])}>
                    <span className={cn('text-lg font-semibold leading-none tabular-nums', toneText[tone])}>{item.score}</span>
                    <span className="mt-1 text-[10px] text-muted-foreground">match</span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium">
                      {formatDate(item.created_at, { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {item.missing_skills?.length ? (
                        <>
                          {item.missing_skills.slice(0, 3).map((skill, idx) => (
                            <Badge key={idx} variant="outline" className="font-normal text-muted-foreground">{skill}</Badge>
                          ))}
                          {item.missing_skills.length > 3 && (
                            <span className="text-xs text-muted-foreground">+{item.missing_skills.length - 3} more gaps</span>
                          )}
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">No missing skills</span>
                      )}
                    </div>
                  </div>
                  <ChevronDown className={cn('size-4 shrink-0 text-muted-foreground transition-transform duration-200', open && 'rotate-180')} />
                </button>

                {open && (
                  <div className="animate-fade-in border-t bg-muted/20 p-4 sm:p-5">
                    <div className="grid gap-4 md:grid-cols-2">
                      {[
                        { title: 'Resume text', body: item.resume_text || 'No resume text available for this record.' },
                        { title: 'Job description', body: item.job_description || 'No job description available for this record.' },
                      ].map(({ title, body }) => (
                        <div key={title}>
                          <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                            <FileText className="size-3.5" /> {title}
                          </div>
                          <div className="scrollbar-thin max-h-56 overflow-y-auto rounded-lg border bg-card p-3.5 text-[13px] leading-relaxed whitespace-pre-wrap text-muted-foreground">
                            {body}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 flex justify-end">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          localStorage.setItem('latest_analysis', JSON.stringify(item));
                          navigate('/optimizer', { state: { result: item } });
                        }}
                      >
                        <Sliders /> Open in optimizer
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default History;
