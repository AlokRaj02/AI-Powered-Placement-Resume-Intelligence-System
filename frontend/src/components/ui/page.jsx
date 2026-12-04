import * as React from 'react';
import { cn } from '@/lib/utils';

export function PageHeader({ eyebrow, title, description, actions, className }) {
  return (
    <header
      className={cn(
        'mb-8 flex flex-col gap-4 sm:mb-10 md:flex-row md:items-end md:justify-between',
        className
      )}
    >
      <div className="min-w-0 space-y-1.5">
        {eyebrow && (
          <div className="flex flex-wrap items-center gap-2 text-[13px] font-medium text-muted-foreground">
            {eyebrow}
          </div>
        )}
        <h1 className="text-2xl font-semibold tracking-tight sm:text-[28px] sm:leading-9">{title}</h1>
        {description && (
          <p className="max-w-2xl text-[15px] leading-relaxed text-pretty text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}

export function SectionHeading({ icon: Icon, title, description, actions, className }) {
  return (
    <div className={cn('mb-4 flex flex-wrap items-end justify-between gap-3', className)}>
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold tracking-tight">
          {Icon && <Icon className="size-4 text-muted-foreground" />}
          {title}
        </h2>
        {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

const iconTones = {
  default: 'bg-muted text-muted-foreground ring-border',
  brand: 'bg-brand/10 text-brand ring-brand/20',
  success: 'bg-success/10 text-success ring-success/20',
  warning: 'bg-warning/10 text-warning ring-warning/20',
  destructive: 'bg-destructive/10 text-destructive ring-destructive/20',
  info: 'bg-info/10 text-info ring-info/20',
};

export function IconTile({ icon: Icon, tone = 'default', size = 'md', className }) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center justify-center ring-1 ring-inset',
        size === 'sm' && 'size-8 rounded-lg [&_svg]:size-4',
        size === 'md' && 'size-10 rounded-xl [&_svg]:size-5',
        size === 'lg' && 'size-12 rounded-2xl [&_svg]:size-6',
        iconTones[tone],
        className
      )}
    >
      <Icon />
    </div>
  );
}

export function EmptyState({ icon, title, description, action, tone = 'default', className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-xl border border-dashed bg-card/50 px-6 py-14 text-center',
        className
      )}
    >
      {icon && <IconTile icon={icon} tone={tone} className="mb-4" />}
      <h3 className="text-[15px] font-semibold">{title}</h3>
      {description && (
        <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-pretty text-muted-foreground">
          {description}
        </p>
      )}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

const valueTones = {
  default: 'text-foreground',
  brand: 'text-brand',
  success: 'text-success',
  warning: 'text-warning',
  destructive: 'text-destructive',
  info: 'text-info',
};

export function StatCard({ label, value, hint, icon: Icon, tone = 'default', className }) {
  return (
    <div className={cn('rounded-xl border bg-card p-4 shadow-xs shadow-black/[0.03] sm:p-5', className)}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[13px] font-medium text-muted-foreground">{label}</span>
        {Icon && <Icon className="size-4 text-muted-foreground/70" />}
      </div>
      <div className={cn('mt-2 text-2xl font-semibold tracking-tight tabular-nums', valueTones[tone])}>
        {value}
      </div>
      {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
    </div>
  );
}

/** Compact label/value pairs. */
export function MetaList({ items, className }) {
  return (
    <dl className={cn('grid grid-cols-2 gap-x-4 gap-y-3 text-sm', className)}>
      {items.filter(Boolean).map(({ label, value, icon: Icon, full }) => (
        <div key={label} className={cn('min-w-0', full && 'col-span-2')}>
          <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
            {Icon && <Icon className="size-3.5" />}
            {label}
          </dt>
          <dd className="mt-0.5 truncate font-medium">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
