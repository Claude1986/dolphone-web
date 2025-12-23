"use client";

import { useEffect, useState } from "react";
import { getSessions } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDuration, formatRelativeTime, formatDate } from "@/lib/utils";
import { Mic, History, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import type { Session } from "@/types";

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const limit = 10;

  useEffect(() => {
    fetchSessions();
  }, [page]);

  async function fetchSessions() {
    setLoading(true);
    try {
      const res = await getSessions(limit, page * limit);
      if (res.data) {
        const data = res.data as { sessions: Session[] };
        setSessions(data.sessions || []);
        setHasMore(data.sessions.length === limit);
      }
    } catch (error) {
      console.error("Error fetching sessions:", error);
    } finally {
      setLoading(false);
    }
  }

  const totalDuration = sessions.reduce(
    (sum, s) => sum + (s.duration_seconds || 0),
    0
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Session History
        </h1>
        <p className="text-gray-600 dark:text-gray-400">
          View your past conversations and transcripts
        </p>
      </div>

      {/* Summary Stats */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-gray-500">Total Sessions</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {sessions.length}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-gray-500">Total Duration</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {formatDuration(totalDuration)}
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="text-sm text-gray-500">Avg Session Length</div>
            <div className="text-2xl font-bold text-gray-900 dark:text-white">
              {sessions.length > 0
                ? formatDuration(Math.round(totalDuration / sessions.length))
                : "0m"}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Sessions List */}
      <Card>
        <CardHeader>
          <CardTitle>All Sessions</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
          ) : sessions.length === 0 ? (
            <div className="py-12 text-center">
              <History className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
              <p className="mt-4 text-gray-500 dark:text-gray-400">
                No sessions found
              </p>
              <p className="text-sm text-gray-400 dark:text-gray-500">
                Start a conversation to see it here
              </p>
            </div>
          ) : (
            <>
              <div className="space-y-4">
                {sessions.map((session) => (
                  <div
                    key={session.id}
                    className="flex items-center justify-between rounded-lg border border-gray-100 p-4 transition-colors hover:bg-gray-50 dark:border-gray-800 dark:hover:bg-gray-900"
                  >
                    <div className="flex items-center space-x-4">
                      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-100 dark:bg-blue-900">
                        <Mic className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 dark:text-white">
                          Voice Session
                        </p>
                        <p className="text-sm text-gray-500">
                          {formatDate(session.created_at)} &middot;{" "}
                          {formatRelativeTime(session.created_at)}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-4">
                      <Badge
                        variant={
                          session.status === "completed"
                            ? "success"
                            : session.status === "cancelled"
                            ? "destructive"
                            : "secondary"
                        }
                      >
                        {session.status}
                      </Badge>
                      <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                        {formatDuration(session.duration_seconds)}
                      </span>
                      <Button variant="ghost" size="sm">
                        View
                      </Button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              <div className="mt-6 flex items-center justify-between">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                >
                  <ChevronLeft className="mr-2 h-4 w-4" />
                  Previous
                </Button>
                <span className="text-sm text-gray-500">Page {page + 1}</span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={!hasMore}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                  <ChevronRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
