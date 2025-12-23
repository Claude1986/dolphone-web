"use client";

import { Header } from "@/components/layout/Header";

export default function ConversationStartLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-gray-950">
      <Header />
      {children}
    </div>
  );
}
