import * as React from 'react';
import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

// eslint-disable-next-line react-refresh/only-export-components
export const badgeVariants = cva(
  'inline-flex w-fit shrink-0 items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-xs font-medium [&_svg]:pointer-events-none [&_svg]:size-3',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        outline: 'border-border text-foreground',
        muted: 'border-transparent bg-muted text-muted-foreground',
        brand: 'border-brand/20 bg-brand/10 text-brand',
        success: 'border-success/20 bg-success/10 text-success',
        warning: 'border-warning/20 bg-warning/10 text-warning',
        destructive: 'border-destructive/20 bg-destructive/10 text-destructive',
        info: 'border-info/20 bg-info/10 text-info',
      },
      size: {
        default: '',
        sm: 'px-1.5 py-0 text-[11px]',
        lg: 'px-2.5 py-1 text-[13px]',
      },
    },
    defaultVariants: { variant: 'secondary', size: 'default' },
  }
);

export function Badge({ className, variant, size, ...props }) {
  return <span className={cn(badgeVariants({ variant, size }), className)} {...props} />;
}

/** Small dot used to signal state inside badges and lists. */
export function StatusDot({ tone = 'success', className }) {
  const tones = {
    success: 'bg-success',
    warning: 'bg-warning',
    destructive: 'bg-destructive',
    info: 'bg-info',
    brand: 'bg-brand',
    muted: 'bg-muted-foreground',
  };
  return <span className={cn('inline-block size-1.5 shrink-0 rounded-full', tones[tone], className)} />;
}
