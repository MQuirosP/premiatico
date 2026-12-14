import type { Metadata } from 'next';
import { Providers } from '@/components/providers';
import { SupportBotWidget } from '@/components/public/support-bot-widget';
import './globals.css';

export const metadata: Metadata = {
  title: 'Premiático — ¡Más fichas, más emoción!',
  description:
    'Elegí tu combo de pases digitales, descubrí tus fichas y participá por increíbles premios en Costa Rica.',
};

const THEME_INIT_SCRIPT = `(function(){try{var k='premiatico-theme';var s=localStorage.getItem(k);var p=(s==='light'||s==='dark'||s==='system')?s:'system';var d=p==='dark'||(p==='system'&&window.matchMedia('(prefers-color-scheme: dark)').matches);var r=document.documentElement;var t=d?'dark':'light';r.classList.toggle('dark',d);r.style.colorScheme=t;var m=document.querySelector('meta[name="color-scheme"]');if(m)m.setAttribute('content',t);}catch(e){}})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es-CR" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap"
        />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="font-sans antialiased">
        <Providers>
          {children}
          <SupportBotWidget />
        </Providers>
      </body>
    </html>
  );
}
