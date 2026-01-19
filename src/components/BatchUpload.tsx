import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Upload, FileText, X, Download, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { TranslationOptions, TranslationResponse } from "@/types/sql";
import { translateWithSQLGlot } from "@/lib/sqlglotTranslator";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";

interface BatchQuery {
  id: string;
  original: string;
  translated?: string;
  status: 'pending' | 'translating' | 'success' | 'error';
  error?: string;
}

interface BatchUploadProps {
  options: TranslationOptions;
  runPython: (code: string) => Promise<string>;
  pyodideReady: boolean;
  onClose: () => void;
}

function splitQueries(content: string): string[] {
  // Split by semicolons, but be careful about semicolons in strings
  const queries: string[] = [];
  let current = '';
  let inString = false;
  let stringChar = '';

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    
    if (!inString && (char === "'" || char === '"')) {
      inString = true;
      stringChar = char;
    } else if (inString && char === stringChar) {
      // Check for escaped quotes
      if (content[i + 1] !== stringChar) {
        inString = false;
      } else {
        current += char;
        i++;
      }
    }
    
    if (!inString && char === ';') {
      const trimmed = current.trim();
      if (trimmed) {
        queries.push(trimmed);
      }
      current = '';
    } else {
      current += char;
    }
  }
  
  const trimmed = current.trim();
  if (trimmed) {
    queries.push(trimmed);
  }
  
  return queries;
}

export function BatchUpload({ options, runPython, pyodideReady, onClose }: BatchUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [queries, setQueries] = useState<BatchQuery[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith('.sql') && !file.name.endsWith('.txt')) {
      toast.error('Please upload a .sql or .txt file');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const splitQueriesResult = splitQueries(content);
      
      if (splitQueriesResult.length === 0) {
        toast.error('No valid SQL queries found in file');
        return;
      }

      setFileName(file.name);
      setQueries(splitQueriesResult.map((sql, index) => ({
        id: `query-${index}`,
        original: sql,
        status: 'pending'
      })));
      
      toast.success(`Found ${splitQueriesResult.length} queries`);
    };
    reader.readAsText(file);
  }, []);

  const handleTranslateAll = useCallback(async () => {
    if (!pyodideReady) {
      toast.error('Python runtime not ready');
      return;
    }

    setIsProcessing(true);

    for (let i = 0; i < queries.length; i++) {
      setQueries(prev => prev.map((q, idx) => 
        idx === i ? { ...q, status: 'translating' } : q
      ));

      try {
        const result: TranslationResponse = await translateWithSQLGlot(
          queries[i].original,
          options,
          runPython
        );

        setQueries(prev => prev.map((q, idx) => 
          idx === i ? {
            ...q,
            status: result.success ? 'success' : 'error',
            translated: result.translatedSql,
            error: result.errors?.[0]
          } : q
        ));
      } catch (error) {
        setQueries(prev => prev.map((q, idx) => 
          idx === i ? {
            ...q,
            status: 'error',
            error: error instanceof Error ? error.message : 'Translation failed'
          } : q
        ));
      }
    }

    setIsProcessing(false);
    toast.success('Batch translation complete!');
  }, [queries, options, runPython, pyodideReady]);

  const handleDownload = useCallback(() => {
    const successfulQueries = queries.filter(q => q.status === 'success' && q.translated);
    if (successfulQueries.length === 0) {
      toast.error('No successfully translated queries to download');
      return;
    }

    const content = successfulQueries
      .map((q, i) => `-- Query ${i + 1}\n${q.translated};\n`)
      .join('\n');

    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName?.replace('.sql', '_snowflake.sql') || 'translated_queries.sql';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast.success('File downloaded!');
  }, [queries, fileName]);

  const handleRemoveQuery = useCallback((id: string) => {
    setQueries(prev => prev.filter(q => q.id !== id));
  }, []);

  const successCount = queries.filter(q => q.status === 'success').length;
  const errorCount = queries.filter(q => q.status === 'error').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
      <div className="w-full max-w-4xl mx-4 bg-card border border-border rounded-lg shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <FileText className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-semibold">Batch Translation</h2>
              <p className="text-sm text-muted-foreground">
                Upload a .sql file to translate multiple queries
              </p>
            </div>
          </div>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Content */}
        <div className="p-6">
          {queries.length === 0 ? (
            <div 
              className="border-2 border-dashed border-border rounded-lg p-12 text-center cursor-pointer hover:border-primary/50 transition-colors"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-12 h-12 mx-auto mb-4 text-muted-foreground" />
              <p className="text-lg font-medium mb-2">Drop your SQL file here</p>
              <p className="text-sm text-muted-foreground mb-4">
                or click to browse
              </p>
              <Button variant="secondary">
                Select File
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".sql,.txt"
                onChange={handleFileSelect}
                className="hidden"
              />
            </div>
          ) : (
            <>
              {/* Stats bar */}
              <div className="flex items-center gap-4 mb-4 p-3 rounded-lg bg-muted/50">
                <span className="text-sm text-muted-foreground">
                  {fileName}
                </span>
                <span className="text-sm font-medium">
                  {queries.length} queries
                </span>
                {successCount > 0 && (
                  <span className="text-sm text-green-500 flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4" />
                    {successCount} success
                  </span>
                )}
                {errorCount > 0 && (
                  <span className="text-sm text-destructive flex items-center gap-1">
                    <AlertCircle className="w-4 h-4" />
                    {errorCount} failed
                  </span>
                )}
              </div>

              {/* Query list */}
              <ScrollArea className="h-[400px] pr-4">
                <div className="space-y-3">
                  {queries.map((query, index) => (
                    <div 
                      key={query.id}
                      className={cn(
                        "p-4 rounded-lg border transition-colors",
                        query.status === 'success' && "border-green-500/30 bg-green-500/5",
                        query.status === 'error' && "border-destructive/30 bg-destructive/5",
                        query.status === 'translating' && "border-primary/30 bg-primary/5",
                        query.status === 'pending' && "border-border bg-muted/30"
                      )}
                    >
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-sm font-medium">Query {index + 1}</span>
                            {query.status === 'translating' && (
                              <Loader2 className="w-4 h-4 animate-spin text-primary" />
                            )}
                            {query.status === 'success' && (
                              <CheckCircle2 className="w-4 h-4 text-green-500" />
                            )}
                            {query.status === 'error' && (
                              <AlertCircle className="w-4 h-4 text-destructive" />
                            )}
                          </div>
                          <pre className="text-xs font-mono text-muted-foreground overflow-x-auto whitespace-pre-wrap max-h-24">
                            {query.original.slice(0, 200)}
                            {query.original.length > 200 && '...'}
                          </pre>
                          {query.error && (
                            <p className="mt-2 text-xs text-destructive">
                              {query.error}
                            </p>
                          )}
                        </div>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => handleRemoveQuery(query.id)}
                          className="shrink-0"
                        >
                          <X className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </>
          )}
        </div>

        {/* Footer */}
        {queries.length > 0 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-border bg-muted/30">
            <Button
              variant="outline"
              onClick={() => {
                setQueries([]);
                setFileName(null);
              }}
            >
              Clear All
            </Button>
            <div className="flex items-center gap-3">
              {successCount > 0 && (
                <Button variant="secondary" onClick={handleDownload}>
                  <Download className="w-4 h-4 mr-2" />
                  Download Results
                </Button>
              )}
              <Button 
                onClick={handleTranslateAll}
                disabled={isProcessing || !pyodideReady}
              >
                {isProcessing ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Translating...
                  </>
                ) : (
                  'Translate All'
                )}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
