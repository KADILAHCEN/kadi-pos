import React from 'react';
import type { LucideIcon } from 'lucide-react';

/**
 * Clean minimal Mosque icon matching Lucide stroke weight & sizing conventions.
 */
export const MosqueIcon: LucideIcon = React.forwardRef<
  SVGSVGElement,
  React.SVGProps<SVGSVGElement> & { size?: string | number; strokeWidth?: string | number }
>(({ className = '', size = 24, strokeWidth = 2, ...props }, ref) => (
  <svg
    ref={ref}
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={strokeWidth}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
    aria-hidden="true"
    {...props}
  >
    {/* Minaret */}
    <path d="M20 21V9l-1.5-2.5L17 9v12" />
    <path d="M18.5 6.5V4" />
    <path d="M17 12h3" />
    {/* Main dome */}
    <path d="M5 13c0-3.2 2.2-5.4 5-6 2.8.6 5 2.8 5 6" />
    <path d="M10 7V4.5" />
    <path d="M9.1 3.6a1.4 1.4 0 1 1 1.8 1.8" />
    {/* Base building */}
    <path d="M3 21v-7a1 1 0 0 1 1-1h13" />
    <path d="M2 21h20" />
    {/* Arch door */}
    <path d="M8 21v-3a2 2 0 0 1 4 0v3" />
  </svg>
)) as unknown as LucideIcon;

MosqueIcon.displayName = 'MosqueIcon';
