"use client";

import { useState, useEffect, useCallback } from "react";
import { Copy, Check } from "lucide-react";

// Simple markdown parser for our documentation
function parseMarkdown(markdown: string): string {
  let html = markdown;

  // Normalize line endings
  html = html.replace(/\r\n/g, '\n');

  // Store code blocks temporarily to prevent them from being processed
  const codeBlocks: string[] = [];
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (_, lang, code) => {
    // Clean up code block: remove extra blank lines but preserve structure
    const cleanedCode = code
      .split('\n')
      .map((line: string) => line.trimEnd())  // Remove trailing spaces
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')  // Reduce multiple blank lines to max 2
      .trim();
    const index = codeBlocks.length;
    codeBlocks.push(`<pre class="bg-gray-100 dark:bg-gray-900 rounded p-3 overflow-x-auto text-xs font-mono my-2 whitespace-pre"><code>${cleanedCode}</code></pre>`);
    return `__CODE_BLOCK_${index}__`;
  });

  // Escape HTML (after code blocks are extracted)
  html = html.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // Tables - improved regex to match markdown tables
  html = html.replace(/^\|(.+)\|\s*\n\|[\s:|-]+\|\s*\n((?:\|.+\|\s*\n?)+)/gm, (match) => {
    const lines = match.trim().split('\n');
    if (lines.length < 3) return match;

    // Parse header row
    const headerCells = lines[0].split('|').map(cell => cell.trim()).filter(Boolean);
    const headerRow = headerCells.map(cell =>
      `<th class="text-left py-2 px-3 border-b-2 border-gray-300 dark:border-gray-600 text-xs font-semibold bg-gray-50 dark:bg-gray-800">${cell}</th>`
    ).join('');

    // Parse body rows (skip header and separator)
    const bodyRows = lines.slice(2).map(row => {
      const cells = row.split('|').map(cell => cell.trim()).filter(Boolean);
      return `<tr class="hover:bg-gray-50 dark:hover:bg-gray-800/50">${cells.map(cell =>
        `<td class="py-2 px-3 border-b border-gray-200 dark:border-gray-700 text-xs">${cell}</td>`
      ).join('')}</tr>`;
    }).join('');

    return `<div class="overflow-x-auto my-4"><table class="w-full border-collapse border border-gray-200 dark:border-gray-700 rounded-lg"><thead><tr>${headerRow}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
  });

  // Inline code (after tables so backticks in tables are handled)
  html = html.replace(/`([^`]+)`/g, '<code class="bg-purple-100 dark:bg-purple-800 px-1.5 py-0.5 rounded text-purple-800 dark:text-purple-200 text-xs">$1</code>');

  // Headers
  html = html.replace(/^### (.+)$/gm, '<h4 class="font-semibold text-gray-800 dark:text-gray-200 mt-4 mb-2 text-sm">$1</h4>');
  html = html.replace(/^## (.+)$/gm, '<h3 class="font-semibold text-gray-800 dark:text-gray-200 mt-6 mb-3 text-base border-b border-gray-200 dark:border-gray-700 pb-2">$1</h3>');
  html = html.replace(/^# (.+)$/gm, '<h2 class="font-bold text-gray-900 dark:text-gray-100 text-lg mb-4">$1</h2>');

  // Horizontal rules
  html = html.replace(/^---$/gm, '<hr class="my-4 border-gray-200 dark:border-gray-700" />');

  // Bold
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold">$1</strong>');

  // Unordered lists
  html = html.replace(/^- (.+)$/gm, '<li class="ml-4 text-xs list-disc">$1</li>');
  html = html.replace(/((?:<li[^>]*>.*<\/li>\n?)+)/g, '<ul class="list-inside space-y-1 my-2 pl-2">$1</ul>');

  // Numbered lists with bold
  html = html.replace(/^\d+\. \*\*([^*]+)\*\*[：:](.+)$/gm, '<li class="ml-4 text-xs"><strong>$1</strong>：$2</li>');

  // Paragraphs (lines that aren't already HTML and not empty)
  html = html.replace(/^(?!<[^>]+>|__CODE_BLOCK_|\s*$)(.+)$/gm, '<p class="text-xs text-gray-600 dark:text-gray-400 my-2">$1</p>');

  // Clean up empty paragraphs and extra whitespace
  html = html.replace(/<p[^>]*>\s*<\/p>/g, '');
  html = html.replace(/\n{3,}/g, '\n\n');

  // Restore code blocks
  codeBlocks.forEach((block, index) => {
    html = html.replace(`__CODE_BLOCK_${index}__`, block);
  });

  return html;
}

export function LinearPipelineDocumentation() {
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    async function loadMarkdown() {
      try {
        // Fetch the markdown file from public folder
        const response = await fetch("/docs/linear-pipeline-architecture.md");
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        const text = await response.text();
        setContent(text);
      } catch (err) {
        console.error("Failed to load Linear Pipeline documentation:", err);
        setError("Failed to load documentation");
      } finally {
        setLoading(false);
      }
    }
    loadMarkdown();
  }, []);

  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Failed to copy:", err);
    }
  }, [content]);

  if (loading) {
    return (
      <div className="animate-pulse space-y-2">
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-3/4"></div>
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-1/2"></div>
        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-red-500 text-sm">{error}</div>
    );
  }

  return (
    <div className="relative">
      {/* Copy button */}
      <button
        onClick={handleCopy}
        className="absolute top-0 right-0 p-1.5 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-100 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700 transition-colors"
        title={copied ? "已复制!" : "复制 Markdown"}
      >
        {copied ? (
          <Check className="w-4 h-4 text-green-500" />
        ) : (
          <Copy className="w-4 h-4" />
        )}
      </button>
      {/* Content */}
      <div
        className="prose prose-sm dark:prose-invert max-w-none pr-8"
        dangerouslySetInnerHTML={{ __html: parseMarkdown(content) }}
      />
    </div>
  );
}

export default LinearPipelineDocumentation;
