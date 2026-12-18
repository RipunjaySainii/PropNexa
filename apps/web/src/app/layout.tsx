import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'PropNexa — Real Estate Partner Network',
  description: 'Your Network. Your Clients. Your Commission.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-[#F5F7FA] font-sans text-[#10243A] antialiased">
        <header className="border-b border-[#E2E8F0] bg-white">
          <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
            <a href="/" className="flex items-center gap-2 font-semibold tracking-tight text-[#10243A]">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-[#10243A] text-sm font-bold text-white">
                P
              </span>
              <span className="text-lg">PropNexa</span>
            </a>
            <nav className="flex items-center gap-3 text-sm font-medium">
              <a href="/login" className="rounded-md px-3 py-2 text-[#475569] hover:text-[#10243A]">
                Sign in
              </a>
              <a
                href="/register"
                className="rounded-md bg-[#16A078] px-3.5 py-2 text-white hover:bg-[#128966]"
              >
                Partner Sign up
              </a>
              <a
                href="/admin/mfa"
                className="hidden rounded-md border border-[#E2E8F0] px-3 py-2 text-[#10243A] hover:bg-[#F5F7FA] sm:inline-block"
              >
                Admin MFA
              </a>
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">{children}</main>
      </body>
    </html>
  );
}
