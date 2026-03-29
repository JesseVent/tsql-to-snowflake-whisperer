import { useState, useEffect } from 'react';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  Blocks,
  Plus,
  Trash2,
  ArrowUpDown,
  Filter,
  Copy,
  Play,
  ChevronUp,
  ChevronDown,
  Link,
} from 'lucide-react';
import { toast } from 'sonner';

interface TableInfo {
  name: string;
  columns: { name: string; type: string }[];
  rowCount: number;
}

interface WhereCondition {
  id: string;
  column: string;
  operator: string;
  value: string;
  connector: 'AND' | 'OR';
}

interface OrderByClause {
  id: string;
  column: string;
  direction: 'ASC' | 'DESC';
}

interface JoinClause {
  id: string;
  type: 'INNER JOIN' | 'LEFT JOIN' | 'RIGHT JOIN' | 'FULL OUTER JOIN' | 'CROSS JOIN';
  table: string;
  leftColumn: string;
  rightColumn: string;
}

interface QueryBuilderProps {
  tables: TableInfo[];
  onExecuteQuery: (sql: string) => void;
  onInsertQuery: (sql: string) => void;
}

const OPERATORS = [
  { value: '=', label: '= (equals)' },
  { value: '!=', label: '!= (not equals)' },
  { value: '>', label: '> (greater than)' },
  { value: '>=', label: '>= (greater or equal)' },
  { value: '<', label: '< (less than)' },
  { value: '<=', label: '<= (less or equal)' },
  { value: 'LIKE', label: 'LIKE (pattern)' },
  { value: 'ILIKE', label: 'ILIKE (case-insensitive)' },
  { value: 'IN', label: 'IN (list)' },
  { value: 'NOT IN', label: 'NOT IN' },
  { value: 'IS NULL', label: 'IS NULL' },
  { value: 'IS NOT NULL', label: 'IS NOT NULL' },
  { value: 'BETWEEN', label: 'BETWEEN' },
];

const JOIN_TYPES = [
  { value: 'INNER JOIN', label: 'INNER JOIN' },
  { value: 'LEFT JOIN', label: 'LEFT JOIN' },
  { value: 'RIGHT JOIN', label: 'RIGHT JOIN' },
  { value: 'FULL OUTER JOIN', label: 'FULL OUTER JOIN' },
  { value: 'CROSS JOIN', label: 'CROSS JOIN' },
];

function generateId() {
  return Math.random().toString(36).substring(2, 9);
}

