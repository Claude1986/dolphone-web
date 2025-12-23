"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import {
  getCategories,
  getCategoryPersonas,
  getPublicAlbums,
  Category,
  CategoryPersona,
  Album,
  getLocalizedAlbum,
} from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";
import { useLanguage, useTranslation } from "@/contexts/LanguageContext";
import { Card, CardContent } from "@/components/ui/card";
import {
  ChevronRight,
  Loader2,
  MessageCircle,
  BookOpen,
  Heart,
  Play,
  Mic,
  FileText,
  ListTodo,
  Wrench,
} from "lucide-react";

// Voice memo tool persona IDs
const VOICE_MEMO_TOOLS = [
  {
    id: "a743776e-911e-4102-8a81-8d8461f027af",
    icon: "mic",
    nameKey: "appHome.voiceMemo",
    descKey: "appHome.voiceMemoDesc",
    color: "from-blue-500 to-indigo-600",
  },
  {
    id: "fff30112-a4eb-428a-91d3-bc16bbb4e979",
    icon: "list",
    nameKey: "appHome.quickNote",
    descKey: "appHome.quickNoteDesc",
    color: "from-purple-500 to-pink-600",
  },
];

const INITIAL_PERSONAS_LIMIT = 10;
const INITIAL_ALBUMS_LIMIT = 6;

interface CategoryWithPersonas extends Category {
  loadedPersonas: CategoryPersona[];
}

// Tool Card Component
function ToolCard({
  tool,
  onClick,
  t,
}: {
  tool: (typeof VOICE_MEMO_TOOLS)[0];
  onClick: () => void;
  t: (key: string) => string;
}) {
  const IconComponent = tool.icon === "mic" ? Mic : ListTodo;

  return (
    <div
      onClick={onClick}
      className={`flex-shrink-0 w-36 cursor-pointer rounded-2xl bg-gradient-to-br ${tool.color} p-4 text-white shadow-lg hover:shadow-xl hover:scale-[1.02] transition-all`}
    >
      <div className="flex flex-col items-center text-center gap-2">
        <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
          <IconComponent className="w-6 h-6" />
        </div>
        <h4 className="font-semibold text-sm">{t(tool.nameKey)}</h4>
        <p className="text-xs text-white/80 line-clamp-2">{t(tool.descKey)}</p>
      </div>
    </div>
  );
}

// Persona Card Component (compact version)
function PersonaCard({
  persona,
  onStartConversation,
}: {
  persona: CategoryPersona;
  onStartConversation: (persona: CategoryPersona) => void;
}) {
  return (
    <div
      onClick={() => onStartConversation(persona)}
      className="flex-shrink-0 w-28 cursor-pointer"
    >
      <div className="relative overflow-hidden rounded-xl aspect-square bg-gradient-to-br from-gray-100 to-gray-200 dark:from-gray-800 dark:to-gray-700 shadow-md hover:shadow-lg hover:scale-[1.02] transition-all">
        {persona.image_url ? (
          <Image
            src={persona.image_url}
            alt={persona.name}
            fill
            className="object-cover"
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center text-4xl">
            {persona.icon || "🤖"}
          </div>
        )}
        {/* Hover overlay */}
        <div className="absolute inset-0 bg-black/0 hover:bg-black/10 transition-colors" />
      </div>
      <p className="mt-1.5 text-xs font-medium text-gray-900 dark:text-white text-center line-clamp-1">
        {persona.name}
      </p>
    </div>
  );
}

// Album Card Component (compact version)
function AlbumCard({
  album,
  locale,
  onClick,
}: {
  album: Album;
  locale: string;
  onClick: () => void;
}) {
  const localized = getLocalizedAlbum(
    {
      ...album,
      translations: album.translations ?? null,
    },
    locale
  );

  return (
    <div
      onClick={onClick}
      className="flex-shrink-0 w-40 cursor-pointer"
    >
      <div className="relative overflow-hidden rounded-xl aspect-[4/3] bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 shadow-md hover:shadow-lg hover:scale-[1.02] transition-all">
        {album.cover_image_url ? (
          <img
            src={album.cover_image_url}
            alt={localized.title}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <BookOpen className="h-10 w-10 text-blue-400 dark:text-blue-600 opacity-50" />
          </div>
        )}
        {/* Stats overlay */}
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-2">
          <div className="flex items-center gap-2 text-xs text-white/90">
            <span className="flex items-center gap-0.5">
              <BookOpen className="h-3 w-3" />
              {album.lesson_count}
            </span>
            <span className="flex items-center gap-0.5">
              <Heart className="h-3 w-3" />
              {album.favorite_count}
            </span>
          </div>
        </div>
      </div>
      <p className="mt-1.5 text-xs font-medium text-gray-900 dark:text-white line-clamp-1">
        {localized.title}
      </p>
    </div>
  );
}

