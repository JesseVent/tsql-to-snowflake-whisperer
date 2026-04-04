import { useState, useCallback, useMemo } from "react";
import { CodeEditor } from "./CodeEditor";
import { OptionsPanel } from "./OptionsPanel";
import { WarningsPanel } from "./WarningsPanel";
import { BatchUpload } from "./BatchUpload";
import { ExportMenu } from "./ExportMenu";
import { DiffView } from "./DiffView";
import { KeyboardShortcutsHelp } from "./KeyboardShortcutsHelp";
import { SnippetManager } from "./SnippetManager";
import { Button } from "@/components/ui/button";
import { TranslationOptions, TranslationResponse } from "@/types/sql";
import { usePyodide } from "@/hooks/usePyodide";
import { translateWithSQLGlot } from "@/lib/sqlglotTranslator";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import { 
  Play, 
  Copy, 
  Trash2, 
  Check, 
  Loader2,
  FileCode,
  Zap,
  Upload,
  GitCompare,
  Code2
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

const SAMPLE_TSQL = `-- Sample T-SQL Query
SELECT TOP 100
    [customer_id],
    [first_name],
    [last_name],
    COUNT(DISTINCT [order_id]) as order_count,
    SUM([total_amount]) as total_spent
FROM [dbo].[customers] c WITH (NOLOCK)
LEFT JOIN [dbo].[orders] o ON c.[customer_id] = o.[customer_id]
WHERE c.[created_date] >= DATEADD(month, -6, GETDATE())
    AND c.[status] = 'active'
GROUP BY [customer_id], [first_name], [last_name]
ORDER BY total_spent DESC;`;

const defaultOptions: TranslationOptions = {
  uppercaseIdentifiers: true,
  convertDistinctToApprox: true,
  optimizeForSnowflake: true,
  formatOutput: true,
  targetDialect: 'snowflake',
};

export function TranslatorPanel() {
  const [inputSQL, setInputSQL] = useState("");
  const [outputSQL, setOutputSQL] = useState("");
  const [options, setOptions] = useState<TranslationOptions>(defaultOptions);
  const [isTranslating, setIsTranslating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [result, setResult] = useState<TranslationResponse | null>(null);
  const [showBatchUpload, setShowBatchUpload] = useState(false);
  const [showDiffView, setShowDiffView] = useState(false);
  const [showSnippetManager, setShowSnippetManager] = useState(false);
  
  const { ready: pyodideReady, loading: pyodideLoading, error: pyodideError, progress, runPython } = usePyodide();

  const handleTranslate = useCallback(async () => {
    if (!inputSQL.trim()) {
      toast.error("Please enter some SQL to translate");
      return;
    }

    if (!pyodideReady) {
      toast.error("Python runtime is still loading...");
      return;
    }

    setIsTranslating(true);
    try {
      const response = await translateWithSQLGlot(inputSQL, options, runPython);
      setResult(response);
      setOutputSQL(response.translatedSql);
      
      if (response.success) {
        toast.success("Translation complete!");
      } else {
        toast.error("Translation failed: " + (response.errors?.[0] || "Unknown error"));
      }
    } catch (error) {
      toast.error("An error occurred during translation");
      console.error(error);
    } finally {
      setIsTranslating(false);
    }
  }, [inputSQL, options, pyodideReady, runPython]);

  const handleCopy = useCallback(async () => {
    if (!outputSQL) return;
    
    await navigator.clipboard.writeText(outputSQL);
    setCopied(true);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  }, [outputSQL]);

  const handleClear = useCallback(() => {
    setInputSQL("");
    setOutputSQL("");
    setResult(null);
  }, []);

  const handleLoadSample = useCallback(() => {
    setInputSQL(SAMPLE_TSQL);
    setOutputSQL("");
    setResult(null);
    toast.info("Sample T-SQL loaded");
  }, []);

  const handleToggleDiff = useCallback(() => {
    if (inputSQL && outputSQL) {
      setShowDiffView(prev => !prev);
    }
  }, [inputSQL, outputSQL]);

  const handleToggleBatch = useCallback(() => {
    if (pyodideReady) {
      setShowBatchUpload(prev => !prev);
    }
  }, [pyodideReady]);

  // Keyboard shortcuts
  const shortcuts = useMemo(() => [
    { key: 'Enter', ctrl: true, action: handleTranslate, description: 'Translate SQL' },
    { key: 'c', ctrl: true, shift: true, action: handleCopy, description: 'Copy output' },
    { key: 'x', ctrl: true, shift: true, action: handleClear, description: 'Clear all' },
    { key: 'd', ctrl: true, shift: true, action: handleToggleDiff, description: 'Toggle diff view' },
    { key: 'b', ctrl: true, shift: true, action: handleToggleBatch, description: 'Open batch upload' },
    { key: 's', ctrl: true, shift: true, action: handleLoadSample, description: 'Load sample' },
  ], [handleTranslate, handleCopy, handleClear, handleToggleDiff, handleToggleBatch, handleLoadSample]);

  useKeyboardShortcuts(shortcuts);

  return (
    <div className="flex flex-col h-full gap-4 p-4">
      {/* Status bar */}
      <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-muted/50 border border-border">
        <div className="flex items-center gap-2">
          {pyodideLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">{progress}</span>
            </>
          ) : pyodideError ? (
            <>
              <div className="w-2 h-2 rounded-full bg-destructive" />
              <span className="text-sm text-destructive">{pyodideError}</span>
            </>
          ) : (
            <>
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-sm text-muted-foreground">SQLGlot Ready</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <Badge variant="outline" className="text-xs">
            <Zap className="w-3 h-3 mr-1" />
            In-Browser Python
          </Badge>
          <KeyboardShortcutsHelp />
        </div>
      </div>

      {/* Top toolbar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Button
            onClick={handleTranslate}
            disabled={isTranslating || !inputSQL.trim() || !pyodideReady}
            className="gap-2"
          >
            {isTranslating ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4" />
            )}
            Translate
          </Button>
          
          <Button
            variant="secondary"
            onClick={handleLoadSample}
            className="gap-2"
          >
            <FileCode className="w-4 h-4" />
            Load Sample
          </Button>

          <Button
            variant="secondary"
            onClick={() => setShowBatchUpload(true)}
            disabled={!pyodideReady}
            className="gap-2"
          >
            <Upload className="w-4 h-4" />
            Batch
          </Button>

          <Button
            variant="secondary"
            onClick={() => setShowSnippetManager(true)}
            className="gap-2"
          >
            <Code2 className="w-4 h-4" />
            Snippets
          </Button>
          
          <Button
            variant="ghost"
            onClick={handleClear}
            disabled={!inputSQL && !outputSQL}
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => setShowDiffView(true)}
            disabled={!outputSQL || !inputSQL}
            className="gap-2"
          >
            <GitCompare className="w-4 h-4" />
            Diff View
          </Button>

          <Button
            variant="secondary"
            onClick={handleCopy}
            disabled={!outputSQL}
            className="gap-2"
          >
            {copied ? (
              <Check className="w-4 h-4 text-success" />
            ) : (
              <Copy className="w-4 h-4" />
            )}
            {copied ? "Copied!" : "Copy Output"}
          </Button>

          <ExportMenu
            originalSql={inputSQL}
            translatedSql={outputSQL}
            options={options}
            warnings={result?.warnings}
            disabled={!outputSQL}
          />
        </div>
      </div>

      {/* Main content */}
      <div className="flex flex-1 gap-4 min-h-0">
        {/* Left side - Input + Options */}
        <div className="flex flex-col flex-1 gap-4 min-w-0">
          <div className="flex-1 border border-border rounded-lg overflow-hidden glow-border">
            <CodeEditor
              value={inputSQL}
              onChange={setInputSQL}
              placeholder="Enter T-SQL query here..."
              language="tsql"
              label="Input"
            />
          </div>
          
          <OptionsPanel options={options} onChange={setOptions} />
        </div>

        {/* Right side - Output + Warnings */}
        <div className="flex flex-col flex-1 gap-4 min-w-0">
          <div className="flex-1 border border-border rounded-lg overflow-hidden glow-border">
            <CodeEditor
              value={outputSQL}
              readOnly
              placeholder="Translated Snowflake SQL will appear here..."
              language="snowflake"
              label="Output"
            />
          </div>
          
          <WarningsPanel 
            warnings={result?.warnings} 
            errors={result?.errors} 
          />
        </div>
      </div>

      {/* Batch Upload Modal */}
      {showBatchUpload && (
        <BatchUpload
          options={options}
          runPython={runPython}
          pyodideReady={pyodideReady}
          onClose={() => setShowBatchUpload(false)}
        />
      )}

      {/* Diff View Modal */}
      {showDiffView && (
        <DiffView
          original={inputSQL}
          translated={outputSQL}
          onClose={() => setShowDiffView(false)}
        />
      )}

      {/* Snippet Manager Modal */}
      {showSnippetManager && (
        <SnippetManager
          onClose={() => setShowSnippetManager(false)}
          onUseSnippet={(sql) => {
            setInputSQL(sql);
            setOutputSQL("");
            setResult(null);
          }}
        />
      )}
    </div>
  );
}
