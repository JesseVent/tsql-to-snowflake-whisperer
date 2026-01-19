// SQL Keywords for T-SQL and Snowflake dialects
const SQL_KEYWORDS = new Set([
  // Standard SQL Keywords
  'SELECT', 'FROM', 'WHERE', 'AND', 'OR', 'NOT', 'IN', 'IS', 'NULL', 'AS',
  'JOIN', 'LEFT', 'RIGHT', 'INNER', 'OUTER', 'FULL', 'CROSS', 'ON',
  'GROUP', 'BY', 'ORDER', 'ASC', 'DESC', 'HAVING', 'LIMIT', 'OFFSET',
  'UNION', 'ALL', 'INTERSECT', 'EXCEPT', 'DISTINCT', 'TOP',
  'INSERT', 'INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE', 'TRUNCATE',
  'CREATE', 'ALTER', 'DROP', 'TABLE', 'VIEW', 'INDEX', 'DATABASE', 'SCHEMA',
  'PRIMARY', 'KEY', 'FOREIGN', 'REFERENCES', 'CONSTRAINT', 'UNIQUE', 'DEFAULT',
  'CASE', 'WHEN', 'THEN', 'ELSE', 'END', 'IF', 'EXISTS', 'BETWEEN', 'LIKE',
  'WITH', 'CTE', 'RECURSIVE', 'OVER', 'PARTITION', 'ROWS', 'RANGE',
  'CAST', 'CONVERT', 'COALESCE', 'NULLIF',
  
  // T-SQL specific
  'NOLOCK', 'ROWLOCK', 'HOLDLOCK', 'UPDLOCK', 'TABLOCK',
  'DECLARE', 'BEGIN', 'END', 'EXEC', 'EXECUTE', 'PROCEDURE', 'PROC',
  'FUNCTION', 'RETURNS', 'RETURN', 'GO', 'USE', 'PRINT',
  'TRY', 'CATCH', 'THROW', 'RAISERROR', 'TRANSACTION', 'COMMIT', 'ROLLBACK',
  'IDENTITY', 'OUTPUT', 'MERGE', 'MATCHED', 'PIVOT', 'UNPIVOT',
  'GETDATE', 'DATEADD', 'DATEDIFF', 'DATEPART', 'DATENAME',
  'ISNULL', 'STUFF', 'CHARINDEX', 'PATINDEX', 'LEN', 'SUBSTRING',
  
  // Snowflake specific
  'QUALIFY', 'SAMPLE', 'TABLESAMPLE', 'FLATTEN', 'LATERAL', 'CLONE',
  'STREAM', 'TASK', 'PIPE', 'STAGE', 'FILE', 'FORMAT', 'WAREHOUSE',
  'CURRENT_TIMESTAMP', 'CURRENT_DATE', 'CURRENT_TIME', 'CURRENT_USER',
  'APPROX_COUNT_DISTINCT', 'APPROX_PERCENTILE', 'APPROX_TOP_K',
  'TRY_CAST', 'TRY_TO_NUMBER', 'TRY_TO_DATE', 'TRY_TO_TIMESTAMP',
  'IFF', 'IFNULL', 'NVL', 'NVL2', 'ZEROIFNULL', 'NULLIFZERO',
  'ARRAY_AGG', 'OBJECT_AGG', 'LISTAGG', 'ARRAY_SIZE', 'PARSE_JSON',
  'OBJECT_CONSTRUCT', 'GET', 'GET_PATH', 'ARRAY_SLICE',
  'WITHIN', 'RESPECT', 'IGNORE', 'NULLS', 'FIRST', 'LAST',
]);

