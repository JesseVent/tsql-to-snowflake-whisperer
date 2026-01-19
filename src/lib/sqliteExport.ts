import initSqlJs, { Database } from 'sql.js';

interface TableData {
  name: string;
  columns: { name: string; type: string }[];
  rows: Record<string, any>[];
}

// Map DuckDB types to SQLite types
function mapDuckDBTypeToSQLite(duckdbType: string): string {
  const type = duckdbType.toUpperCase();
  
  if (type.includes('INT') || type.includes('BIGINT') || type.includes('SMALLINT') || type.includes('TINYINT')) {
    return 'INTEGER';
  }
  if (type.includes('FLOAT') || type.includes('DOUBLE') || type.includes('DECIMAL') || type.includes('NUMERIC') || type.includes('REAL')) {
    return 'REAL';
  }
  if (type.includes('BOOL')) {
    return 'INTEGER'; // SQLite uses 0/1 for booleans
  }
  if (type.includes('BLOB') || type.includes('BYTEA')) {
    return 'BLOB';
  }
  // Default to TEXT for VARCHAR, CHAR, DATE, TIME, TIMESTAMP, UUID, JSON, etc.
  return 'TEXT';
}

// Format value for SQLite insertion
function formatValueForSQLite(value: any, sqliteType: string): any {
  if (value === null || value === undefined) {
    return null;
  }
  
  if (sqliteType === 'INTEGER') {
    if (typeof value === 'boolean') {
      return value ? 1 : 0;
    }
    return typeof value === 'number' ? Math.round(value) : parseInt(String(value), 10);
  }
  
  if (sqliteType === 'REAL') {
    return typeof value === 'number' ? value : parseFloat(String(value));
  }
  
  if (sqliteType === 'BLOB') {
    if (value instanceof Uint8Array) {
      return value;
    }
    return new TextEncoder().encode(String(value));
  }
  
  // TEXT - convert to string
  if (typeof value === 'object') {
    return JSON.stringify(value);
  }
  return String(value);
}

export async function exportToSQLite(tables: TableData[]): Promise<Uint8Array> {
  // Initialize sql.js with WASM from CDN
  const SQL = await initSqlJs({
    locateFile: (file: string) => `https://sql.js.org/dist/${file}`,
  });
  
  // Create new database
  const db: Database = new SQL.Database();
  
  try {
    for (const table of tables) {
      // Create table with mapped types
      const columnDefs = table.columns.map(col => {
        const sqliteType = mapDuckDBTypeToSQLite(col.type);
        return `"${col.name}" ${sqliteType}`;
      }).join(', ');
      
      const createTableSQL = `CREATE TABLE "${table.name}" (${columnDefs})`;
      db.run(createTableSQL);
      
      // Insert data in batches
      if (table.rows.length > 0) {
        const placeholders = table.columns.map(() => '?').join(', ');
        const insertSQL = `INSERT INTO "${table.name}" (${table.columns.map(c => `"${c.name}"`).join(', ')}) VALUES (${placeholders})`;
        
        const stmt = db.prepare(insertSQL);
        
        for (const row of table.rows) {
          const values = table.columns.map(col => {
            const sqliteType = mapDuckDBTypeToSQLite(col.type);
            return formatValueForSQLite(row[col.name], sqliteType);
          });
          
          stmt.run(values);
        }
        
        stmt.free();
      }
    }
    
    // Export database as Uint8Array
    const data = db.export();
    return data;
  } finally {
    db.close();
  }
}

export async function createSQLiteBlob(tables: TableData[]): Promise<Blob> {
  const data = await exportToSQLite(tables);
  // Create a new Uint8Array copy to ensure compatibility with Blob
  const copy = new Uint8Array(data.length);
  copy.set(data);
  return new Blob([copy], { type: 'application/x-sqlite3' });
}
