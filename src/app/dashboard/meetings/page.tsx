"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { getMeetings, Meeting } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDuration, formatRelativeTime } from "@/lib/utils";
import {
  ArrowLeft,
  MessageSquare,
  Play,
  Mic,
} from "lucide-react";

export default function MeetingsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const limit = 20;

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }

    async function fetchMeetings() {
      setLoading(true);
      try {
        const res = await getMeetings(limit, offset);
        if (res.data) {
          setMeetings(res.data.meetings || []);
          setTotal(res.data.total || 0);
        }
      } catch (error) {
        console.error("Error fetching meetings:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchMeetings();
  }, [user, authLoading, router, offset]);

  const handleLoadMore = () => {
    setOffset((prev) => prev + limit);
  };

  if (authLoading || loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800"
            />
          ))}
        </div>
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
              Back
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              My Conversations
            </h1>
            <p className="text-sm text-gray-500">
              {total} total conversation{total !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <Link href="/conversation/start">
          <Button>
            <Mic className="mr-2 h-4 w-4" />
            New Conversation
          </Button>
        </Link>
      </div>

      {/* Conversations List */}
      <Card>
        <CardHeader>
          <CardTitle>Conversations</CardTitle>
        </CardHeader>
        <CardContent>
          {meetings.length === 0 ? (
            <div className="py-8 text-center">
              <MessageSquare className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
              <p className="mt-4 text-gray-500 dark:text-gray-400">
                No conversations yet. Start your first conversation!
              </p>
              <Link href="/conversation/start">
                <Button className="mt-4">
                  <Mic className="mr-2 h-4 w-4" />
                  Start Now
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
                          {meeting.title || "Voice Conversation"}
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

              {/* Load More */}
              {meetings.length < total && (
                <div className="pt-4 text-center">
                  <Button variant="outline" onClick={handleLoadMore}>
                    Load More
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
