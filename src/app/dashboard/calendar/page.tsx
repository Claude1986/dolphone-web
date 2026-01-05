"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { getMeetings, Meeting } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDuration } from "@/lib/utils";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Play,
  Calendar as CalendarIcon,
  Mic,
} from "lucide-react";

// Voice memo persona IDs
const MEMO_PERSONA_IDS = [
  "a743776e-911e-4102-8a81-8d8461f027af",
  "fff30112-a4eb-428a-91d3-bc16bbb4e979",
  "cbe74aa1-36d6-4612-b911-95e0aeb75305",
  "e6b1089c-378e-4f07-b331-5c319fc679af",
];

function isMemo(meeting: Meeting): boolean {
  return MEMO_PERSONA_IDS.includes(meeting.persona_id);
}

export default function CalendarPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { t } = useTranslation();

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  // Fetch all meetings for the current month
  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }

    async function fetchAllMeetings() {
      setLoading(true);
      try {
        // Fetch a large number to get all meetings
        const res = await getMeetings(1000, 0);
        if (res.data) {
          setMeetings(res.data.meetings || []);
        }
      } catch (error) {
        console.error("Error fetching meetings:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchAllMeetings();
  }, [user, authLoading, router]);

  // Group meetings by date
  const meetingsByDate = useMemo(() => {
    const grouped: Record<string, Meeting[]> = {};
    meetings.forEach((meeting) => {
      const date = new Date(meeting.created_at).toISOString().split("T")[0];
      if (!grouped[date]) {
        grouped[date] = [];
      }
      grouped[date].push(meeting);
    });
    return grouped;
  }, [meetings]);

  // Get calendar data for current month
  const calendarData = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startPadding = firstDay.getDay(); // 0 = Sunday
    const daysInMonth = lastDay.getDate();

    const days: { date: string; day: number; isCurrentMonth: boolean; isToday: boolean }[] = [];

    // Add padding for days before the first of the month
    for (let i = startPadding - 1; i >= 0; i--) {
      const prevDate = new Date(year, month, -i);
      days.push({
        date: prevDate.toISOString().split("T")[0],
        day: prevDate.getDate(),
        isCurrentMonth: false,
        isToday: false,
      });
    }

    // Add days of the current month
    const today = new Date().toISOString().split("T")[0];
    for (let d = 1; d <= daysInMonth; d++) {
      const date = new Date(year, month, d);
      const dateStr = date.toISOString().split("T")[0];
      days.push({
        date: dateStr,
        day: d,
        isCurrentMonth: true,
        isToday: dateStr === today,
      });
    }

    // Add padding for days after the last of the month (to complete 6 weeks)
    const remaining = 42 - days.length;
    for (let i = 1; i <= remaining; i++) {
      const nextDate = new Date(year, month + 1, i);
      days.push({
        date: nextDate.toISOString().split("T")[0],
        day: nextDate.getDate(),
        isCurrentMonth: false,
        isToday: false,
      });
    }

    return days;
  }, [currentDate]);

  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December"
  ];

  const weekDays = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const navigateMonth = (delta: number) => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + delta, 1));
    setSelectedDate(null);
  };

  const goToToday = () => {
    setCurrentDate(new Date());
    setSelectedDate(new Date().toISOString().split("T")[0]);
  };

  const selectedMeetings = selectedDate ? meetingsByDate[selectedDate] || [] : [];

  if (authLoading || loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
        <div className="h-96 animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href="/dashboard">
            <Button variant="ghost" size="sm">
              <ArrowLeft className="mr-2 h-4 w-4" />
              {t("common.back")}
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {t("dashboard.calendar")}
            </h1>
            <p className="text-sm text-gray-500">
              {t("dashboard.calendarDesc")}
            </p>
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Calendar - Fixed height */}
        <Card className="lg:col-span-2 h-fit">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon" onClick={() => navigateMonth(-1)}>
                <ChevronLeft className="h-5 w-5" />
              </Button>
              <h2 className="text-lg font-semibold text-gray-900 dark:text-white min-w-[160px] text-center">
                {monthNames[currentDate.getMonth()]} {currentDate.getFullYear()}
              </h2>
              <Button variant="ghost" size="icon" onClick={() => navigateMonth(1)}>
                <ChevronRight className="h-5 w-5" />
              </Button>
            </div>
            <Button variant="outline" size="sm" onClick={goToToday}>
              {t("dashboard.today")}
            </Button>
          </CardHeader>
          <CardContent>
            {/* Week days header */}
            <div className="grid grid-cols-7 gap-1 mb-2">
              {weekDays.map((day) => (
                <div
                  key={day}
                  className="text-center text-sm font-medium text-gray-500 dark:text-gray-400 py-2"
                >
                  {day}
                </div>
              ))}
            </div>

            {/* Calendar grid */}
            <div className="grid grid-cols-7 gap-1">
              {calendarData.map((day, index) => {
                const dayMeetings = meetingsByDate[day.date] || [];
                const hasMeetings = dayMeetings.length > 0;
                const isSelected = selectedDate === day.date;
                const memoCount = dayMeetings.filter(m => isMemo(m)).length;
                const conversationCount = dayMeetings.length - memoCount;

                return (
                  <button
                    key={index}
                    onClick={() => setSelectedDate(day.date)}
                    className={`
                      relative aspect-square p-1 rounded-lg text-sm transition-colors
                      ${day.isCurrentMonth
                        ? "text-gray-900 dark:text-white"
                        : "text-gray-400 dark:text-gray-600"
                      }
                      ${day.isToday
                        ? "ring-2 ring-blue-500"
                        : ""
                      }
                      ${isSelected
                        ? "bg-blue-100 dark:bg-blue-900/50"
                        : "hover:bg-gray-100 dark:hover:bg-gray-800"
                      }
                    `}
                  >
                    <span className={`
                      ${day.isToday ? "font-bold text-blue-600 dark:text-blue-400" : ""}
                    `}>
                      {day.day}
                    </span>
                    {hasMeetings && (
                      <div className="absolute bottom-1 left-1/2 -translate-x-1/2 flex gap-0.5">
                        {/* Show memo dots (amber) */}
                        {memoCount > 0 && memoCount <= 2 && (
                          Array.from({ length: memoCount }).map((_, i) => (
                            <div
                              key={`memo-${i}`}
                              className="w-1.5 h-1.5 rounded-full bg-amber-500"
                            />
                          ))
                        )}
                        {memoCount > 2 && (
                          <>
                            <div className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                            <span className="text-[10px] text-amber-600 dark:text-amber-400">
                              {memoCount}
                            </span>
                          </>
                        )}
                        {/* Show conversation dots (purple) */}
                        {conversationCount > 0 && conversationCount <= 2 && (
                          Array.from({ length: conversationCount }).map((_, i) => (
                            <div
                              key={`conv-${i}`}
                              className="w-1.5 h-1.5 rounded-full bg-purple-500"
                            />
                          ))
                        )}
                        {conversationCount > 2 && (
                          <>
                            <div className="w-1.5 h-1.5 rounded-full bg-purple-500" />
                            <span className="text-[10px] text-purple-600 dark:text-purple-400">
                              {conversationCount}
                            </span>
                          </>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Legend */}
            <div className="flex items-center gap-4 mt-4 pt-4 border-t border-gray-200 dark:border-gray-700">
              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <div className="w-2 h-2 rounded-full bg-purple-500" />
                <span>{t("dashboard.conversations")}</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <div className="w-2 h-2 rounded-full bg-amber-500" />
                <span>{t("dashboard.voiceMemos")}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Selected day meetings - Scrollable */}
        <Card className="flex flex-col h-[500px] lg:h-[600px]">
          <CardHeader className="flex-shrink-0">
            <CardTitle className="flex items-center gap-2 text-base">
              <CalendarIcon className="h-5 w-5" />
              {selectedDate
                ? new Date(selectedDate + "T00:00:00").toLocaleDateString(undefined, {
                    weekday: "short",
                    month: "short",
                    day: "numeric",
                  })
                : t("dashboard.selectDate")
              }
            </CardTitle>
          </CardHeader>
          <CardContent className="flex-1 overflow-y-auto">
            {!selectedDate ? (
              <div className="py-8 text-center">
                <CalendarIcon className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
                <p className="mt-4 text-gray-500 dark:text-gray-400">
                  {t("dashboard.selectDateHint")}
                </p>
              </div>
            ) : selectedMeetings.length === 0 ? (
              <div className="py-8 text-center">
                <MessageSquare className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
                <p className="mt-4 text-gray-500 dark:text-gray-400">
                  {t("dashboard.noConversationsOnDate")}
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {selectedMeetings.map((meeting) => {
                  const isMemoItem = isMemo(meeting);
                  return (
                    <Link
                      key={meeting.id}
                      href={`/dashboard/meetings/${meeting.id}`}
                      className="block"
                    >
                      <div className="flex items-center justify-between rounded-lg border border-gray-100 p-3 transition-colors hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-800/50">
                        <div className="flex items-center space-x-3">
                          <div className={`flex h-9 w-9 items-center justify-center rounded-full ${
                            isMemoItem
                              ? "bg-amber-100 dark:bg-amber-900"
                              : "bg-purple-100 dark:bg-purple-900"
                          }`}>
                            {isMemoItem ? (
                              <Mic className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                            ) : (
                              <MessageSquare className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                            )}
                          </div>
                          <div>
                            <p className="text-sm font-medium text-gray-900 dark:text-white">
                              {meeting.title || (isMemoItem ? "Voice Memo" : "Voice Conversation")}
                            </p>
                            <p className="text-xs text-gray-500">
                              {new Date(meeting.created_at).toLocaleTimeString(undefined, {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                              {" - "}
                              {formatDuration(meeting.duration_seconds)}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              meeting.status === "completed" ? "success" : "secondary"
                            }
                            className="text-xs"
                          >
                            {meeting.status}
                          </Badge>
                          <Play className="h-4 w-4 text-gray-400" />
                        </div>
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
