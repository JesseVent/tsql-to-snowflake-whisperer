import { useState, useCallback, useRef, useEffect, useMemo } from "react";
import { cn } from "@/lib/utils";
import { highlightSql } from "@/lib/sqlSyntaxHighlighter";
import { ScrollArea } from "@/components/ui/scroll-area";

interface TableInfo {
  name: string;
  columns: { name: string; type: string }[];
}

interface SqlEditorProps {
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  language?: "tsql" | "snowflake" | "duckdb";
  className?: string;
  label?: string;
  tables?: TableInfo[];
}

interface Suggestion {
  text: string;
  type: 'table' | 'column' | 'keyword' | 'function';
  tableName?: string;
}

const SQL_KEYWORDS = [
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'LIKE', 'BETWEEN',
  'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS', 'ON',
  'GROUP BY', 'ORDER BY', 'HAVING', 'LIMIT', 'OFFSET', 'DISTINCT',
  'AS', 'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'NULL', 'IS',
  'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE',
  'CREATE', 'TABLE', 'DROP', 'ALTER', 'ADD', 'COLUMN',
  'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'INDEX', 'UNIQUE',
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'NULLIF',
  'CAST', 'CONVERT', 'SUBSTRING', 'TRIM', 'UPPER', 'LOWER',
  'DATE', 'DATETIME', 'TIMESTAMP', 'INTEGER', 'VARCHAR', 'BOOLEAN', 'DECIMAL',
  'ASC', 'DESC', 'UNION', 'ALL', 'EXCEPT', 'INTERSECT',
  'EXISTS', 'ANY', 'SOME', 'WITH', 'RECURSIVE', 'OVER', 'PARTITION BY',
  'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'LAG', 'LEAD', 'FIRST_VALUE', 'LAST_VALUE',
];

const SQL_FUNCTIONS = [
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'COALESCE', 'NULLIF', 'IFNULL',
  'CAST', 'TRY_CAST', 'CONVERT', 'TYPEOF',
  'SUBSTRING', 'SUBSTR', 'LEFT', 'RIGHT', 'TRIM', 'LTRIM', 'RTRIM',
  'UPPER', 'LOWER', 'LENGTH', 'CONCAT', 'REPLACE', 'SPLIT_PART',
  'DATE', 'DATE_TRUNC', 'DATE_PART', 'EXTRACT', 'NOW', 'CURRENT_DATE', 'CURRENT_TIMESTAMP',
  'DATEADD', 'DATEDIFF', 'YEAR', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'SECOND',
  'ABS', 'ROUND', 'FLOOR', 'CEIL', 'CEILING', 'MOD', 'POWER', 'SQRT', 'LOG', 'EXP',
  'RANDOM', 'GREATEST', 'LEAST',
  'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'NTILE', 'LAG', 'LEAD', 'FIRST_VALUE', 'LAST_VALUE',
  'STRING_AGG', 'ARRAY_AGG', 'LIST', 'LISTAGG',
];

