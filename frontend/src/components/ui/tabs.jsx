/* eslint-disable react-refresh/only-export-components */
import * as React from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

export const Tabs = TabsPrimitive.Root;
export const TabsContent = React.forwardRef(({ className, ...props }, ref) => (
  <TabsPrimitive.Content
    ref={ref}
    className={cn('outline-none data-[state=active]:animate-fade-in', className)}
    {...props}
  />
));
TabsContent.displayName = 'TabsContent';

const TabsVariantContext = React.createContext('segmented');

/**
 * variant="segmented" — compact pill switcher (forms, toggles)
 * variant="underline" — page-level navigation, scrolls horizontally on small screens
 */
export const TabsList = React.forwardRef(({ className, variant = 'segmented', ...props }, ref) => (
  <TabsVariantContext.Provider value={variant}>
    <TabsPrimitive.List
      ref={ref}
      className={cn(
        variant === 'segmented' &&
          'inline-flex h-9 items-center gap-1 rounded-lg bg-muted p-1 text-muted-foreground',
        variant === 'underline' &&
          'scrollbar-none -mx-4 flex items-center gap-5 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0',
        className
      )}
      {...props}
    />
  </TabsVariantContext.Provider>
));
TabsList.displayName = 'TabsList';

export const TabsTrigger = React.forwardRef(({ className, ...props }, ref) => {
  const variant = React.useContext(TabsVariantContext);
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        "inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap text-sm font-medium outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/35 disabled:pointer-events-none disabled:opacity-50 [&_svg:not([class*='size-'])]:size-4",
        variant === 'segmented' &&
          'h-full flex-1 rounded-md px-3 hover:text-foreground data-[state=active]:bg-card data-[state=active]:text-foreground data-[state=active]:shadow-xs dark:data-[state=active]:bg-accent',
        variant === 'underline' &&
          'relative h-11 rounded-sm px-0.5 text-muted-foreground hover:text-foreground data-[state=active]:text-foreground after:absolute after:inset-x-0 after:-bottom-px after:h-0.5 after:rounded-full after:bg-foreground after:opacity-0 after:transition-opacity data-[state=active]:after:opacity-100',
        className
      )}
      {...props}
    />
  );
});
TabsTrigger.displayName = 'TabsTrigger';

/** Count pill shown inside a tab trigger. */
export const TabCount = ({ children }) => (
  <span className="rounded-full bg-muted px-1.5 py-px text-[11px] font-medium tabular-nums text-muted-foreground">
    {children}
  </span>
);
