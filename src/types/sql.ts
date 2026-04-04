export type TargetDialect = 'snowflake' | 'postgres' | 'duckdb' | 'ansi' | 'teradata';

export const TARGET_DIALECTS: { value: TargetDialect; label: string }[] = [
  { value: 'snowflake', label: 'Snowflake' },
  { value: 'postgres', label: 'PostgreSQL' },
  { value: 'duckdb', label: 'DuckDB' },
  { value: 'ansi', label: 'ANSI Standard' },
  { value: 'teradata', label: 'Teradata' },
];

export interface TranslationOptions {
  uppercaseIdentifiers: boolean;
  convertDistinctToApprox: boolean;
  optimizeForSnowflake: boolean;
  formatOutput: boolean;
  targetDialect: TargetDialect;
}

export interface TranslationRequest {
  sql: string;
  options: TranslationOptions;
}

export interface TranslationResponse {
  success: boolean;
  originalSql: string;
  translatedSql: string;
  warnings?: string[];
  errors?: string[];
  astInfo?: {
    tables: string[];
    columns: string[];
    operations: string[];
  };
}

export interface TranslationError {
  message: string;
  line?: number;
  column?: number;
}
