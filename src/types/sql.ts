export interface TranslationOptions {
  uppercaseIdentifiers: boolean;
  convertDistinctToApprox: boolean;
  optimizeForSnowflake: boolean;
  formatOutput: boolean;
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