const SQL_FUNCTIONS = new Set([
  // Aggregate functions
  'COUNT', 'SUM', 'AVG', 'MIN', 'MAX', 'STDDEV', 'VARIANCE',
  'ROW_NUMBER', 'RANK', 'DENSE_RANK', 'NTILE', 'LAG', 'LEAD',
  'FIRST_VALUE', 'LAST_VALUE', 'NTH_VALUE',
  
  // String functions
  'UPPER', 'LOWER', 'TRIM', 'LTRIM', 'RTRIM', 'REPLACE', 'REVERSE',
  'CONCAT', 'CONCAT_WS', 'LEFT', 'RIGHT', 'REPEAT', 'SPACE',
  'LENGTH', 'CHAR_LENGTH', 'SPLIT', 'SPLIT_PART', 'REGEXP_LIKE',
  'REGEXP_REPLACE', 'REGEXP_SUBSTR', 'TRANSLATE', 'INITCAP',
  
  // Date/time functions
  'DATE', 'TIME', 'TIMESTAMP', 'YEAR', 'MONTH', 'DAY', 'HOUR', 'MINUTE', 'SECOND',
  'EXTRACT', 'DATE_TRUNC', 'DATE_PART', 'ADD_MONTHS', 'MONTHS_BETWEEN',
  'LAST_DAY', 'NEXT_DAY', 'DATEDIFF', 'TIMESTAMPDIFF', 'TO_DATE', 'TO_TIMESTAMP',
  
  // Math functions
  'ABS', 'CEIL', 'CEILING', 'FLOOR', 'ROUND', 'TRUNC', 'MOD', 'POWER', 'SQRT',
  'SIGN', 'RANDOM', 'LOG', 'LN', 'EXP', 'SIN', 'COS', 'TAN',
  
  // Type conversion
  'CAST', 'CONVERT', 'TO_CHAR', 'TO_NUMBER', 'TO_VARCHAR', 'TO_BOOLEAN',
  'TRY_CAST', 'TRY_TO_NUMBER', 'TRY_TO_DATE',
]);

const SQL_OPERATORS = new Set([
  '=', '<>', '!=', '<', '>', '<=', '>=', '+', '-', '*', '/', '%',
  '||', '::', '->', '->>', '@>', '<@', '?', '?|', '?&'
]);

const SQL_TYPES = new Set([
  'INT', 'INTEGER', 'BIGINT', 'SMALLINT', 'TINYINT', 'FLOAT', 'REAL', 'DOUBLE',
  'DECIMAL', 'NUMERIC', 'NUMBER', 'MONEY', 'SMALLMONEY',
  'VARCHAR', 'NVARCHAR', 'CHAR', 'NCHAR', 'TEXT', 'NTEXT', 'STRING',
  'DATE', 'TIME', 'DATETIME', 'DATETIME2', 'TIMESTAMP', 'TIMESTAMP_LTZ', 'TIMESTAMP_NTZ', 'TIMESTAMP_TZ',
  'BOOLEAN', 'BOOL', 'BIT', 'BINARY', 'VARBINARY', 'VARIANT', 'OBJECT', 'ARRAY',
  'GEOGRAPHY', 'GEOMETRY', 'UUID', 'UNIQUEIDENTIFIER'
]);

export interface HighlightedToken {
  text: string;
  type: 'keyword' | 'function' | 'string' | 'number' | 'comment' | 'operator' | 'type' | 'identifier' | 'default';
}

