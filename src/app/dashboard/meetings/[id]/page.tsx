"use client";

import { useEffect, useState, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { useAuth } from "@/contexts/AuthContext";
import { getMeeting, getMeetingMedia, deleteMeeting, Meeting, MeetingTranscript } from "@/lib/api";
import { getIdToken } from "@/lib/firebase";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { formatDuration, formatRelativeTime } from "@/lib/utils";
import {
  ArrowLeft,
  Play,
  Pause,
  User,
  Bot,
  Clock,
  Calendar,
  Download,
  Trash2,
} from "lucide-react";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "https://dolphone-backend.sorcererwdj-1c9.workers.dev";

interface MediaInfo {
  combinedAudio?: { url: string; size: number; contentType: string };
  transcript?: { url: string; size: number };
}

// Helper to build full media URL
function getMediaUrl(relativeUrl: string): string {
  if (relativeUrl.startsWith('http')) return relativeUrl;
  return `${API_BASE_URL}${relativeUrl}`;
}

export default function MeetingDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const meetingId = params.id as string;

  const [meeting, setMeeting] = useState<Meeting | null>(null);
  const [transcripts, setTranscripts] = useState<MeetingTranscript[]>([]);
  const [media, setMedia] = useState<MediaInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [loadingAudio, setLoadingAudio] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    if (!meetingId || authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }

    async function fetchData() {
      try {
        const [meetingRes, mediaRes] = await Promise.all([
          getMeeting(meetingId),
          getMeetingMedia(meetingId),
        ]);

        if (meetingRes.error) {
          setError(meetingRes.error);
          return;
        }

        if (meetingRes.data) {
          setMeeting(meetingRes.data.meeting);
        }

        if (mediaRes.data) {
          setMedia(mediaRes.data.media);

          // Load transcripts from R2 if available
          if (mediaRes.data.media?.transcript?.url) {
            try {
              const token = await getIdToken();
              const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};
              const transcriptRes = await fetch(getMediaUrl(mediaRes.data.media.transcript.url), { headers });
              if (transcriptRes.ok) {
                const transcriptData = await transcriptRes.json();
                // Normalize transcript format (R2 format may differ from old D1 format)
                const normalizedTranscripts = Array.isArray(transcriptData)
                  ? transcriptData.map((t: MeetingTranscript, idx: number) => ({
                      id: t.id || `transcript-${idx}`,
                      role: t.role,
                      content: t.content || t.text || '',
                      timestamp_ms: t.timestamp_ms || t.timestamp || 0,
                      start_time_ms: t.start_time_ms || t.startTime || 0,
                      end_time_ms: t.end_time_ms || t.endTime || 0,
                    }))
                  : [];
                setTranscripts(normalizedTranscripts);
              }
            } catch (transcriptErr) {
              console.error("Error loading transcript from R2:", transcriptErr);
              // Don't fail the whole page if transcript loading fails
            }
          }
        }
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [meetingId, user, authLoading, router]);

  // Fetch combined audio with authentication and create blob URL
  useEffect(() => {
    if (!media?.combinedAudio?.url) return;

    let blobUrl: string | null = null;

    async function fetchAudioBlob() {
      setLoadingAudio(true);
      const token = await getIdToken();
      const headers: HeadersInit = token ? { Authorization: `Bearer ${token}` } : {};

      try {
        const response = await fetch(getMediaUrl(media!.combinedAudio!.url), { headers });
        if (response.ok) {
          const blob = await response.blob();
          blobUrl = URL.createObjectURL(blob);
          setAudioUrl(blobUrl);
        }
      } catch (err) {
        console.error("Error fetching audio:", err);
      } finally {
        setLoadingAudio(false);
      }
    }

    fetchAudioBlob();

    // Cleanup blob URL on unmount
    return () => {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [media]);

  const handlePlayAudio = () => {
    if (isPlaying) {
      audioRef.current?.pause();
      setIsPlaying(false);
    } else {
      audioRef.current?.play();
      setIsPlaying(true);
    }
  };

  const handleAudioEnded = () => {
    setIsPlaying(false);
  };

  const handleTimeUpdate = () => {
    if (audioRef.current) {
      setCurrentTime(audioRef.current.currentTime);
    }
  };

  const handleLoadedMetadata = () => {
    if (audioRef.current) {
      setDuration(audioRef.current.duration);
    }
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!audioRef.current || !duration) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const newTime = (clickX / rect.width) * duration;
    audioRef.current.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleTranscriptClick = (entry: MeetingTranscript) => {
    if (!audioRef.current || !audioUrl) return;

    // Use start_time_ms which is relative time from session start (in ms)
    // This is saved by the backend directly, no calculation needed
    const timeInSeconds = Math.max(0, (entry.start_time_ms || 0) / 1000);

    audioRef.current.currentTime = timeInSeconds;
    setCurrentTime(timeInSeconds);
    audioRef.current.play();
    setIsPlaying(true);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, "0")}`;
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const result = await deleteMeeting(meetingId);
      if (result.error) {
        setError(result.error);
        setIsDeleting(false);
        setShowDeleteConfirm(false);
        return;
      }
      // Successfully deleted, redirect to dashboard
      router.push("/dashboard");
    } catch (err) {
      setError((err as Error).message);
      setIsDeleting(false);
      setShowDeleteConfirm(false);
    }
  };

  const formatTimestamp = (ms: number) => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${minutes}:${secs.toString().padStart(2, "0")}`;
  };

  if (authLoading || loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
        <div className="h-64 animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-6">
        <Link href="/dashboard">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-red-500">{error}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!meeting) {
    return (
      <div className="space-y-6">
        <Link href="/dashboard">
          <Button variant="ghost" size="sm">
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to Dashboard
          </Button>
        </Link>
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-gray-500">Meeting not found</p>
          </CardContent>
        </Card>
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
              {meeting.title || "Voice Meeting"}
            </h1>
            <div className="mt-1 flex items-center gap-4 text-sm text-gray-500">
              <span className="flex items-center gap-1">
                <Calendar className="h-4 w-4" />
                {formatRelativeTime(meeting.created_at)}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="h-4 w-4" />
                {formatDuration(meeting.duration_seconds)}
              </span>
              <Badge
                variant={meeting.status === "completed" ? "success" : "secondary"}
              >
                {meeting.status}
              </Badge>
            </div>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => setShowDeleteConfirm(true)}
          className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
        >
          <Trash2 className="mr-2 h-4 w-4" />
          Delete
        </Button>
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle>Delete Meeting</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400">
                Are you sure you want to delete this meeting? This will permanently remove:
              </p>
              <ul className="list-disc list-inside text-sm text-gray-500 dark:text-gray-400">
                <li>Meeting record</li>
                <li>Audio recording</li>
                <li>Transcript</li>
              </ul>
              <p className="text-sm font-medium text-red-500">
                This action cannot be undone.
              </p>
              <div className="flex justify-end gap-3 pt-2">
                <Button
                  variant="outline"
                  onClick={() => setShowDeleteConfirm(false)}
                  disabled={isDeleting}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <>
                      <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      Delete
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Audio Player */}
      {media?.combinedAudio && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              Recording
              {loadingAudio && (
                <span className="ml-2 text-sm font-normal text-gray-500">
                  Loading...
                </span>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between rounded-lg border border-gray-100 p-4 dark:border-gray-800">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-r from-blue-100 to-purple-100 dark:from-blue-900 dark:to-purple-900">
                  <User className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <div>
                  <p className="font-medium text-gray-900 dark:text-white">
                    Conversation Recording
                  </p>
                  <p className="text-sm text-gray-500">
                    {(media.combinedAudio.size / 1024 / 1024).toFixed(2)} MB
                    <span className="ml-2 text-xs">(Stereo: L=You, R=AI)</span>
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant={isPlaying ? "default" : "outline"}
                  onClick={handlePlayAudio}
                  disabled={!audioUrl || loadingAudio}
                >
                  {isPlaying ? (
                    <Pause className="mr-2 h-4 w-4" />
                  ) : (
                    <Play className="mr-2 h-4 w-4" />
                  )}
                  {isPlaying ? "Pause" : "Play"}
                </Button>
                {audioUrl && (
                  <a href={audioUrl} download="recording.wav">
                    <Button size="sm" variant="ghost">
                      <Download className="h-4 w-4" />
                    </Button>
                  </a>
                )}
              </div>
            </div>
            {/* Progress Bar */}
            {audioUrl && duration > 0 && (
              <div className="mt-4 space-y-2">
                <div
                  className="h-2 w-full cursor-pointer rounded-full bg-gray-200 dark:bg-gray-700"
                  onClick={handleProgressClick}
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-purple-500 transition-all duration-100"
                    style={{ width: `${(currentTime / duration) * 100}%` }}
                  />
                </div>
                <div className="flex justify-between text-xs text-gray-500">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>
            )}
            {audioUrl && (
              <audio
                ref={audioRef}
                src={audioUrl}
                onEnded={handleAudioEnded}
                onTimeUpdate={handleTimeUpdate}
                onLoadedMetadata={handleLoadedMetadata}
                className="hidden"
              />
            )}
          </CardContent>
        </Card>
      )}

      {/* Transcript */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-lg">Transcript</CardTitle>
          {transcripts.length > 0 && (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                const blob = new Blob([JSON.stringify(transcripts, null, 2)], {
                  type: "application/json",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `transcript-${meetingId}.json`;
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              <Download className="mr-2 h-4 w-4" />
              Download JSON
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {transcripts.length === 0 ? (
            <div className="py-8 text-center text-gray-500">
              No transcript available for this meeting
            </div>
          ) : (
            <div className="space-y-4">
              {transcripts.map((entry, index) => (
                <div
                  key={entry.id || index}
                  className={`flex gap-3 ${
                    entry.role === "user" ? "flex-row-reverse" : ""
                  }`}
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                      entry.role === "user"
                        ? "bg-blue-100 dark:bg-blue-900"
                        : "bg-purple-100 dark:bg-purple-900"
                    }`}
                  >
                    {entry.role === "user" ? (
                      <User className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                    ) : (
                      <Bot className="h-4 w-4 text-purple-600 dark:text-purple-400" />
                    )}
                  </div>
                  <div
                    onClick={() => handleTranscriptClick(entry)}
                    className={`max-w-[80%] rounded-2xl px-4 py-2 cursor-pointer transition-all hover:scale-[1.02] hover:shadow-md ${
                      entry.role === "user"
                        ? "bg-blue-500 text-white hover:bg-blue-600"
                        : "bg-gray-100 text-gray-900 dark:bg-gray-800 dark:text-white hover:bg-gray-200 dark:hover:bg-gray-700"
                    }`}
                    title="Click to play from this point"
                  >
                    <p className="text-sm">{entry.content}</p>
                    <p
                      className={`mt-1 text-xs ${
                        entry.role === "user"
                          ? "text-blue-100"
                          : "text-gray-500 dark:text-gray-400"
                      }`}
                    >
                      {formatTimestamp(entry.timestamp_ms || 0)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
