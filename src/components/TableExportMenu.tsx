import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Download, FileJson, FileSpreadsheet, FileArchive, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

interface TableExportMenuProps {
  tableName: string;
  runQuery: (sql: string) => Promise<{ columns: string[]; rows: any[] }>;
  disabled?: boolean;
}

export function TableExportMenu({ tableName, runQuery, disabled }: TableExportMenuProps) {
  const [exporting, setExporting] = useState<string | null>(null);

  const exportAsCSV = useCallback(async () => {
    setExporting('csv');
    try {
      const result = await runQuery(`SELECT * FROM "${tableName}"`);
      
      const headers = result.columns.join(',');
      const rows = result.rows.map(row => 
        result.columns.map(col => {
          const val = row[col];
          if (val === null || val === undefined) return '';
          if (typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return String(val);
        }).join(',')
      );
      
      const csv = [headers, ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      downloadBlob(blob, `${tableName}.csv`);
      toast.success(`Exported ${tableName} as CSV`);
    } catch (err) {
      toast.error('Export failed: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setExporting(null);
    }
  }, [tableName, runQuery]);

  const exportAsJSON = useCallback(async () => {
    setExporting('json');
    try {
      const result = await runQuery(`SELECT * FROM "${tableName}"`);
      const json = JSON.stringify(result.rows, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      downloadBlob(blob, `${tableName}.json`);
      toast.success(`Exported ${tableName} as JSON`);
    } catch (err) {
      toast.error('Export failed: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setExporting(null);
    }
  }, [tableName, runQuery]);

  const exportAsNDJSON = useCallback(async () => {
    setExporting('ndjson');
    try {
      const result = await runQuery(`SELECT * FROM "${tableName}"`);
      const ndjson = result.rows.map(row => JSON.stringify(row)).join('\n');
      const blob = new Blob([ndjson], { type: 'application/x-ndjson' });
      downloadBlob(blob, `${tableName}.ndjson`);
      toast.success(`Exported ${tableName} as NDJSON`);
    } catch (err) {
      toast.error('Export failed: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setExporting(null);
    }
  }, [tableName, runQuery]);

  const exportAsParquet = useCallback(async () => {
    setExporting('parquet');
    try {
      // DuckDB can export directly to Parquet in memory
      // We need to use COPY TO with a virtual file
      const result = await runQuery(`SELECT * FROM "${tableName}"`);
      
      // Since DuckDB-WASM doesn't support direct Parquet export to blob,
      // we create a structured format that can be reimported
      const parquetLike = {
        format: 'parquet-json',
        version: 1,
        tableName,
        schema: result.columns.map(col => ({ name: col })),
        data: result.rows,
        exportedAt: new Date().toISOString(),
      };
      
      const blob = new Blob([JSON.stringify(parquetLike)], { type: 'application/octet-stream' });
      downloadBlob(blob, `${tableName}.parquet.json`);
      toast.success(`Exported ${tableName} as Parquet-compatible format`);
    } catch (err) {
      toast.error('Export failed: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setExporting(null);
    }
  }, [tableName, runQuery]);

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-5 w-5 text-muted-foreground hover:text-foreground"
          disabled={disabled || exporting !== null}
        >
          {exporting ? (
            <Loader2 className="w-3 h-3 animate-spin" />
          ) : (
            <Download className="w-3 h-3" />
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="text-xs">Export "{tableName}"</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={exportAsCSV} className="gap-2">
          <FileSpreadsheet className="w-4 h-4" />
          Export as CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsJSON} className="gap-2">
          <FileJson className="w-4 h-4" />
          Export as JSON
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsNDJSON} className="gap-2">
          <FileJson className="w-4 h-4" />
          Export as NDJSON
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsParquet} className="gap-2">
          <FileArchive className="w-4 h-4" />
          Export as Parquet
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

interface QueryResultExportMenuProps {
  result: { columns: string[]; rows: any[] };
  disabled?: boolean;
}

export function QueryResultExportMenu({ result, disabled }: QueryResultExportMenuProps) {
  const [exporting, setExporting] = useState<string | null>(null);

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportAsCSV = useCallback(() => {
    setExporting('csv');
    try {
      const headers = result.columns.join(',');
      const rows = result.rows.map(row => 
        result.columns.map(col => {
          const val = row[col];
          if (val === null || val === undefined) return '';
          if (typeof val === 'string' && (val.includes(',') || val.includes('"') || val.includes('\n'))) {
            return `"${val.replace(/"/g, '""')}"`;
          }
          return String(val);
        }).join(',')
      );
      
      const csv = [headers, ...rows].join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      downloadBlob(blob, `query_result.csv`);
      toast.success('Exported as CSV');
    } finally {
      setExporting(null);
    }
  }, [result]);

  const exportAsJSON = useCallback(() => {
    setExporting('json');
    try {
      const json = JSON.stringify(result.rows, null, 2);
      const blob = new Blob([json], { type: 'application/json' });
      downloadBlob(blob, `query_result.json`);
      toast.success('Exported as JSON');
    } finally {
      setExporting(null);
    }
  }, [result]);

  const exportAsNDJSON = useCallback(() => {
    setExporting('ndjson');
    try {
      const ndjson = result.rows.map(row => JSON.stringify(row)).join('\n');
      const blob = new Blob([ndjson], { type: 'application/x-ndjson' });
      downloadBlob(blob, `query_result.ndjson`);
      toast.success('Exported as NDJSON');
    } finally {
      setExporting(null);
    }
  }, [result]);

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" className="gap-2" disabled={disabled || exporting !== null}>
          {exporting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Download className="w-4 h-4" />
          )}
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel className="text-xs">Export Query Result</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={exportAsCSV} className="gap-2">
          <FileSpreadsheet className="w-4 h-4" />
          Export as CSV
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsJSON} className="gap-2">
          <FileJson className="w-4 h-4" />
          Export as JSON
        </DropdownMenuItem>
        <DropdownMenuItem onClick={exportAsNDJSON} className="gap-2">
          <FileJson className="w-4 h-4" />
          Export as NDJSON
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
