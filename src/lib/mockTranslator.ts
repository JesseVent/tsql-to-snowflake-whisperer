import { TranslationOptions, TranslationResponse } from "@/types/sql";

// Mock translator for demo - replace with actual FastAPI backend call
export function mockTranslate(sql: string, options: TranslationOptions): TranslationResponse {
  if (!sql.trim()) {
    return {
      success: false,
      originalSql: sql,
      translatedSql: "",
      errors: ["No SQL provided"],
    };
  }

  let translated = sql;
  const warnings: string[] = [];
  const tables: string[] = [];
  const columns: string[] = [];
  const operations: string[] = [];

  // Uppercase identifiers
  if (options.uppercaseIdentifiers) {
    // Simple regex to find table/column names (this is a mock - real implementation uses SQLGlot AST)
    translated = translated.replace(/\b(SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|OUTER|ON|AND|OR|IN|NOT|NULL|IS|AS|ORDER|BY|GROUP|HAVING|LIMIT|OFFSET|DISTINCT|COUNT|SUM|AVG|MIN|MAX|TOP|WITH|NOLOCK|GETDATE|DATEADD|DATEDIFF|ISNULL|COALESCE|CONVERT|CAST|VARCHAR|INT|BIGINT|DECIMAL|FLOAT|DATETIME|DATE|TIME)\b/gi, 
      (match) => match.toUpperCase()
    );
  }

  // Convert T-SQL specific syntax to Snowflake
  // TOP N -> LIMIT N
  translated = translated.replace(/\bTOP\s+(\d+)\b/gi, (_, n) => {
    warnings.push(`Converted TOP ${n} to LIMIT ${n}`);
    return `/* TOP ${n} converted */ `;
  });
  
  // Add LIMIT at end if TOP was used
  const topMatch = sql.match(/\bTOP\s+(\d+)\b/i);
  if (topMatch && !translated.match(/\bLIMIT\b/i)) {
    translated = translated.replace(/;?\s*$/, ` LIMIT ${topMatch[1]};`);
  }

  // WITH (NOLOCK) -> removed (Snowflake doesn't need it)
  translated = translated.replace(/\s+WITH\s*\(\s*NOLOCK\s*\)/gi, () => {
    warnings.push("Removed WITH (NOLOCK) - Snowflake uses MVCC");
    return "";
  });

  // GETDATE() -> CURRENT_TIMESTAMP()
  translated = translated.replace(/\bGETDATE\s*\(\s*\)/gi, () => {
    warnings.push("Converted GETDATE() to CURRENT_TIMESTAMP()");
    return "CURRENT_TIMESTAMP()";
  });

  // ISNULL -> COALESCE (Snowflake supports both, but COALESCE is standard)
  translated = translated.replace(/\bISNULL\s*\(/gi, () => {
    warnings.push("Converted ISNULL() to COALESCE()");
    return "COALESCE(";
  });

  // DATEADD -> DATEADD (same in Snowflake, but syntax might differ)
  if (/\bDATEADD\b/i.test(translated)) {
    warnings.push("Review DATEADD syntax - Snowflake uses DATEADD(part, amount, date)");
  }

  // Convert SELECT DISTINCT to APPROX_COUNT_DISTINCT if counting
  if (options.convertDistinctToApprox) {
    translated = translated.replace(
      /\bCOUNT\s*\(\s*DISTINCT\s+([^)]+)\)/gi,
      (_, col) => {
        warnings.push(`Converted COUNT(DISTINCT ${col}) to APPROX_COUNT_DISTINCT(${col})`);
        return `APPROX_COUNT_DISTINCT(${col.toUpperCase()})`;
      }
    );
  }

  // Square brackets to double quotes for identifiers
  translated = translated.replace(/\[([^\]]+)\]/g, (_, name) => {
    const upperName = options.uppercaseIdentifiers ? name.toUpperCase() : name;
    return `"${upperName}"`;
  });

  // Extract operations
  if (/\bSELECT\b/i.test(sql)) operations.push("SELECT");
  if (/\bINSERT\b/i.test(sql)) operations.push("INSERT");
  if (/\bUPDATE\b/i.test(sql)) operations.push("UPDATE");
  if (/\bDELETE\b/i.test(sql)) operations.push("DELETE");
  if (/\bJOIN\b/i.test(sql)) operations.push("JOIN");
  if (/\bGROUP BY\b/i.test(sql)) operations.push("GROUP BY");

  // Format output
  if (options.formatOutput) {
    translated = formatSQL(translated);
  }

  return {
    success: true,
    originalSql: sql,
    translatedSql: translated.trim(),
    warnings: warnings.length > 0 ? warnings : undefined,
    astInfo: {
      tables,
      columns,
      operations,
    },
  };
}

function formatSQL(sql: string): string {
  // Basic SQL formatting
  const keywords = ['SELECT', 'FROM', 'WHERE', 'JOIN', 'LEFT JOIN', 'RIGHT JOIN', 'INNER JOIN', 
                    'ON', 'AND', 'OR', 'ORDER BY', 'GROUP BY', 'HAVING', 'LIMIT', 'OFFSET'];
  
  let formatted = sql;
  
  // Add newlines before major keywords
  keywords.forEach(kw => {
    const regex = new RegExp(`\\s+(${kw})\\s+`, 'gi');
    formatted = formatted.replace(regex, `\n${kw} `);
  });
  
  // Clean up multiple spaces
  formatted = formatted.replace(/  +/g, ' ');
  
  return formatted.trim();
}
