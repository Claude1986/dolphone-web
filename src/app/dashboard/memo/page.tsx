"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { useTranslation } from "@/contexts/LanguageContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  ArrowLeft,
  Copy,
  Check,
  Edit3,
  Save,
  X,
  Plus,
  Trash2,
  StickyNote,
} from "lucide-react";
import Link from "next/link";

// Voice memo persona IDs
const VOICE_MEMO_PERSONA_IDS = [
  "a743776e-911e-4102-8a81-8d8461f027af",
  "fff30112-a4eb-428a-91d3-bc16bbb4e979",
  "cbe74aa1-36d6-4612-b911-95e0aeb75305",
  "e6b1089c-378e-4f07-b331-5c319fc679af",
];

interface VoiceMemo {
  tag: string;
  title: string;
  content: string[];
}

function MemoContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading } = useAuth();
  const { t } = useTranslation();

  const [memo, setMemo] = useState<VoiceMemo | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editContent, setEditContent] = useState<string[]>([]);
  const [copiedTitle, setCopiedTitle] = useState(false);
  const [copiedContent, setCopiedContent] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);

  // Load memo data from sessionStorage
  useEffect(() => {
    const memoData = sessionStorage.getItem("voiceMemoData");
    if (memoData) {
      try {
        const parsed = JSON.parse(memoData);
        setMemo(parsed);
        setEditTitle(parsed.title || "");
        setEditContent(parsed.content || []);
        // Clear sessionStorage after loading
        sessionStorage.removeItem("voiceMemoData");
      } catch (err) {
        console.error("Failed to parse memo data:", err);
      }
    }
  }, []);

  // Copy to clipboard helper
  const copyToClipboard = async (text: string, type: "title" | "content" | "all") => {
    try {
      await navigator.clipboard.writeText(text);
      if (type === "title") {
        setCopiedTitle(true);
        setTimeout(() => setCopiedTitle(false), 2000);
      } else if (type === "content") {
        setCopiedContent(true);
        setTimeout(() => setCopiedContent(false), 2000);
      } else {
        setCopiedAll(true);
        setTimeout(() => setCopiedAll(false), 2000);
      }
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  };

  // Start editing
  const handleStartEdit = () => {
    if (memo) {
      setEditTitle(memo.title);
      setEditContent([...memo.content]);
      setIsEditing(true);
    }
  };

  // Save edits
  const handleSaveEdit = () => {
    if (memo) {
      setMemo({
        ...memo,
        title: editTitle,
        content: editContent.filter((item) => item.trim() !== ""),
      });
      setIsEditing(false);
    }
  };

  // Cancel editing
  const handleCancelEdit = () => {
    if (memo) {
      setEditTitle(memo.title);
      setEditContent([...memo.content]);
    }
    setIsEditing(false);
  };

  // Add new content item
  const handleAddItem = () => {
    setEditContent([...editContent, ""]);
  };

  // Remove content item
  const handleRemoveItem = (index: number) => {
    setEditContent(editContent.filter((_, i) => i !== index));
  };

  // Update content item
  const handleUpdateItem = (index: number, value: string) => {
    const newContent = [...editContent];
    newContent[index] = value;
    setEditContent(newContent);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
        <div className="text-gray-400">{t("common.loading")}</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center">
          <p className="text-gray-600 dark:text-gray-300 mb-4">{t("common.pleaseLogin")}</p>
          <Link href="/login" className="text-blue-600 hover:text-blue-500">
            {t("common.goToLogin")}
          </Link>
        </div>
      </div>
    );
  }

  if (!memo) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center p-4">
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl p-8 text-center max-w-md">
          <StickyNote className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <p className="text-gray-600 dark:text-gray-300 mb-4">{t("memo.noData")}</p>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-500"
          >
            <ArrowLeft className="w-4 h-4" />
            {t("memo.backToDashboard")}
          </Link>
        </div>
      </div>
    );
  }

  const contentText = memo.content.map((item) => `• ${item}`).join("\n");
  const allText = `${memo.title}\n\n${contentText}`;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 p-4 md:p-8">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            {t("memo.backToDashboard")}
          </Link>
          <div className="flex items-center gap-2">
            {!isEditing ? (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleStartEdit}
                  className="gap-2"
                >
                  <Edit3 className="w-4 h-4" />
                  {t("memo.edit")}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => copyToClipboard(allText, "all")}
                  className="gap-2"
                >
                  {copiedAll ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                  {copiedAll ? t("memo.copied") : t("memo.copyAll")}
                </Button>
              </>
            ) : (
              <>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleCancelEdit}
                  className="gap-2"
                >
                  <X className="w-4 h-4" />
                  {t("memo.cancel")}
                </Button>
                <Button
                  size="sm"
                  onClick={handleSaveEdit}
                  className="gap-2 bg-blue-600 hover:bg-blue-700"
                >
                  <Save className="w-4 h-4" />
                  {t("memo.save")}
                </Button>
              </>
            )}
          </div>
        </div>

        {/* Memo Card */}
        <Card className="border-amber-200 dark:border-amber-800 bg-gradient-to-br from-amber-50 to-yellow-50 dark:from-amber-950/30 dark:to-yellow-950/30">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2 text-amber-600 dark:text-amber-400 text-sm font-medium mb-2">
              <StickyNote className="w-4 h-4" />
              {t("memo.voiceMemo")}
            </div>
            {isEditing ? (
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="text-2xl font-bold bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 w-full focus:outline-none focus:ring-2 focus:ring-amber-500"
                placeholder={t("memo.titlePlaceholder")}
              />
            ) : (
              <div className="flex items-start justify-between gap-2">
                <CardTitle className="text-2xl text-gray-900 dark:text-gray-100">
                  {memo.title}
                </CardTitle>
                <button
                  onClick={() => copyToClipboard(memo.title, "title")}
                  className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-white/50 dark:hover:bg-gray-800/50 transition-colors shrink-0"
                  title={t("memo.copyTitle")}
                >
                  {copiedTitle ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            )}
          </CardHeader>
          <CardContent className="pt-4">
            {isEditing ? (
              <div className="space-y-3">
                {editContent.map((item, index) => (
                  <div key={index} className="flex items-center gap-2">
                    <span className="text-amber-600 dark:text-amber-400 font-bold">•</span>
                    <input
                      type="text"
                      value={item}
                      onChange={(e) => handleUpdateItem(index, e.target.value)}
                      className="flex-1 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-amber-500"
                      placeholder={t("memo.itemPlaceholder")}
                    />
                    <button
                      onClick={() => handleRemoveItem(index)}
                      className="p-2 text-red-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-colors"
                      title={t("memo.removeItem")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={handleAddItem}
                  className="flex items-center gap-2 text-amber-600 dark:text-amber-400 hover:text-amber-700 dark:hover:text-amber-300 text-sm font-medium py-2"
                >
                  <Plus className="w-4 h-4" />
                  {t("memo.addItem")}
                </button>
              </div>
            ) : (
              <div className="relative">
                <ul className="space-y-2">
                  {memo.content.map((item, index) => (
                    <li
                      key={index}
                      className="flex items-start gap-3 text-gray-700 dark:text-gray-300"
                    >
                      <span className="text-amber-600 dark:text-amber-400 font-bold mt-0.5">•</span>
                      <span className="flex-1">{item}</span>
                    </li>
                  ))}
                </ul>
                <button
                  onClick={() => copyToClipboard(contentText, "content")}
                  className="absolute top-0 right-0 p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 rounded-lg hover:bg-white/50 dark:hover:bg-gray-800/50 transition-colors"
                  title={t("memo.copyContent")}
                >
                  {copiedContent ? (
                    <Check className="w-4 h-4 text-green-500" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <div className="flex flex-wrap gap-3 justify-center">
          <Link href="/conversation/start">
            <Button variant="outline" className="gap-2">
              <StickyNote className="w-4 h-4" />
              {t("memo.newMemo")}
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function MemoPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
          <div className="text-gray-400">Loading...</div>
        </div>
      }
    >
      <MemoContent />
    </Suspense>
  );
}

// Export persona IDs for use in other components
export { VOICE_MEMO_PERSONA_IDS };
