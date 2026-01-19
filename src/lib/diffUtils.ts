export interface DiffLine {
  type: 'unchanged' | 'added' | 'removed' | 'modified';
  lineNumber: number;
  content: string;
  correspondingLine?: number;
}

export interface DiffResult {
  left: DiffLine[];
  right: DiffLine[];
}

// Simple line-by-line diff algorithm
export function computeDiff(original: string, translated: string): DiffResult {
  const originalLines = original.split('\n');
  const translatedLines = translated.split('\n');
  
  const left: DiffLine[] = [];
  const right: DiffLine[] = [];
  
  // Use Longest Common Subsequence approach for better diff
  const lcs = computeLCS(originalLines, translatedLines);
  
  let origIdx = 0;
  let transIdx = 0;
  let lcsIdx = 0;
  
  while (origIdx < originalLines.length || transIdx < translatedLines.length) {
    if (lcsIdx < lcs.length && 
        origIdx < originalLines.length && 
        originalLines[origIdx] === lcs[lcsIdx]) {
      // Line is in LCS - it's unchanged or has a match
      if (transIdx < translatedLines.length && translatedLines[transIdx] === lcs[lcsIdx]) {
        // Both match - unchanged
        left.push({
          type: 'unchanged',
          lineNumber: origIdx + 1,
          content: originalLines[origIdx],
          correspondingLine: transIdx + 1
        });
        right.push({
          type: 'unchanged',
          lineNumber: transIdx + 1,
          content: translatedLines[transIdx],
          correspondingLine: origIdx + 1
        });
        origIdx++;
        transIdx++;
        lcsIdx++;
      } else {
        // Translated has extra lines before this LCS match
        right.push({
          type: 'added',
          lineNumber: transIdx + 1,
          content: translatedLines[transIdx]
        });
        left.push({
          type: 'unchanged',
          lineNumber: -1,
          content: ''
        });
        transIdx++;
      }
    } else if (origIdx < originalLines.length && 
               (lcsIdx >= lcs.length || originalLines[origIdx] !== lcs[lcsIdx])) {
      // Original has lines not in LCS - removed
      left.push({
        type: 'removed',
        lineNumber: origIdx + 1,
        content: originalLines[origIdx]
      });
      right.push({
        type: 'unchanged',
        lineNumber: -1,
        content: ''
      });
      origIdx++;
    } else if (transIdx < translatedLines.length) {
      // Translated has extra lines
      right.push({
        type: 'added',
        lineNumber: transIdx + 1,
        content: translatedLines[transIdx]
      });
      left.push({
        type: 'unchanged',
        lineNumber: -1,
        content: ''
      });
      transIdx++;
    } else {
      break;
    }
  }
  
  return { left, right };
}

function computeLCS(a: string[], b: string[]): string[] {
  const m = a.length;
  const n = b.length;
  
  // Create DP table
  const dp: number[][] = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0));
  
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }
  
  // Backtrack to find LCS
  const lcs: string[] = [];
  let i = m, j = n;
  while (i > 0 && j > 0) {
    if (a[i - 1] === b[j - 1]) {
      lcs.unshift(a[i - 1]);
      i--;
      j--;
    } else if (dp[i - 1][j] > dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }
  
  return lcs;
}

// Highlight word-level differences within a line
export function highlightWordDiff(original: string, modified: string): { original: string; modified: string } {
  const origWords = original.split(/(\s+)/);
  const modWords = modified.split(/(\s+)/);
  
  let origHighlighted = '';
  let modHighlighted = '';
  
  const wordLcs = computeLCS(origWords, modWords);
  
  let origIdx = 0;
  let modIdx = 0;
  let lcsIdx = 0;
  
  while (origIdx < origWords.length || modIdx < modWords.length) {
    if (lcsIdx < wordLcs.length && origIdx < origWords.length && origWords[origIdx] === wordLcs[lcsIdx]) {
      if (modIdx < modWords.length && modWords[modIdx] === wordLcs[lcsIdx]) {
        origHighlighted += origWords[origIdx];
        modHighlighted += modWords[modIdx];
        origIdx++;
        modIdx++;
        lcsIdx++;
      } else if (modIdx < modWords.length) {
        modHighlighted += `<mark class="diff-word-added">${escapeHtml(modWords[modIdx])}</mark>`;
        modIdx++;
      }
    } else if (origIdx < origWords.length && (lcsIdx >= wordLcs.length || origWords[origIdx] !== wordLcs[lcsIdx])) {
      origHighlighted += `<mark class="diff-word-removed">${escapeHtml(origWords[origIdx])}</mark>`;
      origIdx++;
    } else if (modIdx < modWords.length) {
      modHighlighted += `<mark class="diff-word-added">${escapeHtml(modWords[modIdx])}</mark>`;
      modIdx++;
    } else {
      break;
    }
  }
  
  return { original: origHighlighted, modified: modHighlighted };
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}
