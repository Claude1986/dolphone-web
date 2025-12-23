"use client";

import { useEffect, useState } from "react";
import { useRouter, useParams } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { getMeetings, getPersona, deleteMeeting, deletePersonaRecordings, Meeting, Persona } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDuration, formatRelativeTime } from "@/lib/utils";
import {
  ArrowLeft,
  MessageSquare,
  Play,
  Mic,
  Trash2,
  Loader2,
} from "lucide-react";

export default function PersonaMeetingsPage() {
  const router = useRouter();
  const params = useParams();
  const personaId = params.id as string;
  const { user, loading: authLoading } = useAuth();

  const [persona, setPersona] = useState<Persona | null>(null);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const limit = 20;
  const [deletingRecordings, setDeletingRecordings] = useState(false);
  const [showDeleteRecordingsConfirm, setShowDeleteRecordingsConfirm] = useState(false);
  const [refetchKey, setRefetchKey] = useState(0);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }

    async function fetchData() {
      setLoading(true);
      try {
        const [personaRes, meetingsRes] = await Promise.all([
          getPersona(personaId),
          getMeetings(limit, offset, personaId),
        ]);

        if (personaRes.data?.persona) {
          setPersona(personaRes.data.persona);
        }
        if (meetingsRes.data) {
          setMeetings(meetingsRes.data.meetings || []);
          setTotal(meetingsRes.data.total || 0);
        }
      } catch (error) {
        console.error("Error fetching data:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [user, authLoading, router, personaId, offset, refetchKey]);

  const handleLoadMore = () => {
    setOffset((prev) => prev + limit);
  };

  const handleDelete = async (e: React.MouseEvent, meetingId: string) => {
    e.preventDefault();
    e.stopPropagation();

    if (!confirm("Are you sure you want to delete this conversation?")) {
      return;
    }

    try {
      await deleteMeeting(meetingId);
      setMeetings((prev) => prev.filter((m) => m.id !== meetingId));
      setTotal((prev) => prev - 1);
    } catch (error) {
      console.error("Error deleting conversation:", error);
      alert("Failed to delete conversation");
    }
  };

  const handleDeletePersonaRecordings = async () => {
    setDeletingRecordings(true);
    try {
      const result = await deletePersonaRecordings(personaId);
      if (result.data) {
        alert(`Successfully deleted ${result.data.deletedCount} conversation(s).`);
        // Trigger refetch to show updated list
        setOffset(0);
        setRefetchKey((prev) => prev + 1);
      }
      setShowDeleteRecordingsConfirm(false);
    } catch (error) {
      console.error("Error deleting recordings:", error);
      alert("Failed to delete recordings. Please try again.");
    } finally {
      setDeletingRecordings(false);
    }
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
          <div className="flex items-center gap-3">
            {persona?.image_url ? (
              <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                <img
                  src={persona.image_url}
                  alt={persona.name}
                  className="w-full h-full object-cover"
                />
              </div>
            ) : (
              <span className="text-3xl">{persona?.icon || "✨"}</span>
            )}
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
                {persona?.name || "Persona"} Conversations
              </h1>
              <p className="text-sm text-gray-500">
                {total} conversation{total !== 1 ? "s" : ""}
              </p>
            </div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {meetings.length > 0 && (
            <Button
              variant="outline"
              className="text-red-600 border-red-300 hover:bg-red-50 dark:text-red-400 dark:border-red-800 dark:hover:bg-red-950"
              onClick={() => setShowDeleteRecordingsConfirm(true)}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              删除所有录音
            </Button>
          )}
          <Link href="/conversation/start">
            <Button>
              <Mic className="mr-2 h-4 w-4" />
              New Conversation
            </Button>
          </Link>
        </div>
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
                No conversations with this persona yet.
              </p>
              <Link href="/conversation/start">
                <Button className="mt-4">
                  <Mic className="mr-2 h-4 w-4" />
                  Start a Conversation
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
                      <button
                        onClick={(e) => handleDelete(e, meeting.id)}
                        className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-900/30 transition-colors"
                        title="Delete conversation"
                      >
                        <Trash2 className="h-4 w-4 text-gray-400 hover:text-red-500" />
                      </button>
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

      {/* Delete Recordings Confirmation Modal */}
      {showDeleteRecordingsConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle className="text-red-600 dark:text-red-400">
                删除 {persona?.name} 的所有录音
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400">
                确定要删除此角色下的所有录音文件吗？此操作不可逆，删除后将无法恢复。
              </p>
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowDeleteRecordingsConfirm(false)}
                  disabled={deletingRecordings}
                >
                  取消
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDeletePersonaRecordings}
                  disabled={deletingRecordings}
                >
                  {deletingRecordings ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      删除中...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      确认删除
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
