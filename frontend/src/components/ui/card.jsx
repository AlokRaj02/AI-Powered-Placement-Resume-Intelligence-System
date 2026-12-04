import * as React from 'react';
import { cn } from '@/lib/utils';

export const Card = React.forwardRef(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'rounded-xl border bg-card text-card-foreground shadow-xs shadow-black/[0.03]',
      className
    )}
    {...props}
  />
));
Card.displayName = 'Card';

export const CardHeader = ({ className, ...props }) => (
  <div className={cn('flex flex-col gap-1 p-5 sm:p-6', className)} {...props} />
);

export const CardTitle = ({ className, as: Comp = 'h3', ...props }) => (
  <Comp
    className={cn(
      'flex items-center gap-2 text-[15px] font-semibold leading-tight tracking-tight [&_svg]:size-4 [&_svg]:text-muted-foreground',
      className
    )}
    {...props}
  />
);

export const CardDescription = ({ className, ...props }) => (
  <p className={cn('text-sm text-muted-foreground', className)} {...props} />
);

export const CardContent = ({ className, ...props }) => (
  <div className={cn('px-5 pb-5 sm:px-6 sm:pb-6', className)} {...props} />
);

export const CardFooter = ({ className, ...props }) => (
  <div
    className={cn('flex items-center gap-2 border-t px-5 py-4 sm:px-6', className)}
    {...props}
  />
);
