import { useCallback, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";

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
  const lineNumbersRef = useRef<HTMLDivElement>(null);

  const lines = value.split("\n");
  const lineCount = Math.max(lines.length, 1);

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLTextAreaElement>) => {
      onChange?.(e.target.value);
    },
    [onChange]
  );

  const handleScroll = useCallback(() => {
    if (textareaRef.current && lineNumbersRef.current) {
      lineNumbersRef.current.scrollTop = textareaRef.current.scrollTop;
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
        // Set cursor position after tab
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

        {/* Editor */}
        <div className="relative flex-1 overflow-hidden">
          <textarea
            ref={textareaRef}
            value={value}
            onChange={handleChange}
            onScroll={handleScroll}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            readOnly={readOnly}
            spellCheck={false}
            className={cn(
              "absolute inset-0 w-full h-full p-4 font-mono text-sm leading-6",
              "bg-transparent text-foreground resize-none outline-none",
              "placeholder:text-muted-foreground/50",
              "scrollbar-thin",
              readOnly && "cursor-default"
            )}
          />
        </div>
      </div>
    </div>
  );
}
