"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { getUsage, getSessions, checkSubscription, getMeetings, getMeetingStats, getPersonas, getTokenBalance, Meeting, Persona, TokenBalanceResponse } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { formatDuration, formatRelativeTime } from "@/lib/utils";
import {
  Mic,
  Clock,
  Zap,
  ArrowRight,
  History,
  Crown,
  Sparkles,
  MessageSquare,
  Play,
  Users,
  Plus,
  Pencil,
  Coins,
} from "lucide-react";
import type { Usage, Session } from "@/types";

export default function DashboardPage() {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [meetingCountsByPersona, setMeetingCountsByPersona] = useState<Record<string, number>>({});
  const [canStart, setCanStart] = useState<{
    can_start_session: boolean;
    available_seconds: number;
    upgrade_required: boolean;
  } | null>(null);
  const [tokenBalance, setTokenBalance] = useState<TokenBalanceResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [usageRes, sessionsRes, checkRes, meetingsRes, personasRes, meetingStatsRes, tokenBalanceRes] = await Promise.all([
          getUsage(),
          getSessions(5, 0),
          checkSubscription(),
          getMeetings(5, 0),
          getPersonas({ include_shared: false }), // Only user's own personas
          getMeetingStats(),
          getTokenBalance(),
        ]);

        if (usageRes.data) setUsage(usageRes.data as Usage);
        if (sessionsRes.data) setSessions((sessionsRes.data as { sessions: Session[] }).sessions || []);
        if (checkRes.data) setCanStart(checkRes.data as { can_start_session: boolean; available_seconds: number; upgrade_required: boolean });
        if (meetingsRes.data) setMeetings(meetingsRes.data.meetings || []);
        if (personasRes.data) setPersonas(personasRes.data.personas || []);
        if (meetingStatsRes.data) setMeetingCountsByPersona(meetingStatsRes.data.countsByPersona || {});
        if (tokenBalanceRes.data) setTokenBalance(tokenBalanceRes.data);
      } catch (error) {
        console.error("Error fetching dashboard data:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
        <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-32 animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {/* Welcome Section */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
            {t("dashboard.welcomeUser").replace("{name}", user?.display_name?.split(" ")[0] || "there")}
          </h1>
          <p className="text-gray-600 dark:text-gray-400">
            {t("dashboard.readyForConversation")}
          </p>
        </div>
        <Link href="/conversation/start">
          <Button size="lg" disabled={!canStart?.can_start_session || !tokenBalance?.canStartConversation}>
            <Mic className="mr-2 h-5 w-5" />
            {t("dashboard.startConversation")}
          </Button>
        </Link>
      </div>

      {/* Upgrade Banner (for free users) */}
      {!user?.is_pro && (
        <Card className="border-amber-200 bg-gradient-to-r from-amber-50 to-orange-50 dark:border-amber-900 dark:from-amber-950 dark:to-orange-950">
          <CardContent className="flex flex-col items-center justify-between gap-4 p-6 sm:flex-row">
            <div className="flex items-center space-x-4">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 dark:bg-amber-900">
                <Crown className="h-6 w-6 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">
                  {t("dashboard.upgradeTitle")}
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-400">
                  {t("dashboard.upgradeDesc")}
                </p>
              </div>
            </div>
            <Link href="/dashboard/subscription">
              <Button className="bg-amber-500 hover:bg-amber-600">
                <Sparkles className="mr-2 h-4 w-4" />
                {t("dashboard.upgrade")}
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {/* Stats Grid */}
      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Usage Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
              {t("dashboard.monthlyUsage")}
            </CardTitle>
            <Clock className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {usage ? formatDuration(usage.total_seconds) : "0m"}
            </div>
            <Progress
              value={usage?.usage_percent || 0}
              max={100}
              className="mt-3"
            />
            <p className="mt-2 text-xs text-gray-500">
              {usage
                ? t("dashboard.remaining").replace("{time}", formatDuration(usage.remaining_seconds))
                : t("common.loading")}
            </p>
          </CardContent>
        </Card>

        {/* Sessions Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
              {t("dashboard.sessionsThisMonth")}
            </CardTitle>
            <History className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {usage?.session_count || 0}
            </div>
            <p className="mt-2 text-xs text-gray-500">
              {sessions.length > 0
                ? t("dashboard.lastSession").replace("{time}", formatRelativeTime(sessions[0].created_at))
                : t("dashboard.noSessions")}
            </p>
          </CardContent>
        </Card>

        {/* Available Time Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
              {t("dashboard.availableNow")}
            </CardTitle>
            <Zap className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {canStart
                ? formatDuration(canStart.available_seconds)
                : t("common.loading")}
            </div>
            <p className="mt-2 text-xs text-gray-500">
              {canStart?.can_start_session
                ? t("dashboard.readyToStart")
                : canStart?.upgrade_required
                ? t("dashboard.upgradeForMore")
                : t("dashboard.quotaExceeded")}
            </p>
          </CardContent>
        </Card>

        {/* Token Balance Card */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600 dark:text-gray-400">
              {t("tokens.balance")}
            </CardTitle>
            <Coins className="h-4 w-4 text-gray-400" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {tokenBalance ? tokenBalance.balance.toLocaleString() : "0"}
            </div>
            <p className="mt-2 text-xs text-gray-500">
              {tokenBalance?.canStartConversation
                ? t("tokens.remaining").replace("{count}", tokenBalance.balance.toLocaleString())
                : t("tokens.insufficient")}
            </p>
            {!tokenBalance?.canStartConversation && (
              <Link href="/dashboard/subscription">
                <Button size="sm" className="mt-3 w-full">
                  {t("tokens.purchase")}
                </Button>
              </Link>
            )}
          </CardContent>
        </Card>
      </div>

      {/* My Personas */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5" />
            {t("dashboard.myPersonas")}
          </CardTitle>
          <Link href="/dashboard/personas/new">
            <Button variant="ghost" size="sm">
              <Plus className="mr-2 h-4 w-4" />
              {t("dashboard.createNew")}
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {personas.length === 0 ? (
            <div className="py-8 text-center">
              <Users className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
              <p className="mt-4 text-gray-500 dark:text-gray-400">
                {t("dashboard.noPersonasHint")}
              </p>
              <Link href="/dashboard/personas/new">
                <Button className="mt-4">
                  <Plus className="mr-2 h-4 w-4" />
                  {t("dashboard.createPersona")}
                </Button>
              </Link>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {personas.slice(0, 6).map((persona) => (
                <Link
                  key={persona.id}
                  href={`/dashboard/personas/${persona.id}/edit`}
                  className="block"
                >
                  <div className="flex items-center gap-3 rounded-lg border border-gray-100 p-4 transition-all hover:border-purple-300 hover:bg-purple-50/50 dark:border-gray-800 dark:hover:border-purple-700 dark:hover:bg-purple-900/20 overflow-hidden">
                    {persona.image_url ? (
                      <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                        <img
                          src={persona.image_url}
                          alt={persona.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <span className="text-2xl">{persona.icon || "✨"}</span>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-gray-900 dark:text-white truncate">
                          {persona.name}
                        </p>
                        {persona.agent_mode === 'actor-critic-planner' && (
                          <Badge variant="secondary" className="shrink-0 text-xs">
                            {t("dashboard.planner")}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 truncate">
                        {persona.description || persona.prompt.slice(0, 40)}
                      </p>
                    </div>
                    <Pencil className="h-4 w-4 text-gray-400 shrink-0" />
                  </div>
                </Link>
              ))}
            </div>
          )}
          {personas.length > 6 && (
            <div className="mt-4 text-center">
              <Link href="/dashboard/personas">
                <Button variant="ghost" size="sm">
                  {t("dashboard.viewAllPersonas").replace("{count}", personas.length.toString())}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      {/* My Conversations by Persona */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <MessageSquare className="h-5 w-5" />
            {t("dashboard.myConversations")}
          </CardTitle>
          <Link href="/dashboard/meetings">
            <Button variant="ghost" size="sm">
              {t("dashboard.viewAll")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {personas.length === 0 ? (
            <div className="py-8 text-center">
              <MessageSquare className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
              <p className="mt-4 text-gray-500 dark:text-gray-400">
                {t("dashboard.createPersonaHint")}
              </p>
              <Link href="/dashboard/personas/new">
                <Button className="mt-4">
                  <Plus className="mr-2 h-4 w-4" />
                  {t("dashboard.createPersona")}
                </Button>
              </Link>
            </div>
          ) : (
            (() => {
              const personasWithConversations = personas.filter(p => meetingCountsByPersona[p.id] > 0);
              return personasWithConversations.length === 0 ? (
                <div className="py-8 text-center">
                  <MessageSquare className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
                  <p className="mt-4 text-gray-500 dark:text-gray-400">
                    {t("dashboard.noConversationsHint")}
                  </p>
                  <Link href="/conversation/start">
                    <Button className="mt-4">
                      <Mic className="mr-2 h-4 w-4" />
                      {t("dashboard.startConversation")}
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {personasWithConversations.slice(0, 6).map((persona) => (
                    <Link
                      key={persona.id}
                      href={`/dashboard/meetings/persona/${persona.id}`}
                      className="block"
                    >
                      <div className="flex items-center gap-3 rounded-lg border border-gray-100 p-4 transition-all hover:border-blue-300 hover:bg-blue-50/50 dark:border-gray-800 dark:hover:border-blue-700 dark:hover:bg-blue-900/20 overflow-hidden">
                        {persona.image_url ? (
                          <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                            <img
                              src={persona.image_url}
                              alt={persona.name}
                              className="w-full h-full object-cover"
                            />
                          </div>
                        ) : (
                          <span className="text-2xl">{persona.icon || "✨"}</span>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-gray-900 dark:text-white truncate">
                            {persona.name}
                          </p>
                          <p className="text-xs text-gray-500 truncate">
                            {(meetingCountsByPersona[persona.id] || 0) === 1
                              ? t("dashboard.meetingCount").replace("{count}", "1")
                              : t("dashboard.meetingCountPlural").replace("{count}", (meetingCountsByPersona[persona.id] || 0).toString())}
                          </p>
                        </div>
                        <ArrowRight className="h-4 w-4 text-gray-400 shrink-0" />
                      </div>
                    </Link>
                  ))}
                </div>
              );
            })()
          )}
          {personas.filter(p => meetingCountsByPersona[p.id] > 0).length > 6 && (
            <div className="mt-4 text-center">
              <Link href="/dashboard/meetings">
                <Button variant="ghost" size="sm">
                  {t("dashboard.viewAllConversations")}
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </Link>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Sessions */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t("dashboard.recentSessions")}</CardTitle>
          <Link href="/dashboard/sessions">
            <Button variant="ghost" size="sm">
              {t("dashboard.viewAll")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {sessions.length === 0 ? (
            <div className="py-8 text-center">
              <History className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
              <p className="mt-4 text-gray-500 dark:text-gray-400">
                {t("dashboard.noSessionsHint")}
              </p>
              <Link href="/conversation/start">
                <Button className="mt-4">
                  <Mic className="mr-2 h-4 w-4" />
                  {t("dashboard.startNow")}
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="flex items-center justify-between rounded-lg border border-gray-100 p-4 dark:border-gray-800"
                >
                  <div className="flex items-center space-x-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900">
                      <Mic className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <div>
                      <p className="font-medium text-gray-900 dark:text-white">
                        {t("dashboard.voiceSession")}
                      </p>
                      <p className="text-sm text-gray-500">
                        {formatRelativeTime(session.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center space-x-4">
                    <Badge
                      variant={
                        session.status === "completed" ? "success" : "secondary"
                      }
                    >
                      {session.status}
                    </Badge>
                    <span className="text-sm text-gray-500">
                      {formatDuration(session.duration_seconds)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Recent Conversations */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>{t("dashboard.recentConversations")}</CardTitle>
          <Link href="/dashboard/meetings">
            <Button variant="ghost" size="sm">
              {t("dashboard.viewAll")}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          </Link>
        </CardHeader>
        <CardContent>
          {meetings.length === 0 ? (
            <div className="py-8 text-center">
              <MessageSquare className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
              <p className="mt-4 text-gray-500 dark:text-gray-400">
                {t("dashboard.noMeetingsHint")}
              </p>
              <Link href="/conversation/start">
                <Button className="mt-4">
                  <Mic className="mr-2 h-4 w-4" />
                  {t("dashboard.startNow")}
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-4">
              {meetings.map((meeting) => (
                <Link
                  key={meeting.id}
                  href={`/dashboard/meetings/${meeting.id}`}
                  className="block"
                >
                  <div className="flex items-center justify-between rounded-lg border border-gray-100 p-4 transition-colors hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/50">
                    <div className="flex items-center space-x-4">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-100 dark:bg-purple-900">
                        <MessageSquare className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">
                          {meeting.title || t("dashboard.voiceConversation")}
                        </p>
                        <p className="text-sm text-gray-500">
                          {formatRelativeTime(meeting.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <Badge
                        variant={
                          meeting.status === "completed" ? "success" : "secondary"
                        }
                      >
                        {meeting.status}
                      </Badge>
                      <span className="text-sm text-gray-500">
                        {formatDuration(meeting.duration_seconds)}
                      </span>
                      <Play className="h-4 w-4 text-gray-400" />
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Quick Actions */}
      <div className="grid gap-4 md:grid-cols-2">
        <Link href="/conversation/start">
          <Card className="cursor-pointer transition-shadow hover:shadow-md">
            <CardContent className="flex items-center space-x-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-purple-100 dark:bg-purple-900">
                <Sparkles className="h-6 w-6 text-purple-600 dark:text-purple-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">
                  {t("dashboard.practiceLanguages")}
                </h3>
                <p className="text-sm text-gray-500">
                  {t("dashboard.practiceLanguagesDesc")}
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>

        <Link href="/conversation/start">
          <Card className="cursor-pointer transition-shadow hover:shadow-md">
            <CardContent className="flex items-center space-x-4 p-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-100 dark:bg-green-900">
                <Mic className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">
                  {t("dashboard.interviewPrep")}
                </h3>
                <p className="text-sm text-gray-500">
                  {t("dashboard.interviewPrepDesc")}
                </p>
              </div>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
