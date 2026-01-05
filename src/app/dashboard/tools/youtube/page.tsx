"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { useTranslation } from "@/contexts/LanguageContext";
import { getYouTubeVideo, generateSemanticCaptions, YouTubeVideo, YouTubeCaption } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Loader2,
  Search,
  Youtube,
  Clock,
  ChevronLeft,
  AlertCircle,
  Sparkles,
} from "lucide-react";
import Link from "next/link";

// Note: Window.YT types are declared in conversation/youtube/page.tsx

interface YTPlayer {
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  getCurrentTime: () => number;
  getPlayerState: () => number;
  destroy: () => void;
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function parseVideoId(input: string): string | null {
  if (!input) return null;

  // Already a video ID
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) {
    return input;
  }

  // YouTube URL patterns
  const patterns = [
    /(?:youtube\.com\/watch\?v=)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtu\.be\/)([a-zA-Z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const match = input.match(pattern);
    if (match) return match[1];
  }

  return null;
}

export default function YouTubePlayerPage() {
  const { t, locale } = useTranslation();
  const [url, setUrl] = useState("");
  const [video, setVideo] = useState<YouTubeVideo | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [semanticCaptions, setSemanticCaptions] = useState<YouTubeCaption[]>([]);
  const [showSemantic, setShowSemantic] = useState(false);
  const [generatingSemantic, setGeneratingSemantic] = useState(false);

  const playerRef = useRef<YTPlayer | null>(null);
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const captionListRef = useRef<HTMLDivElement>(null);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const apiLoadedRef = useRef(false);

  // Load YouTube IFrame API
  useEffect(() => {
    if (apiLoadedRef.current) return;

    if (!window.YT) {
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      const firstScriptTag = document.getElementsByTagName("script")[0];
      firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);

      window.onYouTubeIframeAPIReady = () => {
        apiLoadedRef.current = true;
      };
    } else {
      apiLoadedRef.current = true;
    }

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, []);

  // Initialize player when video changes
  useEffect(() => {
    if (!video || !apiLoadedRef.current) return;

    // Wait for API to be ready
    const initPlayer = () => {
      if (!window.YT?.Player) {
        setTimeout(initPlayer, 100);
        return;
      }

      // Destroy existing player
      if (playerRef.current) {
        playerRef.current.destroy();
      }

      // Create new player
      playerRef.current = new window.YT.Player("youtube-player", {
        videoId: video.video_id,
        playerVars: {
          autoplay: 0,
          controls: 1,
          rel: 0,
          modestbranding: 1,
        },
        events: {
          onReady: () => {
            console.log("Player ready");
          },
          onStateChange: (event) => {
            if (event.data === window.YT.PlayerState.PLAYING) {
              setIsPlaying(true);
              startTracking();
            } else {
              setIsPlaying(false);
              stopTracking();
            }
          },
        },
      });
    };

    initPlayer();

    return () => {
      stopTracking();
    };
  }, [video]);

  const startTracking = useCallback(() => {
    if (intervalRef.current) return;

    intervalRef.current = setInterval(() => {
      if (!playerRef.current || !video) return;

      try {
        const currentTime = playerRef.current.getCurrentTime();
        const newIndex = video.captions.findIndex(
          (c) => currentTime >= c.start && currentTime < c.start + c.duration
        );

        if (newIndex !== activeIndex && newIndex !== -1) {
          setActiveIndex(newIndex);
          // Scroll to active caption
          const captionEl = document.getElementById(`caption-${newIndex}`);
          if (captionEl && captionListRef.current) {
            captionEl.scrollIntoView({
              behavior: "smooth",
              block: "center",
            });
          }
        }
      } catch (e) {
        // Player might not be ready
      }
    }, 100);
  }, [video, activeIndex]);

  const stopTracking = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const handleLoad = async () => {
    const videoId = parseVideoId(url);
    console.log("[YouTube] Parsed video ID:", videoId);

    if (!videoId) {
      setError(t("tools.youtube.invalidUrl"));
      return;
    }

    setLoading(true);
    setError(null);

    try {
      console.log("[YouTube] Fetching video data...");
      const result = await getYouTubeVideo(videoId);
      console.log("[YouTube] API Response:", JSON.stringify(result, null, 2));

      if (result.error) {
        console.error("[YouTube] API Error:", result.error, result.message);
        setError(result.error + (result.message ? `: ${result.message}` : ''));
      } else if (result.data) {
        const videoData = result.data.video;
        console.log("[YouTube] Video data:", videoData?.title);
        console.log("[YouTube] Captions count:", videoData?.captions?.length);
        console.log("[YouTube] Semantic captions count:", videoData?.semantic_captions?.length);
        console.log("[YouTube] Translations:", videoData?.translations ? Object.keys(videoData.translations) : []);
        console.log("[YouTube] Language:", videoData?.language);
        console.log("[YouTube] User locale:", locale);
        setVideo(videoData);
        setActiveIndex(-1);

        // Determine which captions to show based on user's locale
        // Priority: user's language translation > semantic_captions > original captions
        let captionsToShow: YouTubeCaption[] = [];
        let shouldShowSemantic = false;

        if (locale !== 'en' && videoData?.translations?.[locale] && videoData.translations[locale].length > 0) {
          // User's language is not English and we have translation for their language
          captionsToShow = videoData.translations[locale];
          shouldShowSemantic = true;
          console.log(`[YouTube] Using ${locale} translation (${captionsToShow.length} captions)`);
        } else if (videoData?.semantic_captions && videoData.semantic_captions.length > 0) {
          // Fall back to semantic captions (English)
          captionsToShow = videoData.semantic_captions;
          shouldShowSemantic = true;
          console.log(`[YouTube] Using semantic captions (${captionsToShow.length} captions)`);
        } else {
          // No semantic captions available
          captionsToShow = [];
          shouldShowSemantic = false;
          console.log("[YouTube] No semantic/translated captions available");
        }

        setSemanticCaptions(captionsToShow);
        setShowSemantic(shouldShowSemantic);
      }
    } catch (e) {
      console.error("[YouTube] Exception:", e);
      setError(t("tools.youtube.loadError"));
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateSemantic = async () => {
    if (!video) return;

    setGeneratingSemantic(true);
    setError(null);

    try {
      const result = await generateSemanticCaptions(video.video_id);
      if (result.error) {
        setError(result.error);
      } else if (result.data?.semantic_captions) {
        setSemanticCaptions(result.data.semantic_captions);
        setShowSemantic(true);
        setActiveIndex(-1);
      }
    } catch (e) {
      console.error("[YouTube] Semantic generation error:", e);
      setError("Failed to generate semantic captions");
    } finally {
      setGeneratingSemantic(false);
    }
  };

  const handleCaptionClick = (caption: YouTubeCaption, index: number) => {
    if (playerRef.current) {
      playerRef.current.seekTo(caption.start, true);
      setActiveIndex(index);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      handleLoad();
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <Link href="/dashboard/tools">
          <Button variant="ghost" size="sm">
            <ChevronLeft className="mr-1 h-4 w-4" />
            {t("common.back")}
          </Button>
        </Link>
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white flex items-center gap-2">
            <Youtube className="h-6 w-6 text-red-500" />
            {t("tools.youtube.title")}
          </h1>
          <p className="text-gray-500 dark:text-gray-400">
            {t("tools.youtube.pageDescription")}
          </p>
        </div>
      </div>

      {/* URL Input */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-2">
            <Input
              placeholder={t("tools.youtube.urlPlaceholder")}
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              onKeyDown={handleKeyDown}
              className="flex-1"
            />
            <Button onClick={handleLoad} disabled={loading || !url}>
              {loading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Search className="mr-2 h-4 w-4" />
                  {t("tools.youtube.load")}
                </>
              )}
            </Button>
          </div>
          {error && (
            <div className="mt-3 flex items-center gap-2 text-red-500">
              <AlertCircle className="h-4 w-4" />
              <span className="text-sm">{error}</span>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Video Player and Captions */}
      {video && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Video Player */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-lg line-clamp-2">{video.title}</CardTitle>
              <div className="flex items-center gap-2 text-sm text-gray-500">
                <span>{video.channel_title}</span>
                {video.duration > 0 && (
                  <>
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      {formatTime(video.duration)}
                    </span>
                  </>
                )}
                {video.language && (
                  <>
                    <span>•</span>
                    <Badge variant="secondary" className="text-xs">
                      {video.language.toUpperCase()}
                    </Badge>
                  </>
                )}
              </div>
            </CardHeader>
            <CardContent>
              <div
                ref={playerContainerRef}
                className="relative aspect-video w-full overflow-hidden rounded-lg bg-black"
              >
                <div id="youtube-player" className="absolute inset-0" />
              </div>
            </CardContent>
          </Card>

          {/* Captions List */}
          <Card className="flex flex-col">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-lg">
                  {t("tools.youtube.captions")}
                </CardTitle>
                <div className="flex items-center gap-2">
                  {/* Toggle button: switch between translated/semantic and original */}
                  {semanticCaptions.length > 0 && (
                    <Button
                      variant={showSemantic ? "default" : "outline"}
                      size="sm"
                      onClick={() => {
                        setShowSemantic(!showSemantic);
                        setActiveIndex(-1);
                      }}
                    >
                      <Sparkles className="mr-1 h-3 w-3" />
                      {showSemantic
                        ? (locale !== 'en' && video?.translations?.[locale]?.length ? locale.toUpperCase() : "EN")
                        : "Original"}
                    </Button>
                  )}
                  {/* Generate semantic button - only show if no semantic captions available */}
                  {semanticCaptions.length === 0 && video.captions.length > 0 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleGenerateSemantic}
                      disabled={generatingSemantic}
                    >
                      {generatingSemantic ? (
                        <Loader2 className="mr-1 h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="mr-1 h-3 w-3" />
                      )}
                      {generatingSemantic ? "Generating..." : "Generate"}
                    </Button>
                  )}
                  <Badge variant="secondary">
                    {showSemantic ? semanticCaptions.length : video.captions.length} {t("tools.youtube.lines")}
                  </Badge>
                </div>
              </div>
            </CardHeader>
            <CardContent className="flex-1 overflow-hidden p-0">
              <div
                ref={captionListRef}
                className="h-[400px] overflow-y-auto px-6 pb-6"
              >
                {video.captions.length === 0 ? (
                  <div className="flex h-full items-center justify-center text-gray-500">
                    {t("tools.youtube.noCaptions")}
                  </div>
                ) : (
                  <div className="space-y-1">
                    {(showSemantic ? semanticCaptions : video.captions).map((caption, index) => (
                      <button
                        key={index}
                        id={`caption-${index}`}
                        onClick={() => handleCaptionClick(caption, index)}
                        className={`w-full rounded-lg px-3 py-2 text-left text-sm transition-colors ${
                          index === activeIndex
                            ? "bg-blue-100 text-blue-900 dark:bg-blue-900 dark:text-blue-100"
                            : "hover:bg-gray-100 dark:hover:bg-gray-800"
                        }`}
                      >
                        <span className="mr-3 inline-block w-12 text-xs text-gray-500">
                          {formatTime(caption.start)}
                        </span>
                        <span>{caption.text}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Empty State */}
      {!video && !loading && (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12">
            <Youtube className="h-16 w-16 text-gray-300 dark:text-gray-600" />
            <p className="mt-4 text-lg font-medium text-gray-500 dark:text-gray-400">
              {t("tools.youtube.emptyTitle")}
            </p>
            <p className="mt-1 text-sm text-gray-400 dark:text-gray-500">
              {t("tools.youtube.emptyDescription")}
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
