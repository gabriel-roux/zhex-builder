/* eslint-disable prettier/prettier */

/**
 * Diff Applier
 * Applies unified diff patches to file content
 */
export class DiffApplier {
  /**
   * Apply unified diff to file content
   */
  static applyDiff(originalContent: string, diff: string): string {
    const lines = originalContent.split('\n');
    const diffLines = diff.split('\n');
    const result: string[] = [];
    let originalIndex = 0;

    for (let i = 0; i < diffLines.length; i++) {
      const line = diffLines[i];

      // Skip diff header lines
      if (line.startsWith('---') || line.startsWith('+++') || line.startsWith('@@')) {
        continue;
      }

      // Remove line (starts with -)
      if (line.startsWith('-')) {
        // Skip this line from original
        if (originalIndex < lines.length) {
          originalIndex++;
        }
        continue;
      }

      // Add line (starts with +)
      if (line.startsWith('+')) {
        result.push(line.substring(1));
        continue;
      }

      // Context line (starts with space or no prefix)
      if (line.startsWith(' ') || (!line.startsWith('-') && !line.startsWith('+'))) {
        // Keep original line
        if (originalIndex < lines.length) {
          result.push(lines[originalIndex]);
          originalIndex++;
        }
        continue;
      }

      // Regular line (no diff marker)
      if (originalIndex < lines.length) {
        result.push(lines[originalIndex]);
        originalIndex++;
      }
    }

    // Add remaining original lines
    while (originalIndex < lines.length) {
      result.push(lines[originalIndex]);
      originalIndex++;
    }

    return result.join('\n');
  }

  /**
   * Check if diff is in unified format
   */
  static isUnifiedDiff(diff: string): boolean {
    return diff.includes('---') && diff.includes('+++');
  }

  /**
   * Extract file path from diff header
   */
  static extractFilePath(diff: string): string | null {
    const match = diff.match(/^\+\+\+ (.+)$/m);
    return match ? match[1] : null;
  }
}

