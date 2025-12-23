"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { getPersonas, deletePersona, Persona, getLocalizedPersona } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  ArrowLeft,
  Plus,
  Edit,
  Trash2,
  Share2,
  User,
} from "lucide-react";

export default function PersonasPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const { t, locale } = useTranslation();
  const [personas, setPersonas] = useState<Persona[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      router.push("/login");
      return;
    }

    async function fetchPersonas() {
      try {
        const result = await getPersonas({ include_shared: false });
        if (result.error) {
          setError(result.error);
          return;
        }
        if (result.data) {
          setPersonas(result.data.personas);
        }
      } catch (err) {
        setError((err as Error).message);
      } finally {
        setLoading(false);
      }
    }

    fetchPersonas();
  }, [user, authLoading, router]);

  const handleDelete = async (personaId: string) => {
    setDeletingId(personaId);
    try {
      const result = await deletePersona(personaId);
      if (result.error) {
        setError(result.error);
        return;
      }
      setPersonas((prev) => prev.filter((p) => p.id !== personaId));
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
              {t("personas.title")}
            </h1>
            <p className="text-sm text-gray-500">
              {t("personas.subtitle")}
            </p>
          </div>
        </div>
        <Link href="/dashboard/personas/new">
          <Button>
            <Plus className="mr-2 h-4 w-4" />
            {t("personas.newPersona")}
          </Button>
        </Link>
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
              <CardTitle>{t("personas.deletePersona")}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-gray-600 dark:text-gray-400">
                {t("personas.deleteConfirm")}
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
                      {t("personas.deleting")}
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

      {/* Personas List */}
      {personas.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <User className="mx-auto h-12 w-12 text-gray-300 dark:text-gray-700" />
            <p className="mt-4 text-gray-500 dark:text-gray-400">
              {t("personas.noPersonasYet")}
            </p>
            <Link href="/dashboard/personas/new">
              <Button className="mt-4">
                <Plus className="mr-2 h-4 w-4" />
                {t("personas.createFirst")}
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {personas.map((persona) => {
            const localized = getLocalizedPersona(persona, locale);
            return (
            <Card key={persona.id} className="relative overflow-hidden">
              {/* Cover Image */}
              {persona.image_url ? (
                <div className="h-32 w-full overflow-hidden">
                  <img
                    src={persona.image_url}
                    alt={localized.name}
                    className="h-full w-full object-cover"
                  />
                </div>
              ) : (
                <div className="h-32 w-full bg-gradient-to-br from-purple-100 to-pink-100 dark:from-purple-900/30 dark:to-pink-900/30 flex items-center justify-center">
                  <span className="text-6xl opacity-50">{persona.icon || "✨"}</span>
                </div>
              )}
              <CardContent className="p-6">
                <div className="flex items-start gap-4">
                  <div className="text-4xl">{persona.icon || "✨"}</div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 dark:text-white truncate">
                      {localized.name}
                    </h3>
                    <p className="mt-1 text-sm text-gray-500 dark:text-gray-400 line-clamp-2">
                      {localized.description || persona.prompt.slice(0, 100)}
                    </p>
                  </div>
                </div>

                {/* Tags */}
                {localized.tags && localized.tags.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1">
                    {localized.tags.slice(0, 3).map((tag, index) => (
                      <Badge key={index} variant="secondary" className="text-xs">
                        {tag}
                      </Badge>
                    ))}
                    {localized.tags.length > 3 && (
                      <Badge variant="secondary" className="text-xs">
                        +{localized.tags.length - 3}
                      </Badge>
                    )}
                  </div>
                )}

                {/* Status */}
                <div className="mt-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {persona.is_shared && (
                      <Badge variant="secondary" className="text-xs">
                        <Share2 className="mr-1 h-3 w-3" />
                        {t("personas.shared")}
                      </Badge>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Link href={`/dashboard/personas/${persona.id}/edit`}>
                      <Button variant="ghost" size="sm">
                        <Edit className="h-4 w-4" />
                      </Button>
                    </Link>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setShowDeleteConfirm(persona.id)}
                      className="text-red-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
