import type { Metadata } from 'next';
import {
  Cormorant_Garamond,
  DM_Sans,
  DM_Serif_Display,
  Lato,
} from 'next/font/google';
import './globals.css';

const cormorant = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400'],
  style: ['normal', 'italic'],
  variable: '--font-cormorant',
});

const lato = Lato({
  subsets: ['latin'],
  weight: ['300', '400'],
  variable: '--font-lato',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500'],
  variable: '--font-dm-sans',
});

const dmSerif = DM_Serif_Display({
  subsets: ['latin'],
  weight: ['400'],
  style: ['normal', 'italic'],
  variable: '--font-dm-serif',
});

export const metadata: Metadata = {
  title: 'A Quiet Place',
  description:
    'A quiet place for everything that has no other place to go. Anonymous letters, words of comfort, and quiet reflection.',
  icons: {
    icon: '/a_quiet_place_logoo.png',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${lato.variable} ${dmSans.variable} ${dmSerif.variable}`}
    >
      <body>{children}</body>
    </html>
  );
}
