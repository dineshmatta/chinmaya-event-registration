import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "CMT Mothers Day 2026 - Event Registration",
  description: "Register for the Chinmaya Mission Toronto Mothers Day 2026 event",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-white text-gray-900 antialiased`}>
        <main className="min-h-screen flex items-start justify-center px-4 py-8 sm:py-12">
          <div className="w-full max-w-lg">
            {children}
          </div>
        </main>
      </body>
    </html>
  );
}
