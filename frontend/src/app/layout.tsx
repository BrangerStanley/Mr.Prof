import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/hooks/useAuth';
import { ThemeProvider } from '@/hooks/useTheme';

export const metadata: Metadata = {
  title: 'Mr. Prof - Gestión Académica',
  description: 'Sistema de gestión académica y expedientes',
  manifest: '/manifest.json',
  applicationName: 'Mr.Prof',
  icons: {
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: '/apple-touch-icon.png',
  },
  appleWebApp: {
    capable: true,
    title: 'Mr.Prof',
    statusBarStyle: 'default',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#2c5f7c',
};

// Aplica el tema antes del primer pintado para evitar parpadeo (FOUC)
const themeScript = `(function(){try{var t=localStorage.getItem('mrprof-theme')||'celeste';var d=localStorage.getItem('mrprof-dark')==='1';var e=document.documentElement;e.setAttribute('data-theme',t);if(d)e.classList.add('dark');}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" data-theme="celeste" suppressHydrationWarning>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <ThemeProvider>
          <AuthProvider>{children}</AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
