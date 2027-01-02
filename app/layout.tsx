import type { Metadata, Viewport } from 'next';
import './globals.css';
import './studio.css';
import './experience.css';
import './qard-system.css';
import './motion.css';
import './qard-studio.css';
import './palette-motion.css';
import './qard-depth.css';
import './mobile-browser.css';
import './card-style.css';
import './live-editor.css';
import './link-workspace.css';
import './ux-continuity.css';
import './style-workspace.css';
import './surface-depth.css';
import './ios-layout.css';
import './card-first.css';
import { MotionProvider } from '@/components/qard/MotionProvider';
import { HomeSelection } from '@/components/dashboard/HomeSelection';
import { PhoneOrientation } from '@/components/qard/PhoneOrientation';

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export const metadata: Metadata = {
  appleWebApp: { capable: true, title: 'Qard', statusBarStyle: 'default' },
  icons: { apple: '/icons/qard-180.png' },
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000',
  ),
  title: {
    default: 'Qard — Une nouvelle façon de se présenter',
    template: '%s | Qard',
  },
  description:
    'Créez votre carte de contact numérique et partagez-la en un scan.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body>
        <a className="skip-link" href="#main-content">
          Aller au contenu
        </a>
        <HomeSelection>
          <MotionProvider>
            <div id="main-content">{children}</div>
          </MotionProvider>
        </HomeSelection>
        <PhoneOrientation />
      </body>
    </html>
  );
}