// Section Header Component
function SectionHeader({
  icon: Icon,
  title,
  showAllLink,
  showAllText,
}: {
  icon: React.ElementType;
  title: string;
  showAllLink?: string;
  showAllText?: string;
}) {
  return (
    <div className="flex items-center justify-between mb-3">
      <div className="flex items-center gap-2">
        <Icon className="w-5 h-5 text-gray-600 dark:text-gray-400" />
        <h3 className="text-base font-bold text-gray-900 dark:text-white">
          {title}
        </h3>
      </div>
      {showAllLink && (
        <Link
          href={showAllLink}
          className="flex items-center gap-1 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
        >
          {showAllText}
          <ChevronRight className="w-4 h-4" />
        </Link>
      )}
    </div>
  );
}

export function AppHomeSection() {
  const router = useRouter();
  const { user } = useAuth();
  const { locale } = useLanguage();
  const { t } = useTranslation();

  const [categories, setCategories] = useState<CategoryWithPersonas[]>([]);
  const [albums, setAlbums] = useState<Album[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch data
  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      setError(null);

      try {
        const [categoriesRes, albumsRes] = await Promise.all([
          getCategories(locale, INITIAL_PERSONAS_LIMIT),
          getPublicAlbums({ limit: INITIAL_ALBUMS_LIMIT }),
        ]);

        if (categoriesRes.data?.categories) {
          // Filter out voice memo personas from categories
          const voiceMemoIds = VOICE_MEMO_TOOLS.map((t) => t.id);
          const filteredCategories = categoriesRes.data.categories.map((cat) => ({
            ...cat,
            loadedPersonas: cat.personas.filter(
              (p) => !voiceMemoIds.includes(p.id)
            ),
          }));
          setCategories(filteredCategories);
        }

        if (albumsRes.data?.albums) {
          setAlbums(albumsRes.data.albums);
        }
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [locale]);

  // Handle tool click
  const handleToolClick = useCallback(
    (toolId: string) => {
      if (!user) {
        router.push("/login");
        return;
      }
      router.push(`/conversation/start/task?id=${toolId}&type=custom`);
    },
    [user, router]
  );

  // Handle persona click
  const handlePersonaClick = useCallback(
    (persona: CategoryPersona) => {
      if (!user) {
        router.push("/login");
        return;
      }
      router.push(`/conversation/start/task?id=${persona.id}&type=custom`);
    },
    [user, router]
  );

  // Handle album click
  const handleAlbumClick = useCallback(
    (album: Album) => {
      router.push(`/albums/${album.id}`);
    },
    [router]
  );

  if (loading) {
    return (
      <div className="py-8">
        <div className="flex items-center justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-8">
        <div className="text-center text-red-500">{error}</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-8">
      {/* Tools Section */}
      <section>
        <SectionHeader
          icon={Wrench}
          title={t("appHome.tools")}
        />
        <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
          {VOICE_MEMO_TOOLS.map((tool) => (
            <ToolCard
              key={tool.id}
              tool={tool}
              onClick={() => handleToolClick(tool.id)}
              t={t}
            />
          ))}
        </div>
      </section>

      {/* Categories Section */}
      {categories.length > 0 && (
        <section>
          <SectionHeader
            icon={MessageCircle}
            title={t("appHome.explorePersonas")}
            showAllLink="/explore"
            showAllText={t("dashboard.viewAll")}
          />
          <div className="space-y-5">
            {categories.map((category) => (
              <div key={category.id}>
                {/* Category Header */}
                <div className="flex items-center gap-2 mb-2">
                  {category.icon && (
                    <span className="text-lg">{category.icon}</span>
                  )}
                  <h4 className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                    {category.name}
                  </h4>
                  <span className="text-xs text-gray-400">
                    {category.personas_total}
                  </span>
                </div>
                {/* Personas Horizontal Scroll */}
                <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                  {category.loadedPersonas.map((persona) => (
                    <PersonaCard
                      key={persona.id}
                      persona={persona}
                      onStartConversation={handlePersonaClick}
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Albums Section */}
      {albums.length > 0 && (
        <section>
          <SectionHeader
            icon={BookOpen}
            title={t("appHome.learningAlbums")}
            showAllLink={user ? "/dashboard/albums" : undefined}
            showAllText={t("dashboard.viewAll")}
          />
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
            {albums.map((album) => (
              <AlbumCard
                key={album.id}
                album={album}
                locale={locale}
                onClick={() => handleAlbumClick(album)}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
