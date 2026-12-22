import './globals.css';
import Toaster from '../components/Toaster';
import { Plus_Jakarta_Sans, Space_Grotesk, JetBrains_Mono } from 'next/font/google';

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-display',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-mono',
});

export const metadata = {
  title: 'Codeat Infotech — Enterprise ERP & Management Suite',
  description: 'Complete Enterprise Resource Planning, Academy Fees, Finance, HR, CRM & Official Letterhead Suite for Codeat Infotech',
  icons: {
    icon: '/letterhead/top.png',
    shortcut: '/letterhead/top.png',
    apple: '/letterhead/top.png',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${jakarta.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <body className="antialiased selection:bg-cyan-500/30 selection:text-cyan-200">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
