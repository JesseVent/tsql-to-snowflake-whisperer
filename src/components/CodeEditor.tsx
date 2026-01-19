import { useCallback, useRef, useEffect, useMemo } from "react";
import { cn } from "@/lib/utils";
import { highlightSql } from "@/lib/sqlSyntaxHighlighter";

interface CodeEditorProps {
  value: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  readOnly?: boolean;
  language?: "tsql" | "snowflake";
  className?: string;
  label?: string;
}

export function CodeEditor({
  value,
  onChange,
  placeholder = "Enter SQL here...",
  readOnly = false,
  language = "tsql",
  className,
  label,
}: CodeEditorProps) {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const highlightRef = useRef<HTMLDivElement>(null);
  const lineNumbersRef = useRef<HTMLDivElement>(null);

  const lines = value.split("\n");
  const lineCount = Math.max(lines.length, 1);

  const highlightedCode = useMemo(() => {
    if (!value) return '';
    return highlightSql(value);
  }, [value]);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      onChange?.(e.target.value);
    },
    [onChange]
  );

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
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Tab") {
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
    },
    [value, onChange]
  );

  useEffect(() => {
    handleScroll();
  }, [value, handleScroll]);

  return (
    <div className={cn("flex flex-col h-full", className)}>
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
            {language === "tsql" ? "T-SQL" : "Snowflake SQL"}
          </span>
        </div>
      )}
      <div className="flex flex-1 overflow-hidden bg-code-bg rounded-b-lg">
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
            placeholder={!value ? placeholder : undefined}
            readOnly={readOnly}
            spellCheck={false}
            className={cn(
              "absolute inset-0 w-full h-full p-4 font-mono text-sm leading-6",
              "bg-transparent text-transparent caret-foreground resize-none outline-none",
              "placeholder:text-muted-foreground/50",
              "scrollbar-thin",
              readOnly && "cursor-default",
              // Hide placeholder when we have syntax highlighted content
              value && "placeholder:text-transparent"
            )}
          />
        </div>
      </div>
    </div>
  );
}