export function SqlEditor({
  value,
  onChange,
  placeholder = "Enter SQL here...",
  readOnly = false,
  language = "duckdb",
  className,
  label,
  tables = [],
}: SqlEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  const [showSuggestions, setShowSuggestions] = useState(false);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [cursorPosition, setCursorPosition] = useState({ top: 0, left: 0 });

  const lines = value.split("\n");
  const lineCount = Math.max(lines.length, 1);

  const highlightedCode = useMemo(() => {
    if (!value) return '';
    return highlightSql(value);
  }, [value]);

  // Build suggestions based on context
  const buildSuggestions = useCallback((text: string, cursorPos: number): Suggestion[] => {
    // Get the current word being typed
    const textBeforeCursor = text.substring(0, cursorPos);
    const words = textBeforeCursor.split(/[\s,()]+/);
    const currentWord = words[words.length - 1]?.toUpperCase() || '';
    
    if (currentWord.length < 1) return [];

    const results: Suggestion[] = [];
    const seen = new Set<string>();

    // Check context - are we after FROM, JOIN, etc.?
    const contextMatch = textBeforeCursor.match(/\b(FROM|JOIN|INTO|UPDATE|TABLE)\s+(\w*)$/i);
    const afterDot = textBeforeCursor.match(/(\w+)\.(\w*)$/i);

    if (afterDot) {
      // Column suggestions for specific table
      const tableName = afterDot[1];
      const columnPrefix = afterDot[2]?.toUpperCase() || '';
      const table = tables.find(t => t.name.toUpperCase() === tableName.toUpperCase());
      
      if (table) {
        table.columns.forEach(col => {
          if (col.name.toUpperCase().startsWith(columnPrefix) && !seen.has(col.name)) {
            seen.add(col.name);
            results.push({ text: col.name, type: 'column', tableName: table.name });
          }
        });
      }
    } else if (contextMatch) {
      // Table suggestions after FROM, JOIN, etc.
      const prefix = contextMatch[2]?.toUpperCase() || '';
      tables.forEach(table => {
        if (table.name.toUpperCase().startsWith(prefix) && !seen.has(table.name)) {
          seen.add(table.name);
          results.push({ text: table.name, type: 'table' });
        }
      });
    } else {
      // General suggestions
      // Add matching keywords
      SQL_KEYWORDS.forEach(kw => {
        if (kw.startsWith(currentWord) && !seen.has(kw)) {
          seen.add(kw);
          results.push({ text: kw, type: 'keyword' });
        }
      });

      // Add matching functions
      SQL_FUNCTIONS.forEach(fn => {
        if (fn.startsWith(currentWord) && !seen.has(fn)) {
          seen.add(fn);
          results.push({ text: fn + '()', type: 'function' });
        }
      });

      // Add matching tables
      tables.forEach(table => {
        if (table.name.toUpperCase().startsWith(currentWord) && !seen.has(table.name)) {
          seen.add(table.name);
          results.push({ text: table.name, type: 'table' });
        }
      });

      // Add matching columns from all tables
      tables.forEach(table => {
        table.columns.forEach(col => {
          if (col.name.toUpperCase().startsWith(currentWord) && !seen.has(col.name)) {
            seen.add(col.name);
            results.push({ text: col.name, type: 'column', tableName: table.name });
          }
        });
      });
    }

    return results.slice(0, 10);
  }, [tables]);

  const getCursorCoordinates = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return { top: 0, left: 0 };

    const style = getComputedStyle(textarea);
    const lineHeight = parseInt(style.lineHeight) || 24;
    const paddingTop = parseInt(style.paddingTop) || 16;
    const paddingLeft = parseInt(style.paddingLeft) || 16;

    const textBeforeCursor = value.substring(0, textarea.selectionStart);
    const linesBeforeCursor = textBeforeCursor.split('\n');
    const currentLineIndex = linesBeforeCursor.length - 1;
    const currentLineText = linesBeforeCursor[currentLineIndex] || '';

    // Approximate character width (monospace)
    const charWidth = 8.4;
    
    const top = paddingTop + (currentLineIndex * lineHeight) - textarea.scrollTop + lineHeight;
    const left = paddingLeft + (currentLineText.length * charWidth) - textarea.scrollLeft;

    return { top: Math.max(top, 0), left: Math.max(left, 0) };
  }, [value]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      const newValue = e.target.value;
      onChange?.(newValue);
      
      // Update suggestions
      const cursorPos = e.target.selectionStart;
      const newSuggestions = buildSuggestions(newValue, cursorPos);
      setSuggestions(newSuggestions);
      setShowSuggestions(newSuggestions.length > 0);
      setSelectedIndex(0);
      
      if (newSuggestions.length > 0) {
        setCursorPosition(getCursorCoordinates());
      }
    },
    [onChange, buildSuggestions, getCursorCoordinates]
  );

  const applySuggestion = useCallback((suggestion: Suggestion) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const cursorPos = textarea.selectionStart;
    const textBeforeCursor = value.substring(0, cursorPos);
    
    // Find the start of the current word
    let wordStart = cursorPos;
    const afterDot = textBeforeCursor.match(/(\w+)\.(\w*)$/);
    if (afterDot) {
      wordStart = cursorPos - (afterDot[2]?.length || 0);
    } else {
      while (wordStart > 0 && /\w/.test(value[wordStart - 1])) {
        wordStart--;
      }
    }

    let insertText = suggestion.text;
    // For functions, position cursor inside parentheses
    const newValue = value.substring(0, wordStart) + insertText + value.substring(cursorPos);
    onChange?.(newValue);
    
    setShowSuggestions(false);
    setSuggestions([]);

    // Set cursor position
    setTimeout(() => {
      const newPos = suggestion.type === 'function' 
        ? wordStart + insertText.length - 1 
        : wordStart + insertText.length;
      textarea.selectionStart = textarea.selectionEnd = newPos;
      textarea.focus();
    }, 0);
  }, [value, onChange]);

  const handleScroll = useCallback(() => {
    if (textareaRef.current) {
      if (lineNumbersRef.current) {
        lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
      }
      if (highlightRef.current) {
        highlightRef.current.scrollTop = textareaRef.current.scrollTop;
        highlightRef.current.scrollLeft = textareaRef.current.scrollLeft;
      }
    }
    setShowSuggestions(false);
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (showSuggestions && suggestions.length > 0) {
        if (e.key === 'ArrowDown') {
          e.preventDefault();
          setSelectedIndex(i => Math.min(i + 1, suggestions.length - 1));
          return;
        }
        if (e.key === 'ArrowUp') {
          e.preventDefault();
          setSelectedIndex(i => Math.max(i - 1, 0));
          return;
        }
        if (e.key === 'Enter' || e.key === 'Tab') {
          e.preventDefault();
          applySuggestion(suggestions[selectedIndex]);
          return;
        }
        if (e.key === 'Escape') {
          e.preventDefault();
          setShowSuggestions(false);
          return;
        }
      }

      if (e.key === "Tab" && !showSuggestions) {
        e.preventDefault();
        const textarea = e.currentTarget;
        const start = textarea.selectionStart;
        const end = textarea.selectionEnd;
        const newValue = value.substring(0, start) + "    " + value.substring(end);
        onChange?.(newValue);
        setTimeout(() => {
          textarea.selectionStart = textarea.selectionEnd = start + 4;
        }, 0);
      }

      // Trigger suggestions on Ctrl+Space
      if (e.key === ' ' && e.ctrlKey) {
        e.preventDefault();
        const textarea = e.currentTarget;
        const newSuggestions = buildSuggestions(value, textarea.selectionStart);
        setSuggestions(newSuggestions);
        setShowSuggestions(newSuggestions.length > 0);
        setSelectedIndex(0);
        if (newSuggestions.length > 0) {
          setCursorPosition(getCursorCoordinates());
        }
      }
    },
    [value, onChange, showSuggestions, suggestions, selectedIndex, applySuggestion, buildSuggestions, getCursorCoordinates]
  );

  const handleBlur = useCallback(() => {
    // Delay hiding to allow click on suggestion
    setTimeout(() => setShowSuggestions(false), 150);
  }, []);

  useEffect(() => {
    handleScroll();
  }, [value, handleScroll]);

  const getSuggestionIcon = (type: Suggestion['type']) => {
    switch (type) {
      case 'table': return '📊';
      case 'column': return '📝';
      case 'keyword': return '🔑';
      case 'function': return 'ƒ';
      default: return '•';
    }
  };

  return (
    <div className={cn("flex flex-col h-full relative", className)}>
      {label && (
        <div className="flex items-center gap-2 px-4 py-2 border-b border-border bg-secondary/50">
          <div
            className={cn(
              "w-2 h-2 rounded-full",
              language === "tsql" ? "bg-syntax-keyword" : "bg-accent"
            )}
          />
          <span className="text-sm font-medium text-muted-foreground">
            {label}
          </span>
          <span className="ml-auto text-xs text-muted-foreground">
            {language === "duckdb" ? "DuckDB SQL" : language === "tsql" ? "T-SQL" : "Snowflake SQL"}
          </span>
        </div>
      )}
      <div className="flex flex-1 overflow-hidden bg-code-bg rounded-b-lg relative">
        {/* Line numbers */}
        <div
          ref={lineNumbersRef}
          className="flex-shrink-0 w-12 py-4 overflow-hidden text-right bg-secondary/30 border-r border-border select-none"
          aria-hidden="true"
        >
          {Array.from({ length: lineCount }, (_, i) => (
            <div
              key={i}
              className="px-2 font-mono text-sm leading-6 text-code-line"
            >
              {i + 1}
            </div>
          ))}
        </div>

        {/* Editor with syntax highlighting */}
        <div className="relative flex-1 overflow-hidden">
          {/* Syntax highlighted layer */}
          <div
            ref={highlightRef}
            className={cn(
              "absolute inset-0 w-full h-full p-4 font-mono text-sm leading-6",
              "pointer-events-none overflow-auto whitespace-pre-wrap break-words",
              "scrollbar-thin"
            )}
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: highlightedCode || `<span class="text-muted-foreground/50">${placeholder}</span>` }}
          />
          
          {/* Transparent textarea for editing */}
          <textarea
            ref={textareaRef}
            value={value}
            onChange={handleChange}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            onBlur={handleBlur}
            placeholder={!value ? placeholder : undefined}
            readOnly={readOnly}
            spellCheck={false}
            className={cn(
              "absolute inset-0 w-full h-full p-4 font-mono text-sm leading-6",
              "bg-transparent text-transparent caret-foreground resize-none outline-none",
              "placeholder:text-muted-foreground/50",
              "scrollbar-thin",
              readOnly && "cursor-default",
              value && "placeholder:text-transparent"
            )}
          />

          {/* Autocomplete dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div
              ref={suggestionsRef}
              className="absolute z-50 bg-popover border border-border rounded-md shadow-lg overflow-hidden"
              style={{ 
                top: cursorPosition.top, 
                left: Math.min(cursorPosition.left, 300),
                maxWidth: '300px',
              }}
            >
              <ScrollArea className="max-h-48">
                {suggestions.map((suggestion, index) => (
                  <div
                    key={`${suggestion.type}-${suggestion.text}`}
                    className={cn(
                      "px-3 py-1.5 cursor-pointer flex items-center gap-2 text-sm",
                      index === selectedIndex ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                    )}
                    onClick={() => applySuggestion(suggestion)}
                    onMouseEnter={() => setSelectedIndex(index)}
                  >
                    <span className="w-5 text-center opacity-60">
                      {getSuggestionIcon(suggestion.type)}
                    </span>
                    <span className="font-mono">{suggestion.text}</span>
                    {suggestion.tableName && (
                      <span className="ml-auto text-xs text-muted-foreground">
                        {suggestion.tableName}
                      </span>
                    )}
                  </div>
                ))}
              </ScrollArea>
              <div className="px-2 py-1 text-[10px] text-muted-foreground border-t border-border bg-muted/50">
                ↑↓ navigate • Tab/Enter select • Esc close
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
