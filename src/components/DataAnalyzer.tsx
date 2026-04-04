import { useState, useCallback } from 'react';
import { useDuckDB } from '@/hooks/useDuckDB';
import { SqlEditor } from './SqlEditor';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import {
  Play,
  Upload,
  Database,
  Loader2,
  Trash2,
  Table as TableIcon,
  BarChart3,
  Clock,
  FileSpreadsheet,
  RefreshCw,
  Wand2,
  HardDriveDownload,
  HardDriveUpload,
  Globe,
  Bot,
} from 'lucide-react';
import { toast } from 'sonner';
import { DataVisualizer } from './DataVisualizer';
import { FakeDataGenerator } from './FakeDataGenerator';
import { ExternalDataLoader } from './ExternalDataLoader';
import { TableExportMenu, QueryResultExportMenu } from './TableExportMenu';
import { SchemaExplorer } from './SchemaExplorer';
import { QueryBuilder } from './QueryBuilder';
import { QueryHistoryDropdown, useQueryHistory } from './QueryHistory';
import { AgenticOptimizer } from './AgenticOptimizer';

interface QueryResult {
  columns: string[];
  rows: any[];
  rowCount: number;
  executionTime: number;
}

export function DataAnalyzer() {
  const {
    ready,
    loading,
    error,
    progress,
    tables,
    extensionsLoaded,
    runQuery,
    loadFile,
    dropTable,
    refreshTables,
    exportDatabase,
    exportDatabaseAsSQLite,
    importDatabase,
    loadFromUrl,
    loadFromS3,
  } = useDuckDB();

  const [query, setQuery] = useState('');
  const [result, setResult] = useState<QueryResult | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);
  const [queryError, setQueryError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [activeTab, setActiveTab] = useState<'results' | 'visualize'>('results');
  const [showFakeDataGenerator, setShowFakeDataGenerator] = useState(false);
  const [showExternalLoader, setShowExternalLoader] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingSQLite, setIsExportingSQLite] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const { history, addEntry, clearHistory } = useQueryHistory();
  const [showOptimizer, setShowOptimizer] = useState(false);
  const handleExecute = useCallback(async () => {
    if (!query.trim()) return;

    setIsExecuting(true);
    setQueryError(null);
    setResult(null);

    try {
      const queryResult = await runQuery(query);
      setResult(queryResult);
      addEntry({ sql: query, executionTime: queryResult.executionTime, rowCount: queryResult.rowCount });
      toast.success(`Query executed in ${queryResult.executionTime.toFixed(2)}ms`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Query execution failed';
      setQueryError(message);
      addEntry({ sql: query, error: message });
      toast.error(message);
    } finally {
      setIsExecuting(false);
    }
  }, [query, runQuery, addEntry]);

  const executeQuery = useCallback(async (sql: string) => {
    if (!sql.trim()) return;

    setQuery(sql);
    setIsExecuting(true);
    setQueryError(null);
    setResult(null);

    try {
      const queryResult = await runQuery(sql);
      setResult(queryResult);
      addEntry({ sql, executionTime: queryResult.executionTime, rowCount: queryResult.rowCount });
      toast.success(`Query executed in ${queryResult.executionTime.toFixed(2)}ms`);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Query execution failed';
      setQueryError(message);
      addEntry({ sql, error: message });
      toast.error(message);
    } finally {
      setIsExecuting(false);
    }
  }, [runQuery, addEntry]);

  const handleFileUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    setIsUploading(true);
    try {
      for (const file of Array.from(files)) {
        const tableName = await loadFile(file);
        toast.success(`Loaded "${file.name}" as table "${tableName}"`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load file';
      toast.error(message);
    } finally {
      setIsUploading(false);
      e.target.value = '';
    }
  }, [loadFile]);

  const handleDropTable = useCallback(async (tableName: string) => {
    try {
      await dropTable(tableName);
      toast.success(`Dropped table "${tableName}"`);
    } catch (err) {
      toast.error('Failed to drop table');
    }
  }, [dropTable]);

  const handleExportDatabase = useCallback(async () => {
    if (tables.length === 0) {
      toast.error('No tables to export');
      return;
    }

    setIsExporting(true);
    try {
      const blob = await exportDatabase();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `duckdb_export_${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Database exported successfully');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export failed';
      toast.error(message);
    } finally {
      setIsExporting(false);
    }
  }, [tables, exportDatabase]);

  const handleExportSQLite = useCallback(async () => {
    if (tables.length === 0) {
      toast.error('No tables to export');
      return;
    }

    setIsExportingSQLite(true);
    try {
      const blob = await exportDatabaseAsSQLite();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `database_${new Date().toISOString().split('T')[0]}.sqlite`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Exported as SQLite database');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Export failed';
      toast.error(message);
    } finally {
      setIsExportingSQLite(false);
    }
  }, [tables, exportDatabaseAsSQLite]);

  const handleImportDatabase = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      await importDatabase(file);
      toast.success('Database imported successfully');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Import failed';
      toast.error(message);
    } finally {
      setIsImporting(false);
      e.target.value = '';
    }
  }, [importDatabase]);

  const loadSampleQuery = useCallback(() => {
    if (tables.length > 0) {
      setQuery(`SELECT * FROM "${tables[0].name}" LIMIT 100`);
    } else {
      setQuery(`-- Upload a CSV, Parquet, or JSON file to get started
-- Then run queries like:
-- SELECT * FROM your_table LIMIT 10
-- SELECT column1, COUNT(*) FROM your_table GROUP BY column1
-- SELECT * FROM your_table WHERE column > 100 ORDER BY column DESC`);
    }
  }, [tables]);

  return (
    <div className="flex flex-col h-full gap-4 p-4">
      {/* Status bar */}
      <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-muted/50 border border-border">
        <div className="flex items-center gap-2">
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin text-primary" />
              <span className="text-sm text-muted-foreground">{progress}</span>
            </>
          ) : error ? (
            <>
              <div className="w-2 h-2 rounded-full bg-destructive" />
              <span className="text-sm text-destructive">{error}</span>
            </>
          ) : (
            <>
              <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-sm text-muted-foreground">DuckDB Ready</span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 ml-auto">
          {extensionsLoaded.length > 0 && (
            <Badge variant="secondary" className="text-xs">
              {extensionsLoaded.join(', ')}
            </Badge>
          )}
          <Badge variant="outline" className="text-xs">
            <Database className="w-3 h-3 mr-1" />
            In-Browser OLAP
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 gap-4 min-h-0">
        {/* Left sidebar - Tables */}
        <div className="w-64 flex flex-col gap-3">
          <Card className="flex-1 flex flex-col min-h-0">
            <CardHeader className="py-3 px-4">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <TableIcon className="w-4 h-4" />
                  Tables
                </CardTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-6 w-6"
                  onClick={() => refreshTables()}
                  disabled={!ready}
                >
                  <RefreshCw className="w-3 h-3" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="flex-1 p-0 min-h-0">
              <ScrollArea className="h-full px-4 pb-4">
                {tables.length === 0 ? (
                  <p className="text-xs text-muted-foreground text-center py-4">
                    No tables loaded
                  </p>
                ) : (
                  <div className="space-y-2">
                    {tables.map((table) => (
                      <div
                        key={table.name}
                        className="p-2 rounded-md bg-muted/50 border border-border text-xs"
                      >
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-medium truncate">{table.name}</span>
                          <div className="flex items-center gap-1">
                            <TableExportMenu
                              tableName={table.name}
                              runQuery={runQuery}
                              disabled={!ready}
                            />
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-5 w-5 text-muted-foreground hover:text-destructive"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Drop Table</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to drop "{table.name}"? This cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => handleDropTable(table.name)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Drop
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </div>
                        <div className="text-muted-foreground">
                          {table.rowCount.toLocaleString()} rows
                        </div>
                        <div className="mt-1 space-y-0.5">
                          {table.columns.slice(0, 5).map((col) => (
                            <div key={col.name} className="flex justify-between text-muted-foreground">
                              <span className="truncate">{col.name}</span>
                              <span className="text-[10px] uppercase opacity-60">{col.type}</span>
                            </div>
                          ))}
                          {table.columns.length > 5 && (
                            <div className="text-muted-foreground opacity-60">
                              +{table.columns.length - 5} more columns
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </ScrollArea>
            </CardContent>
          </Card>

          {/* Upload section */}
          <Card>
            <CardContent className="p-3">
              <input
                type="file"
                id="file-upload"
                className="hidden"
                accept=".csv,.tsv,.parquet,.json,.jsonl,.ndjson"
                multiple
                onChange={handleFileUpload}
                disabled={!ready || isUploading}
              />
              <label htmlFor="file-upload">
                <Button
                  variant="secondary"
                  className="w-full gap-2"
                  disabled={!ready || isUploading}
                  asChild
                >
                  <span>
                    {isUploading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Upload className="w-4 h-4" />
                    )}
                    Upload Data
                  </span>
                </Button>
              </label>
              <p className="text-[10px] text-muted-foreground text-center mt-2">
                CSV, Parquet, JSON
              </p>
            </CardContent>
          </Card>

          {/* External Data Sources */}
          <Card>
            <CardContent className="p-3">
              <Button
                variant="secondary"
                className="w-full gap-2"
                disabled={!ready}
                onClick={() => setShowExternalLoader(true)}
              >
                <Globe className="w-4 h-4" />
                External Data
              </Button>
              <p className="text-[10px] text-muted-foreground text-center mt-2">
                URLs, S3, Samples
              </p>
            </CardContent>
          </Card>

          {/* Generate Fake Data */}
          <Card>
            <CardContent className="p-3">
              <Button
                variant="secondary"
                className="w-full gap-2"
                disabled={!ready}
                onClick={() => setShowFakeDataGenerator(true)}
              >
                <Wand2 className="w-4 h-4" />
                Generate Data
              </Button>
              <p className="text-[10px] text-muted-foreground text-center mt-2">
                Create tables with fake data
              </p>
            </CardContent>
          </Card>

          {/* Schema Explorer */}
          <Card>
            <CardContent className="p-3">
              <SchemaExplorer
                tables={tables}
                extensionsLoaded={extensionsLoaded}
                onPreviewTable={(tableName) => {
                  setQuery(`SELECT * FROM "${tableName}" LIMIT 100`);
                }}
              />
              <p className="text-[10px] text-muted-foreground text-center mt-2">
                Browse all tables & columns
              </p>
            </CardContent>
          </Card>

          {/* Query Builder */}
          <Card>
            <CardContent className="p-3">
              <QueryBuilder
                tables={tables}
                onExecuteQuery={executeQuery}
                onInsertQuery={(sql) => {
                  setQuery(sql);
                }}
              />
              <p className="text-[10px] text-muted-foreground text-center mt-2">
                Build queries visually
              </p>
            </CardContent>
          </Card>

          {/* Export/Import Database */}
          <Card>
            <CardContent className="p-3 space-y-2">
              <Button
                variant="secondary"
                className="w-full gap-2"
                disabled={!ready || tables.length === 0 || isExporting}
                onClick={handleExportDatabase}
              >
                {isExporting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <HardDriveDownload className="w-4 h-4" />
                )}
                Export JSON
              </Button>
              <Button
                variant="secondary"
                className="w-full gap-2"
                disabled={!ready || tables.length === 0 || isExportingSQLite}
                onClick={handleExportSQLite}
              >
                {isExportingSQLite ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Database className="w-4 h-4" />
                )}
                Export SQLite
              </Button>
              <input
                type="file"
                id="db-import"
                className="hidden"
                accept=".json"
                onChange={handleImportDatabase}
                disabled={!ready || isImporting}
              />
              <label htmlFor="db-import">
                <Button
                  variant="outline"
                  className="w-full gap-2"
                  disabled={!ready || isImporting}
                  asChild
                >
                  <span>
                    {isImporting ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <HardDriveUpload className="w-4 h-4" />
                    )}
                    Import DB
                  </span>
                </Button>
              </label>
              <p className="text-[10px] text-muted-foreground text-center">
                Save & restore your data
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Main content */}
        <div className="flex-1 flex flex-col gap-4 min-w-0">
          {/* Query editor */}
          <div className="h-48 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              <Button
                onClick={handleExecute}
                disabled={isExecuting || !query.trim() || !ready}
                className="gap-2"
              >
                {isExecuting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
                Execute
              </Button>
              <Button variant="secondary" onClick={loadSampleQuery} className="gap-2">
                <FileSpreadsheet className="w-4 h-4" />
                Sample Query
              </Button>
              <QueryHistoryDropdown
                history={history}
                onSelectQuery={(sql) => setQuery(sql)}
                onExecuteQuery={executeQuery}
                onClearHistory={clearHistory}
              />
              <Button
                variant="secondary"
                onClick={() => setShowOptimizer(true)}
                disabled={!ready || !query.trim()}
                className="gap-2"
              >
                <Bot className="w-4 h-4" />
                Optimize
              </Button>
              {result && (
                <QueryResultExportMenu result={result} />
              )}
              {result && (
                <div className="ml-auto flex items-center gap-4 text-sm text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <TableIcon className="w-4 h-4" />
                    {result.rowCount.toLocaleString()} rows
                  </span>
                  <span className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {result.executionTime.toFixed(2)}ms
                  </span>
                </div>
              )}
            </div>
            <div className="flex-1 border border-border rounded-lg overflow-hidden">
              <SqlEditor
                value={query}
                onChange={setQuery}
                placeholder="Enter SQL query... (Ctrl+Space for autocomplete)"
                language="duckdb"
                label="Query"
                tables={tables}
              />
            </div>
          </div>

          {/* Results area */}
          <div className="flex-1 flex flex-col min-h-0">
            {queryError ? (
              <Card className="border-destructive">
                <CardContent className="p-4">
                  <p className="text-sm text-destructive font-mono">{queryError}</p>
                </CardContent>
              </Card>
            ) : result ? (
              <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as 'results' | 'visualize')} className="flex-1 flex flex-col min-h-0">
                <TabsList className="w-fit">
                  <TabsTrigger value="results" className="gap-2">
                    <TableIcon className="w-4 h-4" />
                    Results
                  </TabsTrigger>
                  <TabsTrigger value="visualize" className="gap-2">
                    <BarChart3 className="w-4 h-4" />
                    Visualize
                  </TabsTrigger>
                </TabsList>
                <TabsContent value="results" className="flex-1 mt-2 min-h-0">
                  <Card className="h-full flex flex-col">
                    <ScrollArea className="flex-1">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            {result.columns.map((col) => (
                              <TableHead key={col} className="font-mono text-xs whitespace-nowrap">
                                {col}
                              </TableHead>
                            ))}
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {result.rows.slice(0, 1000).map((row, i) => (
                            <TableRow key={i}>
                              {result.columns.map((col) => (
                                <TableCell key={col} className="font-mono text-xs py-1 whitespace-nowrap">
                                  {formatValue(row[col])}
                                </TableCell>
                              ))}
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      {result.rowCount > 1000 && (
                        <p className="text-xs text-muted-foreground text-center py-2">
                          Showing first 1,000 of {result.rowCount.toLocaleString()} rows
                        </p>
                      )}
                    </ScrollArea>
                  </Card>
                </TabsContent>
                <TabsContent value="visualize" className="flex-1 mt-2 min-h-0">
                  <DataVisualizer data={result} />
                </TabsContent>
              </Tabs>
            ) : (
              <Card className="flex-1 flex items-center justify-center">
                <div className="text-center text-muted-foreground">
                  <Database className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p className="text-sm">Upload data and run a query to see results</p>
                  <p className="text-xs mt-1">Supports CSV, Parquet, and JSON files</p>
                </div>
              </Card>
            )}
          </div>
        </div>
      </div>

      {/* Fake Data Generator Modal */}
      <FakeDataGenerator
        open={showFakeDataGenerator}
        onOpenChange={setShowFakeDataGenerator}
        runQuery={runQuery}
        onComplete={refreshTables}
      />

      {/* External Data Loader Modal */}
      <ExternalDataLoader
        open={showExternalLoader}
        onOpenChange={setShowExternalLoader}
        onLoadFromUrl={loadFromUrl}
        onLoadFromS3={loadFromS3}
        disabled={!ready}
      />

      {/* Agentic Optimizer */}
      <AgenticOptimizer
        open={showOptimizer}
        onOpenChange={setShowOptimizer}
        initialQuery={query}
        runQuery={runQuery}
        onApplyOptimized={(sql) => {
          setQuery(sql);
          setShowOptimizer(false);
        }}
      />
    </div>
  );
}

function formatValue(value: any): string {
  if (value === null || value === undefined) {
    return 'NULL';
  }
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  if (typeof value === 'bigint') {
    return value.toString();
  }
  return String(value);
}
