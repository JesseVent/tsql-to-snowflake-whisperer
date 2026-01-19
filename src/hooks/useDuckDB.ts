import { useState, useEffect, useRef, useCallback } from 'react';
import * as duckdb from '@duckdb/duckdb-wasm';
import { createSQLiteBlob } from '@/lib/sqliteExport';

interface DuckDBState {
  ready: boolean;
  loading: boolean;
  error: string | null;
  progress: string;
  extensionsLoaded: string[];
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

interface S3Config {
  bucket: string;
  path: string;
  format: string;
  tableName: string;
  region?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  endpoint?: string;
  usePublic?: boolean;
}

export function useDuckDB() {
  const [state, setState] = useState<DuckDBState>({
    ready: false,
    loading: true,
    error: null,
    progress: 'Initializing DuckDB...',
    extensionsLoaded: [],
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
          extensionsLoaded: [],
        });
      } catch (error) {
        if (!mounted) return;
        setState({
          ready: false,
          loading: false,
          error: error instanceof Error ? error.message : 'Failed to initialize DuckDB',
          progress: '',
          extensionsLoaded: [],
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

  const exportDatabase = useCallback(async (): Promise<Blob> => {
    if (!dbRef.current || !connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    // Export to parquet files in memory and create a bundle
    const exportData: { tables: Record<string, any[]> } = { tables: {} };
    
    for (const table of tables) {
      const result = await connRef.current.query(`SELECT * FROM "${table.name}"`);
      const rows = result.toArray().map(row => {
        const obj: Record<string, any> = {};
        table.columns.forEach(col => {
          obj[col.name] = row[col.name];
        });
        return obj;
      });
      exportData.tables[table.name] = rows;
    }

    // Also include schema
    const schemaData: Record<string, { columns: { name: string; type: string }[] }> = {};
    for (const table of tables) {
      schemaData[table.name] = { columns: table.columns };
    }

    const exportBundle = {
      version: 1,
      exportedAt: new Date().toISOString(),
      schema: schemaData,
      data: exportData.tables,
    };

    return new Blob([JSON.stringify(exportBundle, null, 2)], { type: 'application/json' });
  }, [tables]);

  const exportDatabaseAsSQLite = useCallback(async (): Promise<Blob> => {
    if (!dbRef.current || !connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    const tableData = [];
    
    for (const table of tables) {
      const result = await connRef.current.query(`SELECT * FROM "${table.name}"`);
      const rows = result.toArray().map(row => {
        const obj: Record<string, any> = {};
        table.columns.forEach(col => {
          obj[col.name] = row[col.name];
        });
        return obj;
      });
      
      tableData.push({
        name: table.name,
        columns: table.columns,
        rows,
      });
    }

    return createSQLiteBlob(tableData);
  }, [tables]);

  const importDatabase = useCallback(async (file: File): Promise<void> => {
    if (!connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    const text = await file.text();
    const bundle = JSON.parse(text);

    if (!bundle.version || !bundle.schema || !bundle.data) {
      throw new Error('Invalid database export file');
    }

    // Create tables and import data
    for (const [tableName, tableSchema] of Object.entries(bundle.schema as Record<string, { columns: { name: string; type: string }[] }>)) {
      const columns = tableSchema.columns.map(col => `"${col.name}" ${col.type}`).join(', ');
      await connRef.current.query(`CREATE OR REPLACE TABLE "${tableName}" (${columns})`);

      const data = bundle.data[tableName] as any[];
      if (data && data.length > 0) {
        const colNames = tableSchema.columns.map(c => `"${c.name}"`).join(', ');
        
        // Insert in batches
        const batchSize = 100;
        for (let i = 0; i < data.length; i += batchSize) {
          const batch = data.slice(i, i + batchSize);
          const values = batch.map(row => {
            const vals = tableSchema.columns.map(col => {
              const value = row[col.name];
              if (value === null || value === undefined) return 'NULL';
              if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
              if (typeof value === 'number') return String(value);
              return `'${String(value).replace(/'/g, "''")}'`;
            });
            return `(${vals.join(', ')})`;
          });
          
          await connRef.current.query(`INSERT INTO "${tableName}" (${colNames}) VALUES ${values.join(', ')}`);
        }
      }
    }

    await refreshTables();
  }, [refreshTables]);

  // Load and install httpfs extension for remote data access
  const loadHttpfsExtension = useCallback(async (): Promise<void> => {
    if (!connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    if (state.extensionsLoaded.includes('httpfs')) {
      return; // Already loaded
    }

    try {
      await connRef.current.query(`INSTALL httpfs`);
      await connRef.current.query(`LOAD httpfs`);
      setState(s => ({
        ...s,
        extensionsLoaded: [...s.extensionsLoaded, 'httpfs'],
      }));
    } catch (err) {
      // Extension might already be installed/loaded
      console.warn('httpfs extension load warning:', err);
    }
  }, [state.extensionsLoaded]);

  // Load data from a remote URL (CSV, Parquet, JSON)
  const loadFromUrl = useCallback(async (url: string, format: string, tableName: string): Promise<void> => {
    if (!connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    // Ensure httpfs is loaded for remote access
    await loadHttpfsExtension();

    const cleanTableName = tableName.replace(/[^a-zA-Z0-9_]/g, '_');

    let readFunction: string;
    switch (format.toLowerCase()) {
      case 'parquet':
        readFunction = `read_parquet('${url}')`;
        break;
      case 'csv':
        readFunction = `read_csv_auto('${url}')`;
        break;
      case 'json':
        readFunction = `read_json_auto('${url}')`;
        break;
      case 'ndjson':
      case 'jsonl':
        readFunction = `read_json_auto('${url}', format='newline_delimited')`;
        break;
      default:
        readFunction = `read_csv_auto('${url}')`;
    }

    await connRef.current.query(`
      CREATE OR REPLACE TABLE "${cleanTableName}" AS 
      SELECT * FROM ${readFunction}
    `);

    await refreshTables();
  }, [loadHttpfsExtension, refreshTables]);

  // Load data from S3 bucket
  const loadFromS3 = useCallback(async (config: S3Config): Promise<void> => {
    if (!connRef.current) {
      throw new Error('DuckDB not initialized');
    }

    // Ensure httpfs is loaded
    await loadHttpfsExtension();

    const cleanTableName = config.tableName.replace(/[^a-zA-Z0-9_]/g, '_');

    // Configure S3 credentials if provided
    if (config.accessKeyId && config.secretAccessKey) {
      await connRef.current.query(`
        SET s3_region='${config.region || 'us-east-1'}';
        SET s3_access_key_id='${config.accessKeyId}';
        SET s3_secret_access_key='${config.secretAccessKey}';
      `);
      
      if (config.endpoint) {
        await connRef.current.query(`SET s3_endpoint='${config.endpoint}';`);
        await connRef.current.query(`SET s3_url_style='path';`);
      }
    }

    const s3Path = `s3://${config.bucket}/${config.path}`;

    let readFunction: string;
    switch (config.format.toLowerCase()) {
      case 'parquet':
        readFunction = `read_parquet('${s3Path}')`;
        break;
      case 'csv':
        readFunction = `read_csv_auto('${s3Path}')`;
        break;
      case 'json':
        readFunction = `read_json_auto('${s3Path}')`;
        break;
      case 'iceberg':
        // Iceberg tables require special handling
        readFunction = `iceberg_scan('${s3Path}')`;
        // Try to load iceberg extension
        try {
          await connRef.current.query(`INSTALL iceberg`);
          await connRef.current.query(`LOAD iceberg`);
        } catch (err) {
          console.warn('Iceberg extension warning:', err);
        }
        break;
      default:
        readFunction = `read_parquet('${s3Path}')`;
    }

    await connRef.current.query(`
      CREATE OR REPLACE TABLE "${cleanTableName}" AS 
      SELECT * FROM ${readFunction}
    `);

    await refreshTables();
  }, [loadHttpfsExtension, refreshTables]);

  return {
    ...state,
    tables,
    runQuery,
    loadFile,
    dropTable,
    refreshTables,
    exportDatabase,
    exportDatabaseAsSQLite,
    importDatabase,
    loadFromUrl,
    loadFromS3,
    db: dbRef.current,
  };
}
