import * as React from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

const fieldBase =
  'w-full min-w-0 rounded-lg border border-input bg-card text-sm text-foreground shadow-xs shadow-black/[0.02] outline-none transition-[color,border-color,box-shadow] placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/20 disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-destructive aria-invalid:ring-destructive/20 dark:bg-white/[0.025]';

/**
 * Text input. Pass `icon` (a lucide component) to render a leading icon.
 */
export const Input = React.forwardRef(({ className, icon: Icon, type = 'text', ...props }, ref) => {
  const input = (
    <input
      ref={ref}
      type={type}
      className={cn(fieldBase, 'h-9 px-3 py-1', Icon && 'pl-9', className)}
      {...props}
    />
  );
  if (!Icon) return input;
  return (
    <div className="relative w-full">
      <Icon
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
      />
      {input}
    </div>
  );
});
Input.displayName = 'Input';

export const Textarea = React.forwardRef(({ className, ...props }, ref) => (
  <textarea
    ref={ref}
    className={cn(fieldBase, 'min-h-20 px-3 py-2 leading-relaxed', className)}
    {...props}
  />
));
Textarea.displayName = 'Textarea';

/** Native select styled to match inputs (keeps full keyboard + mobile support). */
export const Select = React.forwardRef(({ className, children, wrapperClassName, ...props }, ref) => (
  <div className={cn('relative', wrapperClassName)}>
    <select
      ref={ref}
      className={cn(fieldBase, 'h-9 cursor-pointer appearance-none pr-9 pl-3', className)}
      {...props}
    >
      {children}
    </select>
    <ChevronDown
      aria-hidden
      className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
    />
  </div>
));
Select.displayName = 'Select';

export const Label = ({ className, ...props }) => (
  <label
    className={cn('text-[13px] font-medium leading-none text-foreground select-none', className)}
    {...props}
  />
);

/** Label + control + optional hint, stacked. */
export const Field = ({ label, htmlFor, hint, action, className, children }) => (
  <div className={cn('grid gap-2', className)}>
    {(label || action) && (
      <div className="flex min-h-4 items-center justify-between gap-2">
        {label && <Label htmlFor={htmlFor}>{label}</Label>}
        {action}
      </div>
    )}
    {children}
    {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
  </div>
);

export const Checkbox = React.forwardRef(({ className, ...props }, ref) => (
  <input
    ref={ref}
    type="checkbox"
    className={cn(
      'size-4 shrink-0 cursor-pointer rounded border-input accent-[var(--brand)] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/30',
      className
    )}
    {...props}
  />
));
Checkbox.displayName = 'Checkbox';
