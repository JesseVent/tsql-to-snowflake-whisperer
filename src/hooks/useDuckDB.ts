import { useState, useEffect, useRef, useCallback } from 'react';
import * as duckdb from '@duckdb/duckdb-wasm';

interface DuckDBState {
  ready: boolean;
  loading: boolean;
  error: string | null;
  progress: string;
}

interface QueryResult {
  columns: string[];
  rows: any[];
  rowCount: number;
  executionTime: number;
}

interface TableInfo {
  name: string;
  columns: { name: string; type: string }[];
  rowCount: number;
}

export function useDuckDB() {
  const [state, setState] = useState<DuckDBState>({
    ready: false,
    loading: true,
    error: null,
    progress: 'Initializing DuckDB...',
  });
  const [tables, setTables] = useState<TableInfo[]>([]);
  
  const dbRef = useRef<duckdb.AsyncDuckDB | null>(null);
  const connRef = useRef<duckdb.AsyncDuckDBConnection | null>(null);

  useEffect(() => {
    let mounted = true;

    async function initDuckDB() {
      try {
        setState(s => ({ ...s, progress: 'Loading DuckDB bundles...' }));

        // Select bundles based on browser capabilities
        const JSDELIVR_BUNDLES = duckdb.getJsDelivrBundles();
        const bundle = await duckdb.selectBundle(JSDELIVR_BUNDLES);

        if (!mounted) return;
        setState(s => ({ ...s, progress: 'Creating DuckDB worker...' }));

        const worker_url = URL.createObjectURL(
          new Blob([`importScripts("${bundle.mainWorker!}");`], { type: 'text/javascript' })
        );

        const worker = new Worker(worker_url);
        const logger = new duckdb.ConsoleLogger();
        const db = new duckdb.AsyncDuckDB(logger, worker);

        if (!mounted) return;
        setState(s => ({ ...s, progress: 'Instantiating DuckDB...' }));

        await db.instantiate(bundle.mainModule, bundle.pthreadWorker);
        URL.revokeObjectURL(worker_url);

        if (!mounted) return;
        setState(s => ({ ...s, progress: 'Opening connection...' }));

        const conn = await db.connect();

        dbRef.current = db;
        connRef.current = conn;

        setState({
          ready: true,
          loading: false,
          error: null,
          progress: 'Ready',
        });
      } catch (error) {
        if (!mounted) return;
        setState({
          ready: false,
          loading: false,
          error: error instanceof Error ? error.message : 'Failed to initialize DuckDB',
          progress: '',
        });
      }
    }

    initDuckDB();

    return () => {
      mounted = false;
      connRef.current?.close();
      dbRef.current?.terminate();
    };
  }, []);

  const runQuery = useCallback(async (sql: string): Promise<QueryResult> => {
    if (!connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    const startTime = performance.now();
    const result = await connRef.current.query(sql);
    const executionTime = performance.now() - startTime;

    const columns = result.schema.fields.map(f => f.name);
    const rows = result.toArray().map(row => {
      const obj: Record<string, any> = {};
      columns.forEach((col, i) => {
        obj[col] = row[col];
      });
      return obj;
    });

    return {
      columns,
      rows,
      rowCount: rows.length,
      executionTime,
    };
  }, []);

  const loadCSV = useCallback(async (file: File, tableName: string): Promise<void> => {
    if (!dbRef.current || !connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    const arrayBuffer = await file.arrayBuffer();
    await dbRef.current.registerFileBuffer(file.name, new Uint8Array(arrayBuffer));
    
    // Create table from CSV
    await connRef.current.query(`
      CREATE OR REPLACE TABLE "${tableName}" AS 
      SELECT * FROM read_csv_auto('${file.name}')
    `);

    await refreshTables();
  }, []);

  const loadParquet = useCallback(async (file: File, tableName: string): Promise<void> => {
    if (!dbRef.current || !connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    const arrayBuffer = await file.arrayBuffer();
    await dbRef.current.registerFileBuffer(file.name, new Uint8Array(arrayBuffer));
    
    await connRef.current.query(`
      CREATE OR REPLACE TABLE "${tableName}" AS 
      SELECT * FROM read_parquet('${file.name}')
    `);

    await refreshTables();
  }, []);

  const loadJSON = useCallback(async (file: File, tableName: string): Promise<void> => {
    if (!dbRef.current || !connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    const arrayBuffer = await file.arrayBuffer();
    await dbRef.current.registerFileBuffer(file.name, new Uint8Array(arrayBuffer));
    
    await connRef.current.query(`
      CREATE OR REPLACE TABLE "${tableName}" AS 
      SELECT * FROM read_json_auto('${file.name}')
    `);

    await refreshTables();
  }, []);

  const loadFile = useCallback(async (file: File, tableName?: string): Promise<string> => {
    const name = tableName || file.name.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_]/g, '_');
    const ext = file.name.split('.').pop()?.toLowerCase();

    switch (ext) {
      case 'csv':
      case 'tsv':
        await loadCSV(file, name);
        break;
      case 'parquet':
        await loadParquet(file, name);
        break;
      case 'json':
      case 'jsonl':
      case 'ndjson':
        await loadJSON(file, name);
        break;
      default:
        throw new Error(`Unsupported file format: ${ext}`);
    }

    return name;
  }, [loadCSV, loadParquet, loadJSON]);

  const dropTable = useCallback(async (tableName: string): Promise<void> => {
    if (!connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    await connRef.current.query(`DROP TABLE IF EXISTS "${tableName}"`);
    await refreshTables();
  }, []);

  const refreshTables = useCallback(async (): Promise<void> => {
    if (!connRef.current) return;

    try {
      const result = await connRef.current.query(`
        SELECT table_name 
        FROM information_schema.tables 
        WHERE table_schema = 'main'
      `);

      const tableNames = result.toArray().map(row => row.table_name as string);
      
      const tableInfos: TableInfo[] = [];
      for (const tableName of tableNames) {
        // Get column info
        const colResult = await connRef.current.query(`
          SELECT column_name, data_type 
          FROM information_schema.columns 
          WHERE table_name = '${tableName}'
        `);
        
        const columns = colResult.toArray().map(row => ({
          name: row.column_name as string,
          type: row.data_type as string,
        }));

        // Get row count
        const countResult = await connRef.current.query(`SELECT COUNT(*) as cnt FROM "${tableName}"`);
        const rowCount = Number(countResult.toArray()[0]?.cnt || 0);

        tableInfos.push({ name: tableName, columns, rowCount });
      }

      setTables(tableInfos);
    } catch (error) {
      console.error('Error refreshing tables:', error);
    }
  }, []);

  return {
    ...state,
    tables,
    runQuery,
    loadFile,
    dropTable,
    refreshTables,
    db: dbRef.current,
  };
}
