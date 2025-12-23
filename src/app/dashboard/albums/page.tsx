"use client";

import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { getAlbums, deleteAlbum, Album, getPersonas, Persona, translateAlbum, AlbumTranslations, uploadImage } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Plus,
  Edit,
  Trash2,
  Globe,
  Lock,
  BookOpen,
  Heart,
  Copy,
  Languages,
  Check,
  Loader2,
  Image as ImageIcon,
  X,
} from "lucide-react";

export default function AlbumsPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { t } = useTranslation();
  const [albums, setAlbums] = useState<Album[]>([]);
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }

    async function fetchData() {
      try {
        const [albumsResult, personasResult] = await Promise.all([
          getAlbums(),
          getPersonas({ include_shared: true }),
        ]);

        if (albumsResult.error) {
          setError(albumsResult.error);
          return;
        }
        if (albumsResult.data) {
          setAlbums(albumsResult.data.albums);
        }
        if (personasResult.data) {
          setPersonas(personasResult.data.personas);
        }
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [user, authLoading, router]);

  const handleDelete = async (albumId: string) => {
    setDeletingId(albumId);
    try {
      const result = await deleteAlbum(albumId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setAlbums((prev) => prev.filter((a) => a.id !== albumId));
      setShowDeleteConfirm(null);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setDeletingId(null);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-48 animate-pulse rounded bg-gray-200 dark:bg-gray-800" />
        <div className="h-64 animate-pulse rounded-xl bg-gray-200 dark:bg-gray-800" />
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
              {t("albums.title")}
            </h1>
            <p className="text-sm text-gray-500">
              {t("albums.subtitle")}
            </p>
          </div>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="mr-2 h-4 w-4" />
          {t("albums.newAlbum")}
        </Button>
      </div>

      {/* Error Display */}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
          {error}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <Card className="w-full max-w-md mx-4">
            <CardHeader>
              <CardTitle>{t("albums.deleteAlbum")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400">
                {t("albums.deleteConfirm")}
              </p>
              <div className="flex justify-end gap-3">
                <Button
                  variant="outline"
                  onClick={() => setShowDeleteConfirm(null)}
                  disabled={deletingId === showDeleteConfirm}
                >
                  {t("common.cancel")}
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => handleDelete(showDeleteConfirm)}
                  disabled={deletingId === showDeleteConfirm}
                >
                  {deletingId === showDeleteConfirm ? (
                    <>
                      <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                      {t("albums.deleting")}
                    </>
                  ) : (
                    <>
                      <Trash2 className="mr-2 h-4 w-4" />
                      {t("common.delete")}
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create Album Modal */}
      {showCreateModal && (
        <CreateAlbumModal
          personas={personas}
          onClose={() => setShowCreateModal(false)}
          onCreated={(album) => {
            setAlbums((prev) => [album, ...prev]);
            setShowCreateModal(false);
            router.push(`/dashboard/albums/${album.id}`);
          }}
        />
      )}

      {/* Albums List */}
      {albums.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpen className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
            <p className="mt-4 text-gray-500 dark:text-gray-400">
              {t("albums.noAlbumsYet")}
            </p>
            <Button className="mt-4" onClick={() => setShowCreateModal(true)}>
              <Plus className="mr-2 h-4 w-4" />
              {t("albums.createFirst")}
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => (
            <Card key={album.id} className="relative overflow-hidden group">
              {/* Cover Image */}
              {album.cover_image_url ? (
                <div className="h-32 w-full overflow-hidden">
                  <img
                    src={album.cover_image_url}
                    alt={album.title}
                    className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  />
                </div>
              ) : (
                <div className="h-32 w-full bg-gradient-to-br from-blue-100 to-purple-100 dark:from-blue-900/30 dark:to-purple-900/30 flex items-center justify-center">
                  <BookOpen className="h-12 w-12 text-blue-400 dark:text-blue-600 opacity-50" />
                </div>
              )}
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <Link href={`/dashboard/albums/${album.id}`}>
                      <h3 className="font-semibold text-gray-900 dark:text-white truncate hover:text-blue-600 dark:hover:text-blue-400">
                        {album.title}
                      </h3>
                    </Link>
                    {album.persona_name && (
                      <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                        {album.persona_name}
                      </p>
                    )}
                    {album.description && (
                      <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                        {album.description}
                      </p>
                    )}
                  </div>
                </div>

                {/* Stats & Status */}
                <div className="mt-3 flex items-center justify-between">
                  <div className="flex items-center gap-3 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <BookOpen className="h-3 w-3" />
                      {album.lesson_count}
                    </span>
                    <span className="flex items-center gap-1">
                      <Heart className="h-3 w-3" />
                      {album.favorite_count}
                    </span>
                    {album.is_public ? (
                      <Badge variant="default" className="text-xs">
                        <Globe className="mr-1 h-3 w-3" />
                        Public
                      </Badge>
                    ) : (
                      <Badge variant="secondary" className="text-xs">
                        <Lock className="mr-1 h-3 w-3" />
                        Private
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Link href={`/dashboard/albums/${album.id}`}>
                      <Button variant="ghost" size="sm">
                        <Edit className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowDeleteConfirm(album.id)}
                      className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Copied indicator */}
                {album.copied_from_id && (
                  <div className="mt-2 text-xs text-gray-400 flex items-center gap-1">
                    <Copy className="h-3 w-3" />
                    Copied from another album
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

// Supported languages for translation
const SUPPORTED_LOCALES = [
  { code: 'en', name: 'English' },
  { code: 'zh', name: '中文' },
  { code: 'ja', name: '日本語' },
  { code: 'ko', name: '한국어' },
  { code: 'es', name: 'Español' },
  { code: 'fr', name: 'Français' },
  { code: 'de', name: 'Deutsch' },
];

// Create Album Modal Component
function CreateAlbumModal({
  personas,
  onClose,
  onCreated,
}: {
  personas: Persona[];
  onClose: () => void;
  onCreated: (album: Album) => void;
}) {
  const { t } = useTranslation();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [personaId, setPersonaId] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Translation state
  const [sourceLocale, setSourceLocale] = useState("en");
  const [translations, setTranslations] = useState<AlbumTranslations | null>(null);
  const [translating, setTranslating] = useState(false);

  // Image state
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const selectedPersona = personas.find((p) => p.id === personaId);

  // Handle image selection
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (!file.type.startsWith('image/')) {
        setError(t("albums.invalidImageType") || "Please select an image file");
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setError(t("albums.imageTooLarge") || "Image size must be less than 5MB");
        return;
      }
      setImageFile(file);
      const previewUrl = URL.createObjectURL(file);
      setImagePreview(previewUrl);
    }
  };

  // Remove image
  const handleRemoveImage = () => {
    setImageFile(null);
    if (imagePreview) {
      URL.revokeObjectURL(imagePreview);
      setImagePreview(null);
    }
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
  };

  const handleTranslate = async () => {
    if (!title.trim()) {
      setError("Title is required for translation");
      return;
    }

    setTranslating(true);
    setError(null);

    try {
      const targetLocales = SUPPORTED_LOCALES
        .map(l => l.code)
        .filter(code => code !== sourceLocale);

      const result = await translateAlbum({
        title: title.trim(),
        description: description.trim() || "",
        sourceLocale,
        targetLocales,
      });

      if (result.error) {
        setError(result.message || result.error);
        return;
      }

      if (result.data?.translations) {
        // Add source locale content to translations
        const allTranslations: AlbumTranslations = {
          ...result.data.translations,
          [sourceLocale]: {
            title: title.trim(),
            description: description.trim() || "",
          },
        };
        setTranslations(allTranslations);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setTranslating(false);
    }
  };

  const handleCreate = async () => {
    if (!title.trim() || !personaId) {
      setError("Title and persona are required");
      return;
    }

    setCreating(true);
    setError(null);

    try {
      // Upload image first if one was selected
      let coverImageUrl: string | undefined = undefined;
      if (imageFile) {
        setIsUploadingImage(true);
        const uploadResult = await uploadImage(imageFile, 'album');
        setIsUploadingImage(false);

        if (uploadResult.error) {
          throw new Error(uploadResult.message || uploadResult.error);
        }
        coverImageUrl = uploadResult.data?.imageUrl;
      }

      const { createAlbum } = await import("@/lib/api");
      const result = await createAlbum({
        title: title.trim(),
        description: description.trim() || undefined,
        coverImageUrl,
        personaId,
        personaName: selectedPersona?.name,
        isPublic,
        sourceLocale,
        translations: translations || undefined,
      });

      if (result.error) {
        setError(result.error);
        return;
      }

      // Clean up preview URL
      if (imagePreview) {
        URL.revokeObjectURL(imagePreview);
      }

      if (result.data?.album) {
        // Create a full Album object from the response
        const newAlbum: Album = {
          id: result.data.album.id,
          owner_id: "",
          title: result.data.album.title,
          description: description.trim() || null,
          cover_image_url: coverImageUrl || null,
          persona_id: personaId,
          persona_name: selectedPersona?.name || null,
          is_public: isPublic ? 1 : 0,
          lesson_count: 0,
          favorite_count: 0,
          copied_from_id: null,
          source_locale: sourceLocale,
          translations: translations,
          created_at: result.data.album.created_at,
          updated_at: result.data.album.created_at,
        };
        onCreated(newAlbum);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setCreating(false);
      setIsUploadingImage(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
      <Card className="w-full max-w-lg mx-4">
        <CardHeader>
          <CardTitle>{t("albums.createAlbum")}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-600 dark:border-red-800 dark:bg-red-900/20 dark:text-red-400">
              {error}
            </div>
          )}

          {/* Cover Image */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t("albums.coverImage")}
            </label>
            <input
              ref={imageInputRef}
              type="file"
              accept="image/*"
              onChange={handleImageSelect}
              className="hidden"
            />
            {imagePreview ? (
              <div className="relative">
                <img
                  src={imagePreview}
                  alt="Cover preview"
                  className="w-full h-32 object-cover rounded-lg"
                />
                <button
                  type="button"
                  onClick={handleRemoveImage}
                  className="absolute top-2 right-2 p-1.5 bg-red-500 text-white rounded-full hover:bg-red-600 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="w-full py-6 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-lg text-gray-400 hover:text-gray-600 hover:border-gray-400 dark:hover:text-gray-300 dark:hover:border-gray-500 transition-colors flex flex-col items-center gap-2"
              >
                <ImageIcon className="w-6 h-6" />
                <span className="text-sm">{t("albums.uploadCoverImage")}</span>
              </button>
            )}
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t("albums.titleLabel")} *
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder={t("albums.titlePlaceholder")}
            />
          </div>

          {/* Persona */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t("albums.personaLabel")} *
            </label>
            <select
              value={personaId}
              onChange={(e) => setPersonaId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">{t("albums.selectPersona")}</option>
              {personas.map((persona) => (
                <option key={persona.id} value={persona.id}>
                  {persona.icon} {persona.name}
                </option>
              ))}
            </select>
            <p className="mt-1 text-xs text-gray-500">
              {t("albums.personaHint")}
            </p>
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              {t("albums.descriptionLabel")}
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              placeholder={t("albums.descriptionPlaceholder")}
            />
          </div>

          {/* Translation */}
          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <Languages className="h-4 w-4 text-gray-500" />
                <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
                  {t("albums.sourceLanguage")}
                </span>
              </div>
              <select
                value={sourceLocale}
                onChange={(e) => {
                  setSourceLocale(e.target.value);
                  setTranslations(null); // Reset translations when source changes
                }}
                className="px-2 py-1 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-800 text-gray-900 dark:text-white"
              >
                {SUPPORTED_LOCALES.map((locale) => (
                  <option key={locale.code} value={locale.code}>
                    {locale.name}
                  </option>
                ))}
              </select>
            </div>
            <p className="text-xs text-gray-500 mb-3">
              {t("albums.translationHint")}
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTranslate}
              disabled={translating || !title.trim()}
              className="w-full"
            >
              {translating ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  {t("albums.translating")}
                </>
              ) : translations ? (
                <>
                  <Check className="mr-2 h-4 w-4 text-green-500" />
                  {t("albums.translated")}
                </>
              ) : (
                <>
                  <Languages className="mr-2 h-4 w-4" />
                  {t("albums.translate")}
                </>
              )}
            </Button>
          </div>

          {/* Public toggle */}
          <div className="flex items-center gap-3">
            <input
              type="checkbox"
              id="isPublic"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="isPublic" className="text-sm text-gray-700 dark:text-gray-300">
              {t("albums.makePublic")}
            </label>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={onClose} disabled={creating}>
              {t("common.cancel")}
            </Button>
            <Button onClick={handleCreate} disabled={creating || isUploadingImage || !title.trim() || !personaId}>
              {isUploadingImage ? (
                <>
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  {t("albums.uploadingImage")}
                </>
              ) : creating ? (
                <>
                  <span className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  {t("albums.creating")}
                </>
              ) : (
                <>
                  <Plus className="mr-2 h-4 w-4" />
                  {t("albums.create")}
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