export function QueryBuilder({ tables, onExecuteQuery, onInsertQuery }: QueryBuilderProps) {
  const [open, setOpen] = useState(false);
  const [selectedTable, setSelectedTable] = useState<string>('');
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [selectAll, setSelectAll] = useState(true);
  const [whereConditions, setWhereConditions] = useState<WhereCondition[]>([]);
  const [orderByClauses, setOrderByClauses] = useState<OrderByClause[]>([]);
  const [joinClauses, setJoinClauses] = useState<JoinClause[]>([]);
  const [limit, setLimit] = useState<string>('100');
  const [distinct, setDistinct] = useState(false);

  const currentTable = tables.find(t => t.name === selectedTable);

  // All available columns across main table + joined tables
  const allColumns = (() => {
    const cols: { table: string; name: string; type: string; qualified: string }[] = [];
    if (currentTable) {
      currentTable.columns.forEach(c => cols.push({
        table: currentTable.name, name: c.name, type: c.type,
        qualified: joinClauses.length > 0 ? `"${currentTable.name}"."${c.name}"` : `"${c.name}"`,
      }));
    }
    joinClauses.forEach(j => {
      const jt = tables.find(t => t.name === j.table);
      if (jt) {
        jt.columns.forEach(c => cols.push({
          table: jt.name, name: c.name, type: c.type,
          qualified: `"${jt.name}"."${c.name}"`,
        }));
      }
    });
    return cols;
  })();

  useEffect(() => {
    setSelectedColumns([]);
    setSelectAll(true);
    setWhereConditions([]);
    setOrderByClauses([]);
    setJoinClauses([]);
  }, [selectedTable]);

  const toggleColumn = (qualified: string) => {
    setSelectAll(false);
    setSelectedColumns(prev =>
      prev.includes(qualified) ? prev.filter(c => c !== qualified) : [...prev, qualified]
    );
  };

  const toggleSelectAll = () => {
    if (selectAll) {
      setSelectAll(false);
      setSelectedColumns([]);
    } else {
      setSelectAll(true);
      setSelectedColumns([]);
    }
  };

  const addJoin = () => {
    const availableTables = tables.filter(t => t.name !== selectedTable && !joinClauses.some(j => j.table === t.name));
    if (availableTables.length === 0) return;
    const joinTable = availableTables[0];
    setJoinClauses(prev => [
      ...prev,
      {
        id: generateId(),
        type: 'INNER JOIN',
        table: joinTable.name,
        leftColumn: currentTable?.columns[0]?.name || '',
        rightColumn: joinTable.columns[0]?.name || '',
      },
    ]);
  };

  const updateJoin = (id: string, updates: Partial<JoinClause>) => {
    setJoinClauses(prev => prev.map(j => (j.id === id ? { ...j, ...updates } : j)));
  };

  const removeJoin = (id: string) => {
    setJoinClauses(prev => prev.filter(j => j.id !== id));
  };

  const addWhereCondition = () => {
    if (allColumns.length === 0) return;
    setWhereConditions(prev => [
      ...prev,
      {
        id: generateId(),
        column: allColumns[0].qualified,
        operator: '=',
        value: '',
        connector: 'AND',
      },
    ]);
  };

  const updateWhereCondition = (id: string, updates: Partial<WhereCondition>) => {
    setWhereConditions(prev =>
      prev.map(c => (c.id === id ? { ...c, ...updates } : c))
    );
  };

  const removeWhereCondition = (id: string) => {
    setWhereConditions(prev => prev.filter(c => c.id !== id));
  };

  const addOrderBy = () => {
    if (allColumns.length === 0) return;
    setOrderByClauses(prev => [
      ...prev,
      {
        id: generateId(),
        column: allColumns[0].qualified,
        direction: 'ASC',
      },
    ]);
  };

  const updateOrderBy = (id: string, updates: Partial<OrderByClause>) => {
    setOrderByClauses(prev =>
      prev.map(o => (o.id === id ? { ...o, ...updates } : o))
    );
  };

  const removeOrderBy = (id: string) => {
    setOrderByClauses(prev => prev.filter(o => o.id !== id));
  };

  const moveOrderBy = (id: string, direction: 'up' | 'down') => {
    setOrderByClauses(prev => {
      const index = prev.findIndex(o => o.id === id);
      if (
        (direction === 'up' && index === 0) ||
        (direction === 'down' && index === prev.length - 1)
      ) {
        return prev;
      }
      const newIndex = direction === 'up' ? index - 1 : index + 1;
      const newClauses = [...prev];
      [newClauses[index], newClauses[newIndex]] = [newClauses[newIndex], newClauses[index]];
      return newClauses;
    });
  };

  const buildQuery = (): string => {
    if (!selectedTable) return '';

    const parts: string[] = [];
    const hasJoins = joinClauses.length > 0;

    // SELECT
    const columnsStr = selectAll
      ? '*'
      : selectedColumns.length > 0
        ? selectedColumns.join(', ')
        : '*';
    parts.push(`SELECT${distinct ? ' DISTINCT' : ''} ${columnsStr}`);

    // FROM
    parts.push(`FROM "${selectedTable}"`);

    // JOINs
    joinClauses.forEach(j => {
      if (j.type === 'CROSS JOIN') {
        parts.push(`CROSS JOIN "${j.table}"`);
      } else {
        parts.push(`${j.type} "${j.table}" ON "${selectedTable}"."${j.leftColumn}" = "${j.table}"."${j.rightColumn}"`);
      }
    });

    // WHERE
    if (whereConditions.length > 0) {
      const whereParts: string[] = [];
      whereConditions.forEach((cond, index) => {
        let condStr = '';
        const colRef = cond.column;

        if (cond.operator === 'IS NULL' || cond.operator === 'IS NOT NULL') {
          condStr = `${colRef} ${cond.operator}`;
        } else if (cond.operator === 'IN' || cond.operator === 'NOT IN') {
          const values = cond.value.split(',').map(v => {
            const trimmed = v.trim();
            return isNaN(Number(trimmed)) ? `'${trimmed}'` : trimmed;
          });
          condStr = `${colRef} ${cond.operator} (${values.join(', ')})`;
        } else if (cond.operator === 'BETWEEN') {
          const bParts = cond.value.split(/\s+AND\s+|,/).map(v => v.trim());
          if (bParts.length >= 2) {
            const v1 = isNaN(Number(bParts[0])) ? `'${bParts[0]}'` : bParts[0];
            const v2 = isNaN(Number(bParts[1])) ? `'${bParts[1]}'` : bParts[1];
            condStr = `${colRef} BETWEEN ${v1} AND ${v2}`;
          } else {
            condStr = `${colRef} BETWEEN ${cond.value}`;
          }
        } else {
          const value = isNaN(Number(cond.value)) ? `'${cond.value}'` : cond.value;
          condStr = `${colRef} ${cond.operator} ${value}`;
        }

        if (index === 0) {
          whereParts.push(condStr);
        } else {
          whereParts.push(`${cond.connector} ${condStr}`);
        }
      });
      parts.push(`WHERE ${whereParts.join(' ')}`);
    }

    // ORDER BY
    if (orderByClauses.length > 0) {
      const orderParts = orderByClauses.map(o => `${o.column} ${o.direction}`);
      parts.push(`ORDER BY ${orderParts.join(', ')}`);
    }

    // LIMIT
    if (limit && parseInt(limit) > 0) {
      parts.push(`LIMIT ${parseInt(limit)}`);
    }

    return parts.join('\n');
  };

  const query = buildQuery();

  const handleCopy = () => {
    if (!query) return;
    navigator.clipboard.writeText(query);
    toast.success('Query copied to clipboard');
  };

  const handleInsert = () => {
    if (!query) return;
    onInsertQuery(query);
    setOpen(false);
    toast.success('Query inserted into editor');
  };

  const handleExecute = () => {
    if (!query) return;
    onExecuteQuery(query);
    setOpen(false);
  };

  const resetBuilder = () => {
    setSelectedTable('');
    setSelectedColumns([]);
    setSelectAll(true);
    setWhereConditions([]);
    setOrderByClauses([]);
    setJoinClauses([]);
    setLimit('100');
    setDistinct(false);
  };

  const availableJoinTables = tables.filter(
    t => t.name !== selectedTable && !joinClauses.some(j => j.table === t.name)
  );

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="secondary" className="w-full gap-2">
          <Blocks className="w-4 h-4" />
          Query Builder
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[480px] sm:w-[600px] p-0 flex flex-col">
        <SheetHeader className="p-4 pb-0">
          <SheetTitle className="flex items-center gap-2">
            <Blocks className="w-5 h-5" />
            Visual Query Builder
          </SheetTitle>
        </SheetHeader>

        <div className="flex-1 flex flex-col min-h-0 p-4 pt-2">
          <ScrollArea className="flex-1 -mx-4 px-4">
            <div className="space-y-4">
              {/* Table Selection */}
              <div className="space-y-2">
                <Label className="text-sm font-medium">Select Table</Label>
                <Select value={selectedTable} onValueChange={setSelectedTable}>
                  <SelectTrigger>
                    <SelectValue placeholder="Choose a table..." />
                  </SelectTrigger>
                  <SelectContent className="bg-background border">
                    {tables.map(table => (
                      <SelectItem key={table.name} value={table.name}>
                        <span className="flex items-center gap-2">
                          {table.name}
                          <Badge variant="secondary" className="text-[10px]">
                            {table.rowCount.toLocaleString()} rows
                          </Badge>
                        </span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {currentTable && (
                <>
                  <Separator />

                  {/* JOIN Clauses */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-medium flex items-center gap-1.5">
                        <Link className="w-3.5 h-3.5" />
                        JOIN Tables
                      </Label>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={addJoin}
                        disabled={availableJoinTables.length === 0}
                        className="h-7 text-xs"
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Add
                      </Button>
                    </div>

                    {joinClauses.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">
                        No joins. Click "Add" to combine tables.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {joinClauses.map(join => {
                          const joinTable = tables.find(t => t.name === join.table);
                          return (
                            <div key={join.id} className="p-2 rounded-md border bg-muted/30 space-y-1.5">
                              <div className="flex items-center gap-1.5">
                                <Select
                                  value={join.type}
                                  onValueChange={(v) => updateJoin(join.id, { type: v as JoinClause['type'] })}
                                >
                                  <SelectTrigger className="w-40 h-7 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="bg-background border">
                                    {JOIN_TYPES.map(jt => (
                                      <SelectItem key={jt.value} value={jt.value}>
                                        {jt.label}
                                      </SelectItem>
                                    ))}
                                  </SelectContent>
                                </Select>
                                <Select
                                  value={join.table}
                                  onValueChange={(v) => {
                                    const newTable = tables.find(t => t.name === v);
                                    updateJoin(join.id, {
                                      table: v,
                                      rightColumn: newTable?.columns[0]?.name || '',
                                    });
                                  }}
                                >
                                  <SelectTrigger className="flex-1 h-7 text-xs">
                                    <SelectValue />
                                  </SelectTrigger>
                                  <SelectContent className="bg-background border">
                                    {tables
                                      .filter(t => t.name !== selectedTable && (t.name === join.table || !joinClauses.some(j => j.table === t.name)))
                                      .map(t => (
                                        <SelectItem key={t.name} value={t.name}>
                                          {t.name}
                                        </SelectItem>
                                      ))}
                                  </SelectContent>
                                </Select>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => removeJoin(join.id)}
                                  className="h-7 w-7 text-muted-foreground hover:text-destructive"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </Button>
                              </div>
                              {join.type !== 'CROSS JOIN' && (
                                <div className="flex items-center gap-1.5 text-xs">
                                  <span className="text-muted-foreground whitespace-nowrap">ON</span>
                                  <Select
                                    value={join.leftColumn}
                                    onValueChange={(v) => updateJoin(join.id, { leftColumn: v })}
                                  >
                                    <SelectTrigger className="flex-1 h-7 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="bg-background border">
                                      {currentTable.columns.map(col => (
                                        <SelectItem key={col.name} value={col.name}>
                                          {selectedTable}.{col.name}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                  <span className="text-muted-foreground">=</span>
                                  <Select
                                    value={join.rightColumn}
                                    onValueChange={(v) => updateJoin(join.id, { rightColumn: v })}
                                  >
                                    <SelectTrigger className="flex-1 h-7 text-xs">
                                      <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className="bg-background border">
                                      {(joinTable?.columns || []).map(col => (
                                        <SelectItem key={col.name} value={col.name}>
                                          {join.table}.{col.name}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <Separator />

                  {/* Column Selection */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-medium">Select Columns</Label>
                      <div className="flex items-center gap-2">
                        <Checkbox
                          id="distinct"
                          checked={distinct}
                          onCheckedChange={(checked) => setDistinct(!!checked)}
                        />
                        <Label htmlFor="distinct" className="text-xs cursor-pointer">
                          DISTINCT
                        </Label>
                      </div>
                    </div>
                    <div className="max-h-48 overflow-y-auto p-2 rounded-md border bg-muted/30 space-y-1">
                      <div className="pb-1 border-b mb-1">
                        <div className="flex items-center gap-2">
                          <Checkbox
                            id="select-all"
                            checked={selectAll}
                            onCheckedChange={() => toggleSelectAll()}
                          />
                          <Label htmlFor="select-all" className="text-xs cursor-pointer font-medium">
                            SELECT * (all columns)
                          </Label>
                        </div>
                      </div>
                      {joinClauses.length > 0 ? (
                        // Group by table when joins exist
                        <>
                          <div className="text-[10px] uppercase text-muted-foreground font-semibold mt-1">{selectedTable}</div>
                          <div className="grid grid-cols-2 gap-1">
                            {allColumns.filter(c => c.table === selectedTable).map(col => (
                              <div key={col.qualified} className="flex items-center gap-2">
                                <Checkbox
                                  id={`col-${col.qualified}`}
                                  checked={!selectAll && selectedColumns.includes(col.qualified)}
                                  disabled={selectAll}
                                  onCheckedChange={() => toggleColumn(col.qualified)}
                                />
                                <Label
                                  htmlFor={`col-${col.qualified}`}
                                  className={`text-xs cursor-pointer truncate ${selectAll ? 'opacity-50' : ''}`}
                                  title={`${col.qualified} (${col.type})`}
                                >
                                  {col.name}
                                </Label>
                              </div>
                            ))}
                          </div>
                          {joinClauses.map(j => (
                            <div key={j.table}>
                              <div className="text-[10px] uppercase text-muted-foreground font-semibold mt-2">{j.table}</div>
                              <div className="grid grid-cols-2 gap-1">
                                {allColumns.filter(c => c.table === j.table).map(col => (
                                  <div key={col.qualified} className="flex items-center gap-2">
                                    <Checkbox
                                      id={`col-${col.qualified}`}
                                      checked={!selectAll && selectedColumns.includes(col.qualified)}
                                      disabled={selectAll}
                                      onCheckedChange={() => toggleColumn(col.qualified)}
                                    />
                                    <Label
                                      htmlFor={`col-${col.qualified}`}
                                      className={`text-xs cursor-pointer truncate ${selectAll ? 'opacity-50' : ''}`}
                                      title={`${col.qualified} (${col.type})`}
                                    >
                                      {col.name}
                                    </Label>
                                  </div>
                                ))}
                              </div>
                            </div>
                          ))}
                        </>
                      ) : (
                        <div className="grid grid-cols-2 gap-1">
                          {allColumns.map(col => (
                            <div key={col.qualified} className="flex items-center gap-2">
                              <Checkbox
                                id={`col-${col.qualified}`}
                                checked={!selectAll && selectedColumns.includes(col.qualified)}
                                disabled={selectAll}
                                onCheckedChange={() => toggleColumn(col.qualified)}
                              />
                              <Label
                                htmlFor={`col-${col.qualified}`}
                                className={`text-xs cursor-pointer truncate ${selectAll ? 'opacity-50' : ''}`}
                                title={`${col.name} (${col.type})`}
                              >
                                {col.name}
                              </Label>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <Separator />

                  {/* WHERE Conditions */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-medium flex items-center gap-1.5">
                        <Filter className="w-3.5 h-3.5" />
                        WHERE Conditions
                      </Label>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={addWhereCondition}
                        className="h-7 text-xs"
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Add
                      </Button>
                    </div>

                    {whereConditions.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">
                        No filter conditions. Click "Add" to filter results.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {whereConditions.map((cond, index) => (
                          <div key={cond.id} className="flex items-center gap-1.5 p-2 rounded-md border bg-muted/30">
                            {index > 0 && (
                              <Select
                                value={cond.connector}
                                onValueChange={(v) => updateWhereCondition(cond.id, { connector: v as 'AND' | 'OR' })}
                              >
                                <SelectTrigger className="w-16 h-7 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent className="bg-background border">
                                  <SelectItem value="AND">AND</SelectItem>
                                  <SelectItem value="OR">OR</SelectItem>
                                </SelectContent>
                              </Select>
                            )}
                            <Select
                              value={cond.column}
                              onValueChange={(v) => updateWhereCondition(cond.id, { column: v })}
                            >
                              <SelectTrigger className="flex-1 h-7 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-background border">
                                {allColumns.map(col => (
                                  <SelectItem key={col.qualified} value={col.qualified}>
                                    {joinClauses.length > 0 ? `${col.table}.${col.name}` : col.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select
                              value={cond.operator}
                              onValueChange={(v) => updateWhereCondition(cond.id, { operator: v })}
                            >
                              <SelectTrigger className="w-28 h-7 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-background border">
                                {OPERATORS.map(op => (
                                  <SelectItem key={op.value} value={op.value}>
                                    {op.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            {cond.operator !== 'IS NULL' && cond.operator !== 'IS NOT NULL' && (
                              <Input
                                value={cond.value}
                                onChange={(e) => updateWhereCondition(cond.id, { value: e.target.value })}
                                placeholder={
                                  cond.operator === 'IN' || cond.operator === 'NOT IN'
                                    ? 'a, b, c'
                                    : cond.operator === 'BETWEEN'
                                      ? 'min, max'
                                      : 'value'
                                }
                                className="flex-1 h-7 text-xs"
                              />
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => removeWhereCondition(cond.id)}
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <Separator />

                  {/* ORDER BY */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-medium flex items-center gap-1.5">
                        <ArrowUpDown className="w-3.5 h-3.5" />
                        ORDER BY
                      </Label>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={addOrderBy}
                        className="h-7 text-xs"
                      >
                        <Plus className="w-3 h-3 mr-1" />
                        Add
                      </Button>
                    </div>

                    {orderByClauses.length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">
                        No ordering. Click "Add" to sort results.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        {orderByClauses.map((order, index) => (
                          <div key={order.id} className="flex items-center gap-1.5 p-2 rounded-md border bg-muted/30">
                            <span className="text-xs text-muted-foreground w-4">{index + 1}.</span>
                            <Select
                              value={order.column}
                              onValueChange={(v) => updateOrderBy(order.id, { column: v })}
                            >
                              <SelectTrigger className="flex-1 h-7 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-background border">
                                {allColumns.map(col => (
                                  <SelectItem key={col.qualified} value={col.qualified}>
                                    {joinClauses.length > 0 ? `${col.table}.${col.name}` : col.name}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <Select
                              value={order.direction}
                              onValueChange={(v) => updateOrderBy(order.id, { direction: v as 'ASC' | 'DESC' })}
                            >
                              <SelectTrigger className="w-20 h-7 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent className="bg-background border">
                                <SelectItem value="ASC">ASC ↑</SelectItem>
                                <SelectItem value="DESC">DESC ↓</SelectItem>
                              </SelectContent>
                            </Select>
                            <div className="flex flex-col">
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => moveOrderBy(order.id, 'up')}
                                disabled={index === 0}
                                className="h-3.5 w-5 text-muted-foreground"
                              >
                                <ChevronUp className="w-3 h-3" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => moveOrderBy(order.id, 'down')}
                                disabled={index === orderByClauses.length - 1}
                                className="h-3.5 w-5 text-muted-foreground"
                              >
                                <ChevronDown className="w-3 h-3" />
                              </Button>
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => removeOrderBy(order.id)}
                              className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <Separator />

                  {/* LIMIT */}
                  <div className="space-y-2">
                    <Label className="text-sm font-medium">LIMIT</Label>
                    <Input
                      type="number"
                      value={limit}
                      onChange={(e) => setLimit(e.target.value)}
                      placeholder="No limit"
                      min={0}
                      className="w-32 h-8"
                    />
                  </div>
                </>
              )}

              <Separator />

              {/* Generated Query Preview */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-sm font-medium">Generated Query</Label>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={resetBuilder}
                    className="h-7 text-xs"
                  >
                    Reset
                  </Button>
                </div>
                <pre className="p-3 rounded-md bg-muted/50 border text-xs font-mono overflow-x-auto min-h-[60px]">
                  {query || '-- Select a table to start building your query'}
                </pre>
              </div>
            </div>
          </ScrollArea>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 pt-4 border-t mt-4">
            <Button
              variant="outline"
              onClick={handleCopy}
              disabled={!query}
              className="gap-1.5"
            >
              <Copy className="w-4 h-4" />
              Copy
            </Button>
            <Button
              variant="secondary"
              onClick={handleInsert}
              disabled={!query}
              className="gap-1.5"
            >
              Insert
            </Button>
            <Button
              onClick={handleExecute}
              disabled={!query}
              className="gap-1.5 flex-1"
            >
              <Play className="w-4 h-4" />
              Execute
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
