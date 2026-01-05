"use client";

import { useState, useEffect, Suspense } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { useTranslation } from "@/contexts/LanguageContext";
import { ChevronRight, FileText, Menu, X } from "lucide-react";

// Document configuration with display names
const DOCS = [
  { id: "features", name: "产品功能", nameEn: "Product Features" },
  { id: "dolphone-agent-intro", name: "Dolphone Agent 介绍", nameEn: "Dolphone Agent Intro" },
  { id: "acp-architecture", name: "ACP 架构设计", nameEn: "ACP Architecture" },
  { id: "linear-pipeline-architecture", name: "Linear Pipeline 架构", nameEn: "Linear Pipeline" },
  { id: "plan-execute-architecture", name: "Plan-Execute 架构", nameEn: "Plan-Execute" },
];

// Custom markdown parser
function parseMarkdown(markdown: string): string {
  let html = markdown;

  // Normalize line endings
  html = html.replace(/\r\n/g, '\n');

  // Store code blocks temporarily to prevent them from being processed
  const codeBlocks: string[] = [];
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, _lang, code) => {
    const cleanedCode = code
      .split('\n')
      .map((line: string) => line.trimEnd())
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    const index = codeBlocks.length;
    codeBlocks.push(`<pre class="bg-gray-100 dark:bg-gray-800 rounded-lg p-4 overflow-x-auto text-sm font-mono my-4 whitespace-pre border border-gray-200 dark:border-gray-700"><code>${cleanedCode}</code></pre>`);
    return `__CODE_BLOCK_${index}__`;
  });

  // Escape HTML (after code blocks are extracted)
  html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // Blockquotes - must be before other processing
  html = html.replace(/^&gt; (.+)$/gm, '<blockquote class="border-l-4 border-blue-500 bg-blue-50 dark:bg-blue-950/30 pl-4 pr-4 py-3 my-4 rounded-r-lg text-gray-700 dark:text-gray-300">$1</blockquote>');

  // Tables - improved regex to match markdown tables
  html = html.replace(/^\|(.+)\|\s*\n\|[\s:|-]+\|\s*\n((?:\|.+\|\s*\n?)+)/gm, (match) => {
    const lines = match.trim().split('\n');
    if (lines.length < 3) return match;

    // Parse alignment from separator row
    const separatorCells = lines[1].split('|').map(cell => cell.trim()).filter(Boolean);
    const alignments = separatorCells.map(cell => {
      if (cell.startsWith(':') && cell.endsWith(':')) return 'center';
      if (cell.endsWith(':')) return 'right';
      return 'left';
    });

    // Parse header row
    const headerCells = lines[0].split('|').map(cell => cell.trim()).filter(Boolean);
    const headerRow = headerCells.map((cell, i) =>
      `<th class="text-${alignments[i] || 'left'} py-3 px-4 border-b-2 border-gray-300 dark:border-gray-600 text-sm font-semibold bg-gray-100 dark:bg-gray-800 text-gray-800 dark:text-gray-200">${cell}</th>`
    ).join('');

    // Parse body rows (skip header and separator)
    const bodyRows = lines.slice(2).map((row, rowIndex) => {
      const cells = row.split('|').map(cell => cell.trim()).filter(Boolean);
      const bgClass = rowIndex % 2 === 0 ? 'bg-white dark:bg-gray-900' : 'bg-gray-50 dark:bg-gray-800/50';
      return `<tr class="${bgClass} hover:bg-blue-50 dark:hover:bg-blue-900/20 transition-colors">${cells.map((cell, i) =>
        `<td class="text-${alignments[i] || 'left'} py-3 px-4 border-b border-gray-200 dark:border-gray-700 text-sm text-gray-700 dark:text-gray-300">${cell}</td>`
      ).join('')}</tr>`;
    }).join('');

    return `<div class="overflow-x-auto my-6"><table class="w-full border-collapse border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden"><thead><tr>${headerRow}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
  });

  // Inline code (after tables so backticks in tables are handled)
  html = html.replace(/`([^`]+)`/g, '<code class="bg-purple-100 dark:bg-purple-900/50 px-1.5 py-0.5 rounded text-purple-800 dark:text-purple-200 text-sm font-mono">$1</code>');

  // Headers - add IDs for anchor links
  html = html.replace(/^#### (.+)$/gm, (_, title) => {
    const id = title.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-').replace(/^-|-$/g, '');
    return `<h4 id="${id}" class="font-semibold text-gray-800 dark:text-gray-200 mt-6 mb-3 text-base">${title}</h4>`;
  });
  html = html.replace(/^### (.+)$/gm, (_, title) => {
    const id = title.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-').replace(/^-|-$/g, '');
    return `<h3 id="${id}" class="font-semibold text-gray-800 dark:text-gray-200 mt-8 mb-4 text-lg border-b border-gray-200 dark:border-gray-700 pb-2">${title}</h3>`;
  });
  html = html.replace(/^## (.+)$/gm, (_, title) => {
    const id = title.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-').replace(/^-|-$/g, '');
    return `<h2 id="${id}" class="font-bold text-gray-900 dark:text-gray-100 mt-10 mb-5 text-xl">${title}</h2>`;
  });
  html = html.replace(/^# (.+)$/gm, (_, title) => {
    const id = title.toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]+/g, '-').replace(/^-|-$/g, '');
    return `<h1 id="${id}" class="font-bold text-gray-900 dark:text-gray-100 text-3xl mb-6">${title}</h1>`;
  });

  // Horizontal rules
  html = html.replace(/^---$/gm, '<hr class="my-8 border-gray-200 dark:border-gray-700" />');

  // Bold
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-gray-900 dark:text-gray-100">$1</strong>');

  // Italic
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // Unordered lists
  html = html.replace(/^- (.+)$/gm, '<li class="ml-4 list-disc text-gray-700 dark:text-gray-300">$1</li>');
  html = html.replace(/((?:<li[^>]*>.*<\/li>\n?)+)/g, '<ul class="list-inside space-y-2 my-4 pl-2">$1</ul>');

  // Numbered lists
  html = html.replace(/^\d+\. (.+)$/gm, '<li class="ml-4 list-decimal text-gray-700 dark:text-gray-300">$1</li>');

  // Paragraphs (lines that aren't already HTML and not empty)
  html = html.replace(/^(?!<[^>]+>|__CODE_BLOCK_|\s*$)(.+)$/gm, '<p class="text-gray-600 dark:text-gray-400 my-3 leading-relaxed">$1</p>');

  // Clean up empty paragraphs and extra whitespace
  html = html.replace(/<p[^>]*>\s*<\/p>/g, '');
  html = html.replace(/\n{3,}/g, '\n\n');

  // Restore code blocks
  codeBlocks.forEach((block, index) => {
    html = html.replace(`__CODE_BLOCK_${index}__`, block);
  });

  return html;
}

function FeaturesContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t } = useTranslation();
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const currentDoc = searchParams.get("doc") || "features";

  useEffect(() => {
    setLoading(true);
    fetch(`/docs/${currentDoc}.md`)
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load");
        return res.text();
      })
      .then((text) => {
        setContent(text);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load documentation:", err);
        setContent("# Error\n\nFailed to load documentation.");
        setLoading(false);
      });
  }, [currentDoc]);

  const handleDocChange = (docId: string) => {
    router.push(`/features?doc=${docId}`);
    setSidebarOpen(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <Header />

      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Mobile sidebar toggle */}
        <div className="lg:hidden mb-4">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {sidebarOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            <span>{t("features.documentationMenu")}</span>
          </button>
        </div>

        <div className="flex flex-col lg:flex-row gap-8">
          {/* Sidebar */}
          <aside className={`lg:w-64 lg:flex-shrink-0 ${sidebarOpen ? 'block' : 'hidden lg:block'}`}>
            <nav className="sticky top-24 bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-4">
              <h2 className="font-semibold text-gray-900 dark:text-white mb-4 px-2">{t("features.documentation")}</h2>
              <ul className="space-y-1">
                {DOCS.map((doc) => (
                  <li key={doc.id}>
                    <button
                      onClick={() => handleDocChange(doc.id)}
                      className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-left transition-colors ${
                        currentDoc === doc.id
                          ? "bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 font-medium"
                          : "text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-900 dark:hover:text-white"
                      }`}
                    >
                      <FileText className="h-4 w-4 flex-shrink-0" />
                      <span className="truncate">{doc.name}</span>
                      {currentDoc === doc.id && (
                        <ChevronRight className="h-4 w-4 ml-auto flex-shrink-0" />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          {/* Main content */}
          <main className="flex-1 min-w-0">
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 md:p-8 lg:p-10">
              {loading ? (
                <div className="animate-pulse space-y-4">
                  <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-2/3"></div>
                  <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
                  <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded mt-8"></div>
                  <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
                  <div className="h-24 bg-gray-200 dark:bg-gray-700 rounded"></div>
                </div>
              ) : (
                <article
                  className="max-w-none prose-table:my-0"
                  dangerouslySetInnerHTML={{ __html: parseMarkdown(content) }}
                />
              )}
            </div>
          </main>
        </div>
      </div>

      <Footer />
    </div>
  );
}

export default function FeaturesPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 dark:bg-gray-950 flex items-center justify-center">
        <div className="animate-pulse text-gray-500">Loading...</div>
      </div>
    }>
      <FeaturesContent />
    </Suspense>
  );
}