export function tokenizeSql(code: string): HighlightedToken[] {
  const tokens: HighlightedToken[] = [];
  let i = 0;

  while (i < code.length) {
    // Skip whitespace and preserve it
    if (/\s/.test(code[i])) {
      let ws = '';
      while (i < code.length && /\s/.test(code[i])) {
        ws += code[i++];
      }
      tokens.push({ text: ws, type: 'default' });
      continue;
    }

    // Single-line comment
    if (code.slice(i, i + 2) === '--') {
      let comment = '';
      while (i < code.length && code[i] !== '\n') {
        comment += code[i++];
      }
      tokens.push({ text: comment, type: 'comment' });
      continue;
    }

    // Multi-line comment
    if (code.slice(i, i + 2) === '/*') {
      let comment = '';
      while (i < code.length && code.slice(i, i + 2) !== '*/') {
        comment += code[i++];
      }
      if (i < code.length) {
        comment += '*/';
        i += 2;
      }
      tokens.push({ text: comment, type: 'comment' });
      continue;
    }

    // String (single quotes)
    if (code[i] === "'") {
      let str = code[i++];
      while (i < code.length && code[i] !== "'") {
        if (code[i] === "'" && code[i + 1] === "'") {
          str += "''";
          i += 2;
        } else {
          str += code[i++];
        }
      }
      if (i < code.length) str += code[i++];
      tokens.push({ text: str, type: 'string' });
      continue;
    }

    // String (double quotes) - often used for identifiers in some dialects
    if (code[i] === '"') {
      let str = code[i++];
      while (i < code.length && code[i] !== '"') {
        str += code[i++];
      }
      if (i < code.length) str += code[i++];
      tokens.push({ text: str, type: 'identifier' });
      continue;
    }

    // Bracketed identifiers (T-SQL style)
    if (code[i] === '[') {
      let ident = code[i++];
      while (i < code.length && code[i] !== ']') {
        ident += code[i++];
      }
      if (i < code.length) ident += code[i++];
      tokens.push({ text: ident, type: 'identifier' });
      continue;
    }

    // Numbers
    if (/\d/.test(code[i]) || (code[i] === '.' && /\d/.test(code[i + 1]))) {
      let num = '';
      // Integer part
      while (i < code.length && /\d/.test(code[i])) {
        num += code[i++];
      }
      // Decimal part
      if (code[i] === '.' && /\d/.test(code[i + 1])) {
        num += code[i++];
        while (i < code.length && /\d/.test(code[i])) {
          num += code[i++];
        }
      }
      // Scientific notation
      if (code[i] === 'e' || code[i] === 'E') {
        num += code[i++];
        if (code[i] === '+' || code[i] === '-') num += code[i++];
        while (i < code.length && /\d/.test(code[i])) {
          num += code[i++];
        }
      }
      tokens.push({ text: num, type: 'number' });
      continue;
    }

    // Operators (multi-char first)
    let foundOp = false;
    for (const op of ['<>', '!=', '<=', '>=', '||', '::', '->', '->>', '@>', '<@', '?|', '?&']) {
      if (code.slice(i, i + op.length) === op) {
        tokens.push({ text: op, type: 'operator' });
        i += op.length;
        foundOp = true;
        break;
      }
    }
    if (foundOp) continue;

    // Single char operators
    if (SQL_OPERATORS.has(code[i]) || '(),;.'.includes(code[i])) {
      tokens.push({ text: code[i], type: 'operator' });
      i++;
      continue;
    }

    // Words (keywords, functions, identifiers)
    if (/[a-zA-Z_@#]/.test(code[i])) {
      let word = '';
      while (i < code.length && /[a-zA-Z0-9_@#$]/.test(code[i])) {
        word += code[i++];
      }
      const upperWord = word.toUpperCase();
      
      if (SQL_KEYWORDS.has(upperWord)) {
        tokens.push({ text: word, type: 'keyword' });
      } else if (SQL_FUNCTIONS.has(upperWord)) {
        tokens.push({ text: word, type: 'function' });
      } else if (SQL_TYPES.has(upperWord)) {
        tokens.push({ text: word, type: 'type' });
      } else {
        tokens.push({ text: word, type: 'identifier' });
      }
      continue;
    }

    // Unknown character
    tokens.push({ text: code[i++], type: 'default' });
  }

  return tokens;
}

export function highlightSql(code: string): string {
  const tokens = tokenizeSql(code);
  return tokens.map(token => {
    const escaped = token.text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    
    switch (token.type) {
      case 'keyword':
        return `<span class="syntax-keyword">${escaped}</span>`;
      case 'function':
        return `<span class="syntax-function">${escaped}</span>`;
      case 'string':
        return `<span class="syntax-string">${escaped}</span>`;
      case 'number':
        return `<span class="syntax-number">${escaped}</span>`;
      case 'comment':
        return `<span class="syntax-comment">${escaped}</span>`;
      case 'operator':
        return `<span class="syntax-operator">${escaped}</span>`;
      case 'type':
        return `<span class="syntax-keyword">${escaped}</span>`;
      case 'identifier':
        return `<span class="text-foreground">${escaped}</span>`;
      default:
        return escaped;
    }
  }).join('');
}
