import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { LanguageProvider } from "@/contexts/LanguageContext";
import { ApiKeyProvider } from "@/contexts/ApiKeyContext";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "Dolphone - AI Voice Conversations",
  description:
    "Practice languages, prepare for interviews, or have meaningful conversations with AI. Dolphone brings natural voice interactions to everyone.",
  keywords: ["AI", "voice", "conversation", "language learning", "interview prep"],
  authors: [{ name: "Dolphone" }],
  icons: {
    icon: "/dolphone_logo_256.png",
    shortcut: "/dolphone_logo_256.png",
    apple: "/dolphone_logo_256.png",
  },
  openGraph: {
    title: "Dolphone - AI Voice Conversations",
    description:
      "Practice languages, prepare for interviews, or have meaningful conversations with AI.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <head>
        <Script
          src="https://analytics.ahrefs.com/analytics.js"
          data-key="7SMN/nBoKtbsHxTYbzmoig"
          strategy="afterInteractive"
        />
      </head>
      <body className="min-h-screen bg-white font-sans text-gray-900 antialiased dark:bg-gray-950 dark:text-gray-100">
        <AuthProvider>
          <LanguageProvider>
            <ApiKeyProvider>{children}</ApiKeyProvider>
          </LanguageProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
