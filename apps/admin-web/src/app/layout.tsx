import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { SculpturalBackdrop } from '../components/SculpturalBackdrop';
import './globals.css';

export const metadata: Metadata = {
  title: 'CodeArena Enterprise Admin & Recruiter Portal',
  description: 'Manage coding problems, organizations, enterprise SSO, playback, and recruitment assessments.',
  icons: {
    shortcut: '/favicon.ico',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <SculpturalBackdrop />
        {children}
      </body>
    </html>
  );
}
