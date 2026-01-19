import { useMemo } from "react";
import { computeDiff, DiffLine } from "@/lib/diffUtils";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { X, GitCompare } from "lucide-react";

interface DiffViewProps {
  original: string;
  translated: string;
  onClose: () => void;
}

function DiffLineComponent({ line, side }: { line: DiffLine; side: 'left' | 'right' }) {
  const isEmpty = line.lineNumber === -1;
  
  return (
    <div
      className={cn(
        "flex font-mono text-sm leading-6 min-h-[24px]",
        line.type === 'removed' && "bg-destructive/20",
        line.type === 'added' && "bg-green-500/20",
        isEmpty && "bg-muted/30"
      )}
    >
      {/* Line number */}
      <div className="w-12 flex-shrink-0 px-2 text-right text-code-line select-none border-r border-border">
        {!isEmpty && line.lineNumber}
      </div>
      
      {/* Change indicator */}
      <div className={cn(
        "w-6 flex-shrink-0 text-center select-none",
        line.type === 'removed' && "text-destructive",
        line.type === 'added' && "text-green-500"
      )}>
        {line.type === 'removed' && '−'}
        {line.type === 'added' && '+'}
      </div>
      
      {/* Content */}
      <div className={cn(
        "flex-1 px-2 whitespace-pre overflow-x-auto",
        isEmpty && "opacity-30"
      )}>
        {isEmpty ? ' ' : line.content}
      </div>
    </div>
  );
}

export function DiffView({ original, translated, onClose }: DiffViewProps) {
  const diff = useMemo(() => computeDiff(original, translated), [original, translated]);
  
  const stats = useMemo(() => {
    const added = diff.right.filter(l => l.type === 'added').length;
    const removed = diff.left.filter(l => l.type === 'removed').length;
    const unchanged = diff.left.filter(l => l.type === 'unchanged' && l.lineNumber !== -1).length;
    return { added, removed, unchanged };
  }, [diff]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="w-full max-w-7xl mx-4 h-[85vh] bg-card border border-border rounded-lg shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-muted/30">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <GitCompare className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Diff View</h2>
              <div className="flex items-center gap-4 text-sm text-muted-foreground">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-destructive" />
                  {stats.removed} removed
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-green-500" />
                  {stats.added} added
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-muted-foreground" />
                  {stats.unchanged} unchanged
                </span>
              </div>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Column headers */}
        <div className="flex border-b border-border">
          <div className="flex-1 px-4 py-2 bg-destructive/10 border-r border-border">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-syntax-keyword" />
              <span className="text-sm font-medium">Original T-SQL</span>
            </div>
          </div>
          <div className="flex-1 px-4 py-2 bg-green-500/10">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-accent" />
              <span className="text-sm font-medium">Translated Snowflake SQL</span>
            </div>
          </div>
        </div>

        {/* Diff content */}
        <div className="flex flex-1 overflow-hidden">
          {/* Left side - Original */}
          <ScrollArea className="flex-1 border-r border-border">
            <div className="min-w-0">
              {diff.left.map((line, idx) => (
                <DiffLineComponent key={`left-${idx}`} line={line} side="left" />
              ))}
            </div>
          </ScrollArea>

          {/* Right side - Translated */}
          <ScrollArea className="flex-1">
            <div className="min-w-0">
              {diff.right.map((line, idx) => (
                <DiffLineComponent key={`right-${idx}`} line={line} side="right" />
              ))}
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}
