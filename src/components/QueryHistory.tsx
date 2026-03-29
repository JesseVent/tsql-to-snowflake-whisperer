import { useState, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { History, Trash2, Clock, Play, Copy } from 'lucide-react';
import { toast } from 'sonner';

const STORAGE_KEY = 'sql-query-history';
const MAX_HISTORY = 50;

export interface QueryHistoryEntry {
  id: string;
  sql: string;
  timestamp: number;
  executionTime?: number;
  rowCount?: number;
  error?: string;
}

function loadHistory(): QueryHistoryEntry[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  } catch {
    return [];
  }
}

function saveHistory(entries: QueryHistoryEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_HISTORY)));
}

export function useQueryHistory() {
  const [history, setHistory] = useState<QueryHistoryEntry[]>(loadHistory);

  const addEntry = useCallback((entry: Omit<QueryHistoryEntry, 'id' | 'timestamp'>) => {
    setHistory(prev => {
      // Don't add duplicate of last query
      if (prev.length > 0 && prev[0].sql.trim() === entry.sql.trim()) {
        const updated = [{ ...prev[0], ...entry, timestamp: Date.now() }, ...prev.slice(1)];
        saveHistory(updated);
        return updated;
      }
      const newEntry: QueryHistoryEntry = {
        ...entry,
        id: Math.random().toString(36).substring(2, 9),
        timestamp: Date.now(),
      };
      const updated = [newEntry, ...prev].slice(0, MAX_HISTORY);
      saveHistory(updated);
      return updated;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const removeEntry = useCallback((id: string) => {
    setHistory(prev => {
      const updated = prev.filter(e => e.id !== id);
      saveHistory(updated);
      return updated;
    });
  }, []);

  return { history, addEntry, clearHistory, removeEntry };
}

interface QueryHistoryDropdownProps {
  history: QueryHistoryEntry[];
  onSelectQuery: (sql: string) => void;
  onExecuteQuery: (sql: string) => void;
  onClearHistory: () => void;
}

export function QueryHistoryDropdown({
  history,
  onSelectQuery,
  onExecuteQuery,
  onClearHistory,
}: QueryHistoryDropdownProps) {
  const formatTime = (ts: number) => {
    const d = new Date(ts);
    const now = Date.now();
    const diff = now - ts;
    if (diff < 60000) return 'just now';
    if (diff < 3600000) return `${Math.floor(diff / 60000)}m ago`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)}h ago`;
    return d.toLocaleDateString();
  };

  const truncateSql = (sql: string, max = 60) => {
    const oneLine = sql.replace(/\s+/g, ' ').trim();
    return oneLine.length > max ? oneLine.substring(0, max) + '...' : oneLine;
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="gap-2">
          <History className="w-4 h-4" />
          History
          {history.length > 0 && (
            <span className="text-[10px] bg-muted px-1.5 py-0.5 rounded-full">
              {history.length}
            </span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[420px] bg-background border">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span className="flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" />
            Query History
          </span>
          {history.length > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onClearHistory();
                toast.success('History cleared');
              }}
              className="h-6 text-xs text-muted-foreground hover:text-destructive"
            >
              <Trash2 className="w-3 h-3 mr-1" />
              Clear
            </Button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {history.length === 0 ? (
          <div className="py-6 text-center text-sm text-muted-foreground">
            No queries yet
          </div>
        ) : (
          <ScrollArea className="max-h-[300px]">
            {history.map(entry => (
              <DropdownMenuItem
                key={entry.id}
                className="flex flex-col items-start gap-1 py-2 cursor-pointer"
                onClick={() => onSelectQuery(entry.sql)}
              >
                <code className="text-xs font-mono text-foreground w-full truncate">
                  {truncateSql(entry.sql)}
                </code>
                <div className="flex items-center gap-3 text-[10px] text-muted-foreground w-full">
                  <span>{formatTime(entry.timestamp)}</span>
                  {entry.executionTime != null && (
                    <span>{entry.executionTime.toFixed(1)}ms</span>
                  )}
                  {entry.rowCount != null && (
                    <span>{entry.rowCount} rows</span>
                  )}
                  {entry.error && (
                    <span className="text-destructive">failed</span>
                  )}
                  <div className="ml-auto flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5"
                      onClick={(e) => {
                        e.stopPropagation();
                        navigator.clipboard.writeText(entry.sql);
                        toast.success('Copied');
                      }}
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-5 w-5"
                      onClick={(e) => {
                        e.stopPropagation();
                        onExecuteQuery(entry.sql);
                      }}
                    >
                      <Play className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              </DropdownMenuItem>
            ))}
          </ScrollArea>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
