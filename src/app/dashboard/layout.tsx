"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { getPersonas, getMeetingStats, Persona } from "@/lib/api";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  LayoutDashboard,
  History,
  CreditCard,
  Settings,
  LogOut,
  Menu,
  X,
  Crown,
  Loader2,
  Coins,
  MessageSquare,
  Users,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Calendar,
  Wrench,
} from "lucide-react";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, loading, signOut } = useAuth();
  const { t } = useTranslation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [meetingCountsByPersona, setMeetingCountsByPersona] = useState<Record<string, number>>({});
  const [conversationsExpanded, setConversationsExpanded] = useState(false);

  // Fetch personas and meeting stats for sidebar
  useEffect(() => {
    if (user) {
      Promise.all([
        getPersonas({ include_shared: false }),
        getMeetingStats(),
      ]).then(([personasResult, statsResult]) => {
        if (personasResult.data) {
          setPersonas(personasResult.data.personas || []);
        }
        if (statsResult.data) {
          setMeetingCountsByPersona(statsResult.data.countsByPersona || {});
        }
      });
    }
  }, [user]);

  // Redirect if not logged in
  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
    }
  }, [user, loading, router]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      {/* Mobile sidebar backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 transform bg-white transition-transform duration-200 ease-in-out dark:bg-gray-950 lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex h-full flex-col border-r border-gray-200 dark:border-gray-800">
          {/* Logo */}
          <div className="flex h-16 items-center justify-between px-4">
            <Link href="/" className="flex items-center space-x-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/dolphone_logo_256.png"
                alt="Dolphone Logo"
                width="64"
                height="64"
                className="rounded-lg"
              />
              <span className="text-xl font-bold text-gray-900 dark:text-white">
                Dolphone
              </span>
            </Link>
            <button
              className="lg:hidden rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-800"
              onClick={() => setSidebarOpen(false)}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Navigation */}
          <nav className="flex-1 space-y-1 px-3 py-4">
            {/* Overview */}
            <Link
              href="/dashboard"
              className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname === "/dashboard"
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
              onClick={() => setSidebarOpen(false)}
            >
              <LayoutDashboard className="mr-3 h-5 w-5" />
              {t("dashboard.overview")}
            </Link>

            {/* My Conversations - Expandable */}
            <div>
              <button
                onClick={() => setConversationsExpanded(!conversationsExpanded)}
                className={`flex w-full items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  pathname.startsWith("/dashboard/meetings")
                    ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                    : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
                }`}
              >
                <MessageSquare className="mr-3 h-5 w-5" />
                <span className="flex-1 text-left">{t("dashboard.myConversations")}</span>
                {conversationsExpanded ? (
                  <ChevronDown className="h-4 w-4" />
                ) : (
                  <ChevronRight className="h-4 w-4" />
                )}
              </button>
              {conversationsExpanded && (
                <div className="ml-4 mt-1 space-y-1 border-l border-gray-200 pl-4 dark:border-gray-700">
                  <Link
                    href="/dashboard/meetings"
                    className={`flex items-center rounded-lg px-3 py-2 text-sm transition-colors ${
                      pathname === "/dashboard/meetings"
                        ? "text-blue-600 dark:text-blue-400"
                        : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                    }`}
                    onClick={() => setSidebarOpen(false)}
                  >
                    {t("dashboard.allConversations")}
                  </Link>
                  {personas.filter(p => meetingCountsByPersona[p.id] > 0).map((persona) => (
                    <Link
                      key={persona.id}
                      href={`/dashboard/meetings/persona/${persona.id}`}
                      className={`flex items-center rounded-lg px-3 py-2 text-sm transition-colors ${
                        pathname === `/dashboard/meetings/persona/${persona.id}`
                          ? "text-blue-600 dark:text-blue-400"
                          : "text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
                      }`}
                      onClick={() => setSidebarOpen(false)}
                    >
                      <span className="mr-2 text-base">{persona.icon || "✨"}</span>
                      <span className="truncate">{persona.name}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* My Personas - Direct link */}
            <Link
              href="/dashboard/personas"
              className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname.startsWith("/dashboard/personas")
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
              onClick={() => setSidebarOpen(false)}
            >
              <Users className="mr-3 h-5 w-5" />
              {t("dashboard.myPersonas")}
            </Link>

            {/* My Albums - Direct link */}
            <Link
              href="/dashboard/albums"
              className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname.startsWith("/dashboard/albums")
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
              onClick={() => setSidebarOpen(false)}
            >
              <BookOpen className="mr-3 h-5 w-5" />
              {t("dashboard.myAlbums")}
            </Link>

            {/* Calendar */}
            <Link
              href="/dashboard/calendar"
              className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname === "/dashboard/calendar"
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
              onClick={() => setSidebarOpen(false)}
            >
              <Calendar className="mr-3 h-5 w-5" />
              {t("dashboard.calendar")}
            </Link>

            {/* Tools */}
            <Link
              href="/dashboard/tools"
              className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname.startsWith("/dashboard/tools")
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
              onClick={() => setSidebarOpen(false)}
            >
              <Wrench className="mr-3 h-5 w-5" />
              {t("dashboard.tools")}
            </Link>

            {/* Sessions */}
            <Link
              href="/dashboard/sessions"
              className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname === "/dashboard/sessions"
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
              onClick={() => setSidebarOpen(false)}
            >
              <History className="mr-3 h-5 w-5" />
              {t("dashboard.sessions")}
            </Link>

            {/* Token Usage */}
            <Link
              href="/dashboard/token-usage"
              className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname === "/dashboard/token-usage"
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
              onClick={() => setSidebarOpen(false)}
            >
              <Coins className="mr-3 h-5 w-5" />
              {t("dashboard.tokenUsage")}
            </Link>

            {/* Subscription */}
            <Link
              href="/dashboard/subscription"
              className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname === "/dashboard/subscription"
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
              onClick={() => setSidebarOpen(false)}
            >
              <CreditCard className="mr-3 h-5 w-5" />
              {t("dashboard.subscription")}
            </Link>

            {/* Settings */}
            <Link
              href="/dashboard/settings"
              className={`flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                pathname === "/dashboard/settings"
                  ? "bg-blue-50 text-blue-600 dark:bg-blue-950 dark:text-blue-400"
                  : "text-gray-700 hover:bg-gray-100 dark:text-gray-300 dark:hover:bg-gray-800"
              }`}
              onClick={() => setSidebarOpen(false)}
            >
              <Settings className="mr-3 h-5 w-5" />
              {t("nav.settings")}
            </Link>
          </nav>

          {/* User section */}
          <div className="border-t border-gray-200 p-4 dark:border-gray-800">
            <div className="flex items-center space-x-3">
              <Avatar
                src={user.photo_url}
                alt={user.display_name || user.email}
                size="md"
              />
              <div className="flex-1 min-w-0">
                <p className="truncate text-sm font-medium text-gray-900 dark:text-white">
                  {user.display_name || "User"}
                </p>
                <div className="flex items-center">
                  {user.is_pro ? (
                    <Badge variant="pro" className="text-xs">
                      <Crown className="mr-1 h-3 w-3" />
                      PRO
                    </Badge>
                  ) : (
                    <span className="text-xs text-gray-500">{t("subscription.free")}</span>
                  )}
                </div>
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              className="mt-3 w-full justify-start text-gray-600 dark:text-gray-400"
              onClick={handleSignOut}
            >
              <LogOut className="mr-2 h-4 w-4" />
              {t("nav.signOut")}
            </Button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="lg:pl-64">
        {/* Mobile header */}
        <header className="sticky top-0 z-30 flex h-16 items-center border-b border-gray-200 bg-white px-4 dark:border-gray-800 dark:bg-gray-950 lg:hidden">
          <button
            className="rounded-lg p-2 hover:bg-gray-100 dark:hover:bg-gray-800"
            onClick={() => setSidebarOpen(true)}
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/" className="ml-4 flex items-center space-x-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/dolphone_logo_256.png"
              alt="Dolphone Logo"
              width="40"
              height="40"
              className="rounded-lg"
            />
            <span className="text-lg font-bold text-gray-900 dark:text-white">
              Dolphone
            </span>
          </Link>
        </header>

        {/* Page content */}
        <main className="p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
