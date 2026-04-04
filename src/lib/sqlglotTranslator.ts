import { TranslationOptions, TranslationResponse, TargetDialect } from '@/types/sql';

function dialectToSqlglot(dialect: TargetDialect): string {
  const map: Record<TargetDialect, string> = {
    snowflake: 'snowflake',
    postgres: 'postgres',
    duckdb: 'duckdb',
    ansi: '',
    teradata: 'teradata',
  };
  return map[dialect] || '';
}

export async function translateWithSQLGlot(
  sql: string,
  options: TranslationOptions,
  runPython: (code: string) => Promise<string>
): Promise<TranslationResponse> {
  const warnings: string[] = [];
  const errors: string[] = [];

  // Escape the SQL for Python string
  const escapedSql = sql
    .replace(/\\/g, '\\\\')
    .replace(/"""/g, '\\"\\"\\"')
    .replace(/\n/g, '\\n');

  const pythonCode = `
import sqlglot
from sqlglot import exp
import json

sql_input = """${escapedSql}"""

warnings = []
errors = []
ast_info = None

try:
    # Parse T-SQL
    parsed = sqlglot.parse(sql_input, read="tsql")
    
    results = []
    for statement in parsed:
        if statement is None:
            continue
            
        # Get AST info from first statement
        if ast_info is None:
            ast_info = {
                "nodeType": type(statement).__name__,
                "tables": [t.name for t in statement.find_all(exp.Table)],
                "columns": [c.name for c in statement.find_all(exp.Column) if c.name],
            }
        
        ${options.uppercaseIdentifiers ? `
        # Convert identifiers to uppercase
        for identifier in statement.find_all(exp.Identifier):
            if identifier.this:
                identifier.set("this", identifier.this.upper())
        for table in statement.find_all(exp.Table):
            if table.this and hasattr(table.this, 'this'):
                table.this.set("this", table.this.this.upper())
        for column in statement.find_all(exp.Column):
            if column.this and hasattr(column.this, 'this'):
                column.this.set("this", column.this.this.upper())
        ` : ''}
        
        ${options.convertDistinctToApprox ? `
        # Convert COUNT(DISTINCT x) to APPROX_COUNT_DISTINCT(x)
        for count_node in list(statement.find_all(exp.Count)):
            if count_node.args.get("distinct"):
                # Get the expression being counted
                count_expr = count_node.this
                # Create APPROX_COUNT_DISTINCT function
                approx_func = exp.Anonymous(
                    this="APPROX_COUNT_DISTINCT",
                    expressions=[count_expr] if count_expr else []
                )
                count_node.replace(approx_func)
                warnings.append("Converted COUNT(DISTINCT) to APPROX_COUNT_DISTINCT for better performance")
        ` : ''}
        
        # Transpile to target dialect
        transpiled = statement.sql(dialect="${dialectToSqlglot(options.targetDialect)}", pretty=${options.formatOutput ? 'True' : 'False'})
        results.append(transpiled)
    
    final_sql = ";\\n\\n".join(results) + ";" if results else ""
    
    ${options.optimizeForSnowflake ? `
    # Add Snowflake-specific optimizations warnings
    if "WITH (NOLOCK)" in sql_input.upper() or "NOLOCK" in sql_input.upper():
        warnings.append("Removed NOLOCK hints (Snowflake uses MVCC, no locking needed)")
    if "GETDATE()" in sql_input.upper():
        warnings.append("Converted GETDATE() to CURRENT_TIMESTAMP()")
    ` : ''}
    
    result = {
        "success": True,
        "translatedSql": final_sql,
        "warnings": list(set(warnings)),
        "errors": errors,
        "ast": ast_info
    }
except Exception as e:
    result = {
        "success": False,
        "translatedSql": "",
        "warnings": warnings,
        "errors": [str(e)],
        "ast": None
    }

json.dumps(result)
`;

  try {
    const resultJson = await runPython(pythonCode);
    const result = JSON.parse(resultJson);
    
    return {
      success: result.success,
      originalSql: sql,
      translatedSql: result.translatedSql,
      warnings: result.warnings,
      errors: result.errors,
      astInfo: result.ast ? {
        tables: result.ast.tables || [],
        columns: result.ast.columns || [],
        operations: [result.ast.nodeType || 'Unknown'],
      } : undefined,
    };
  } catch (error) {
    return {
      success: false,
      originalSql: sql,
      translatedSql: '',
      warnings: [],
      errors: [error instanceof Error ? error.message : 'Translation failed'],
    };
  }
}
