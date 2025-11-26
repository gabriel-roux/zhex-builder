/**
 * Utility functions for cleaning AI-generated code content
 */

/**
 * Remove markdown code fences from AI-generated content
 * Handles various formats: ```typescript, ```javascript, ```json, ```, etc.
 */
export function cleanMarkdownFences(content: string): string {
  if (!content || typeof content !== 'string') {
    return content;
  }

  let cleaned = content.trim();

  // Remove opening markdown fences (```typescript, ```javascript, ```json, ```ts, ```js, etc.)
  // Matches: ```typescript, ```javascript, ```json, ```ts, ```js, ```, etc.
  // Also handles cases with filename: ```typescript filename.ts
  cleaned = cleaned.replace(/^```[\w]*\s*[\w\.\/-]*\n?/gm, '');

  // Remove closing markdown fences (```)
  cleaned = cleaned.replace(/```\n?$/gm, '');
  cleaned = cleaned.replace(/\n?```$/gm, '');

  // Remove any remaining markdown fences in the middle (shouldn't happen, but just in case)
  cleaned = cleaned.replace(/```[\w]*\s*[\w\.\/-]*\n?/g, '');
  cleaned = cleaned.replace(/\n?```/g, '');

  // Clean up any extra whitespace at the beginning/end
  cleaned = cleaned.trim();

  return cleaned;
}

