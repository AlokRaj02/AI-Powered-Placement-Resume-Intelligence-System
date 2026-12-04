import * as React from 'react';
import { cva } from 'class-variance-authority';
import { AlertCircle, CheckCircle2, Info, Loader2, TriangleAlert } from 'lucide-react';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'relative flex w-full items-start gap-3 rounded-lg border px-3.5 py-3 text-sm [&>svg]:mt-0.5 [&>svg]:size-4 [&>svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-card text-foreground [&>svg]:text-muted-foreground',
        destructive: 'border-destructive/25 bg-destructive/[0.06] text-destructive',
        success: 'border-success/25 bg-success/[0.06] text-success',
        warning: 'border-warning/25 bg-warning/[0.06] text-warning',
        info: 'border-info/25 bg-info/[0.06] text-info',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

const alertIcons = {
  default: Info,
  destructive: AlertCircle,
  success: CheckCircle2,
  warning: TriangleAlert,
  info: Info,
};

export function Alert({ className, variant = 'default', title, children, icon, ...props }) {
  const Icon = icon || alertIcons[variant] || Info;
  return (
    <div role="alert" className={cn(alertVariants({ variant }), className)} {...props}>
      <Icon />
      <div className="grid min-w-0 gap-0.5">
        {title && <div className="font-medium">{title}</div>}
        {children && <div className={cn(title && 'opacity-90')}>{children}</div>}
      </div>
    </div>
  );
}

export function Spinner({ className }) {
  return <Loader2 aria-hidden className={cn('size-4 animate-spin', className)} />;
}

export function Skeleton({ className, ...props }) {
  return <div className={cn('animate-pulse rounded-md bg-muted', className)} {...props} />;
}

const toneBg = {
  success: 'bg-success',
  warning: 'bg-warning',
  destructive: 'bg-destructive',
  brand: 'bg-brand',
  info: 'bg-info',
  primary: 'bg-primary',
};

const toneText = {
  success: 'text-success',
  warning: 'text-warning',
  destructive: 'text-destructive',
  brand: 'text-brand',
  info: 'text-info',
  primary: 'text-foreground',
};

/** Linear progress bar. `marker` draws a target tick (0–100). */
export function Progress({ value = 0, tone = 'brand', className, marker, label }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div
      role="progressbar"
      aria-valuenow={v}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label}
      className={cn('relative h-1.5 w-full overflow-hidden rounded-full bg-muted', className)}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-700 ease-out', toneBg[tone])}
        style={{ width: `${v}%` }}
      />
      {marker != null && (
        <span
          aria-hidden
          className="absolute inset-y-0 w-0.5 bg-foreground/40"
          style={{ left: `${marker}%` }}
        />
      )}
    </div>
  );
}

/** Circular score indicator. */
export function ScoreRing({ value = 0, size = 132, stroke = 10, tone = 'brand', className, children }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          className="text-muted"
          data-color-token="muted"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="currentColor"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (v / 100) * c}
          data-color-token={tone === 'primary' ? 'foreground' : tone}
          className={cn('transition-[stroke-dashoffset] duration-1000 ease-out', toneText[tone])}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
    </div>
  );
}
