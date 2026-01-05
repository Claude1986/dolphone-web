"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { useTranslation } from "@/contexts/LanguageContext";
import { getYouTubeChannels, YouTubeChannelPreview } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { ChevronRight, Play, Loader2 } from "lucide-react";

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function VideoCard({
  video,
}: {
  video: {
    video_id: string;
    title: string;
    thumbnail_url: string;
    duration: number;
  };
}) {
  return (
    <Link href={`/conversation/youtube?v=${video.video_id}`}>
      <div className="group relative overflow-hidden rounded-lg bg-gray-100 dark:bg-gray-800 aspect-video">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={video.thumbnail_url}
          alt={video.title}
          className="w-full h-full object-cover transition-transform group-hover:scale-105"
        />
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/30 transition-colors flex items-center justify-center">
          <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-white/90 dark:bg-gray-900/90 rounded-full p-2">
            <Play className="h-6 w-6 text-gray-900 dark:text-white" />
          </div>
        </div>
        <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-1.5 py-0.5 rounded">
          {formatDuration(video.duration)}
        </div>
      </div>
      <p className="mt-2 text-sm font-medium text-gray-900 dark:text-white line-clamp-2 group-hover:text-orange-600 dark:group-hover:text-orange-400 transition-colors">
        {video.title}
      </p>
    </Link>
  );
}

function ChannelRow({ channel }: { channel: YouTubeChannelPreview }) {
  const { t } = useTranslation();

  return (
    <div className="mb-10">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            {channel.channel_title}
          </h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {t("youtubeExplore.videoCount").replace("{count}", String(channel.video_count))}
          </p>
        </div>
        <Link
          href={`/explore/youtube/channel/${encodeURIComponent(channel.channel_title)}`}
          className="flex items-center gap-1 text-sm font-medium text-orange-600 hover:text-orange-700 dark:text-orange-400 dark:hover:text-orange-300"
        >
          {t("youtubeExplore.viewAll")}
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {channel.preview_videos.map((video) => (
          <VideoCard key={video.video_id} video={video} />
        ))}
      </div>
    </div>
  );
}

export default function ExploreYouTubePage() {
  const { t } = useTranslation();
  const [channels, setChannels] = useState<YouTubeChannelPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadChannels() {
      setLoading(true);
      setError(null);

      const response = await getYouTubeChannels(4);

      if (response.error) {
        setError(response.error);
      } else if (response.data) {
        setChannels(response.data.channels);
      }

      setLoading(false);
    }

    loadChannels();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50 dark:from-gray-950 dark:to-gray-900">
      <Header />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-10">
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {t("youtubeExplore.title")}
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            {t("youtubeExplore.subtitle")}
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="h-8 w-8 animate-spin text-orange-600" />
          </div>
        ) : error ? (
          <Card>
            <CardContent className="py-10 text-center">
              <p className="text-red-600 dark:text-red-400">{error}</p>
            </CardContent>
          </Card>
        ) : channels.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center">
              <p className="text-gray-500 dark:text-gray-400">
                {t("youtubeExplore.noChannels")}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div>
            {channels.map((channel) => (
              <ChannelRow key={channel.channel_title} channel={channel} />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
