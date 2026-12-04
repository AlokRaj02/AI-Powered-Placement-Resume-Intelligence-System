import * as React from 'react';
import { Toaster as SonnerToaster } from 'sonner';
import { useTheme } from '@/context/ThemeContext';
import { cn } from '@/lib/utils';

export function LogoMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" fill="none" aria-hidden className={cn('size-7', className)}>
      <defs>
        <linearGradient id="logo-g" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7c7cf0" />
          <stop offset="1" stopColor="#4b4bc4" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="8" fill="url(#logo-g)" />
      <path
        d="M10 9.5h8l4 4V22a1.5 1.5 0 0 1-1.5 1.5h-10A1.5 1.5 0 0 1 9 22V11a1.5 1.5 0 0 1 1-1.5Z"
        fill="#fff"
        fillOpacity=".95"
      />
      <path
        d="M12.5 17.2l2.1 2.1 4.4-4.6"
        stroke="#4b4bc4"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Toaster() {
  const { resolvedTheme } = useTheme();
  return (
    <SonnerToaster
      theme={resolvedTheme}
      position="bottom-center"
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'rounded-xl! border-border! bg-popover! text-popover-foreground! shadow-lg! shadow-black/10! font-sans!',
          description: 'text-muted-foreground!',
        },
      }}
    />
  );
}
