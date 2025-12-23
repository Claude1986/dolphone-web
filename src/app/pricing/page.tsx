"use client";

import { useState, useEffect } from "react";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";

// Custom markdown parser for pricing documentation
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

  // Headers
  html = html.replace(/^#### (.+)$/gm, '<h4 class="font-semibold text-gray-800 dark:text-gray-200 mt-6 mb-3 text-base">$1</h4>');
  html = html.replace(/^### (.+)$/gm, '<h3 class="font-semibold text-gray-800 dark:text-gray-200 mt-8 mb-4 text-lg border-b border-gray-200 dark:border-gray-700 pb-2">$1</h3>');
  html = html.replace(/^## (.+)$/gm, '<h2 class="font-bold text-gray-900 dark:text-gray-100 mt-10 mb-5 text-xl">$1</h2>');
  html = html.replace(/^# (.+)$/gm, '<h1 class="font-bold text-gray-900 dark:text-gray-100 text-3xl mb-6 text-center">$1</h1>');

  // Horizontal rules
  html = html.replace(/^---$/gm, '<hr class="my-8 border-gray-200 dark:border-gray-700" />');

  // Bold
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-semibold text-gray-900 dark:text-gray-100">$1</strong>');

  // Italic
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // Unordered lists
  html = html.replace(/^- (.+)$/gm, '<li class="ml-4 list-disc text-gray-700 dark:text-gray-300">$1</li>');
  html = html.replace(/((?:<li[^>]*>.*<\/li>\n?)+)/g, '<ul class="list-inside space-y-2 my-4 pl-2">$1</ul>');

  // Q&A format (bold question followed by answer)
  html = html.replace(/^<strong[^>]*>Q: ([^<]+)<\/strong>$/gm, '<p class="font-semibold text-gray-900 dark:text-gray-100 mt-4 mb-1">Q: $1</p>');
  html = html.replace(/^A: (.+)$/gm, '<p class="text-gray-600 dark:text-gray-400 mb-4 pl-4">$1</p>');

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

export default function PricingPage() {
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/docs/pricing.md")
      .then((res) => res.text())
      .then((text) => {
        setContent(text);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Failed to load pricing:", err);
        setLoading(false);
      });
  }, []);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <Header />

      <main className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="bg-white dark:bg-gray-900 rounded-2xl shadow-sm border border-gray-200 dark:border-gray-800 p-8 md:p-12">
          {loading ? (
            <div className="animate-pulse space-y-4">
              <div className="h-8 bg-gray-200 dark:bg-gray-700 rounded w-1/3 mx-auto"></div>
              <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-2/3 mx-auto"></div>
              <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded mt-8"></div>
              <div className="h-32 bg-gray-200 dark:bg-gray-700 rounded"></div>
            </div>
          ) : (
            <div
              className="max-w-none"
              dangerouslySetInnerHTML={{ __html: parseMarkdown(content) }}
            />
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
}
