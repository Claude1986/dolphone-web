"use client";

import { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { useTranslation } from "@/contexts/LanguageContext";
import { getChannelVideos, YouTubeChannelVideo } from "@/lib/api";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Play, Loader2 } from "lucide-react";

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function VideoCard({ video }: { video: YouTubeChannelVideo }) {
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

export default function ChannelPage() {
  const { t } = useTranslation();
  const params = useParams();
  const channelTitle = decodeURIComponent(params.channelTitle as string);

  const [videos, setVideos] = useState<YouTubeChannelVideo[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);

  const loadVideos = useCallback(
    async (offset = 0, append = false) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);

      const response = await getChannelVideos(channelTitle, 20, offset);

      if (response.error) {
        setError(response.error);
      } else if (response.data) {
        if (append) {
          setVideos((prev) => [...prev, ...response.data!.videos]);
        } else {
          setVideos(response.data.videos);
        }
        setTotal(response.data.total);
        setHasMore(response.data.has_more);
      }

      setLoading(false);
      setLoadingMore(false);
    },
    [channelTitle]
  );

  useEffect(() => {
    loadVideos();
  }, [loadVideos]);

  const handleLoadMore = () => {
    loadVideos(videos.length, true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50 dark:from-gray-950 dark:to-gray-900">
      <Header />

      <main className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="mb-8">
          <Link
            href="/explore/youtube"
            className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            {t("youtubeExplore.backToExplore")}
          </Link>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {channelTitle}
          </h1>
          <p className="mt-2 text-gray-600 dark:text-gray-400">
            {t("youtubeExplore.videoCount").replace("{count}", String(total))}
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
        ) : videos.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center">
              <p className="text-gray-500 dark:text-gray-400">
                {t("youtubeExplore.noVideos")}
              </p>
            </CardContent>
          </Card>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {videos.map((video) => (
                <VideoCard key={video.video_id} video={video} />
              ))}
            </div>

            {hasMore && (
              <div className="mt-8 text-center">
                <Button
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                  variant="outline"
                  className="min-w-[150px]"
                >
                  {loadingMore ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Loading...
                    </>
                  ) : (
                    t("youtubeExplore.loadMore")
                  )}
                </Button>
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
    </div>
  );
}
