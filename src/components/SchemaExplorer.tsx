import { useState } from 'react';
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
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
  Database,
  Table as TableIcon,
  ChevronRight,
  ChevronDown,
  Search,
  Hash,
  Type,
  Calendar,
  ToggleLeft,
  Binary,
  List,
  MapPin,
  Copy,
  Eye,
} from 'lucide-react';
import { toast } from 'sonner';

interface TableInfo {
  name: string;
  columns: { name: string; type: string }[];
  rowCount: number;
}

interface SchemaExplorerProps {
  tables: TableInfo[];
  extensionsLoaded: string[];
  onPreviewTable?: (tableName: string) => void;
}

// Map DuckDB types to icons
function getTypeIcon(type: string) {
  const normalizedType = type.toUpperCase();
  
  if (normalizedType.includes('INT') || normalizedType.includes('DECIMAL') || 
      normalizedType.includes('FLOAT') || normalizedType.includes('DOUBLE') ||
      normalizedType.includes('NUMERIC') || normalizedType.includes('BIGINT') ||
      normalizedType.includes('SMALLINT') || normalizedType.includes('TINYINT')) {
    return <Hash className="w-3 h-3 text-blue-500" />;
  }
  if (normalizedType.includes('VARCHAR') || normalizedType.includes('TEXT') || 
      normalizedType.includes('CHAR') || normalizedType.includes('STRING')) {
    return <Type className="w-3 h-3 text-green-500" />;
  }
  if (normalizedType.includes('DATE') || normalizedType.includes('TIME') || 
      normalizedType.includes('TIMESTAMP')) {
    return <Calendar className="w-3 h-3 text-orange-500" />;
  }
  if (normalizedType.includes('BOOL')) {
    return <ToggleLeft className="w-3 h-3 text-purple-500" />;
  }
  if (normalizedType.includes('BLOB') || normalizedType.includes('BINARY')) {
    return <Binary className="w-3 h-3 text-gray-500" />;
  }
  if (normalizedType.includes('LIST') || normalizedType.includes('ARRAY')) {
    return <List className="w-3 h-3 text-cyan-500" />;
  }
  if (normalizedType.includes('STRUCT') || normalizedType.includes('MAP')) {
    return <MapPin className="w-3 h-3 text-pink-500" />;
  }
  return <Type className="w-3 h-3 text-muted-foreground" />;
}

// Format type for display
function formatType(type: string): string {
  return type.toUpperCase();
}

// Get category for type
function getTypeCategory(type: string): string {
  const normalizedType = type.toUpperCase();
  if (normalizedType.includes('INT') || normalizedType.includes('DECIMAL') || 
      normalizedType.includes('FLOAT') || normalizedType.includes('DOUBLE') ||
      normalizedType.includes('NUMERIC')) {
    return 'Numeric';
  }
  if (normalizedType.includes('VARCHAR') || normalizedType.includes('TEXT') || 
      normalizedType.includes('CHAR')) {
    return 'String';
  }
  if (normalizedType.includes('DATE') || normalizedType.includes('TIME') || 
      normalizedType.includes('TIMESTAMP')) {
    return 'Date/Time';
  }
  if (normalizedType.includes('BOOL')) {
    return 'Boolean';
  }
  return 'Other';
}

export function SchemaExplorer({ tables, extensionsLoaded, onPreviewTable }: SchemaExplorerProps) {
  const [open, setOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedTables, setExpandedTables] = useState<Set<string>>(new Set());

  const toggleTable = (tableName: string) => {
    setExpandedTables(prev => {
      const next = new Set(prev);
      if (next.has(tableName)) {
        next.delete(tableName);
      } else {
        next.add(tableName);
      }
      return next;
    });
  };

  const expandAll = () => {
    setExpandedTables(new Set(tables.map(t => t.name)));
  };

  const collapseAll = () => {
    setExpandedTables(new Set());
  };

  const copyColumnName = (tableName: string, columnName: string) => {
    navigator.clipboard.writeText(`"${tableName}"."${columnName}"`);
    toast.success(`Copied: "${tableName}"."${columnName}"`);
  };

  const copyTableName = (tableName: string) => {
    navigator.clipboard.writeText(`"${tableName}"`);
    toast.success(`Copied: "${tableName}"`);
  };

  // Filter tables and columns based on search
  const filteredTables = tables.filter(table => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    if (table.name.toLowerCase().includes(term)) return true;
    return table.columns.some(col => col.name.toLowerCase().includes(term));
  });

  // Calculate stats
  const totalColumns = tables.reduce((acc, t) => acc + t.columns.length, 0);
  const totalRows = tables.reduce((acc, t) => acc + t.rowCount, 0);

  // Group columns by type category for stats
  const typeStats: Record<string, number> = {};
  tables.forEach(table => {
    table.columns.forEach(col => {
      const category = getTypeCategory(col.type);
      typeStats[category] = (typeStats[category] || 0) + 1;
    });
  });

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="secondary" className="w-full gap-2">
          <Database className="w-4 h-4" />
          Schema Explorer
        </Button>
      </SheetTrigger>
      <SheetContent className="w-[400px] sm:w-[540px] p-0 flex flex-col">
        <SheetHeader className="p-4 pb-0">
          <SheetTitle className="flex items-center gap-2">
            <Database className="w-5 h-5" />
            Database Schema
          </SheetTitle>
        </SheetHeader>

        <div className="p-4 space-y-4 flex-1 flex flex-col min-h-0">
          {/* Stats */}
          <div className="grid grid-cols-3 gap-2">
            <div className="p-2 rounded-md bg-muted/50 text-center">
              <div className="text-lg font-bold">{tables.length}</div>
              <div className="text-[10px] text-muted-foreground uppercase">Tables</div>
            </div>
            <div className="p-2 rounded-md bg-muted/50 text-center">
              <div className="text-lg font-bold">{totalColumns}</div>
              <div className="text-[10px] text-muted-foreground uppercase">Columns</div>
            </div>
            <div className="p-2 rounded-md bg-muted/50 text-center">
              <div className="text-lg font-bold">{totalRows.toLocaleString()}</div>
              <div className="text-[10px] text-muted-foreground uppercase">Total Rows</div>
            </div>
          </div>

          {/* Extensions */}
          {extensionsLoaded.length > 0 && (
            <div className="flex flex-wrap gap-1">
              <span className="text-xs text-muted-foreground">Extensions:</span>
              {extensionsLoaded.map(ext => (
                <Badge key={ext} variant="secondary" className="text-[10px]">
                  {ext}
                </Badge>
              ))}
            </div>
          )}

          {/* Type Distribution */}
          {Object.keys(typeStats).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {Object.entries(typeStats).map(([category, count]) => (
                <Badge key={category} variant="outline" className="text-[10px]">
                  {category}: {count}
                </Badge>
              ))}
            </div>
          )}

          {/* Search and Actions */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search tables & columns..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-8 h-8 text-sm"
              />
            </div>
            <Button variant="ghost" size="sm" onClick={expandAll} className="text-xs h-8">
              Expand
            </Button>
            <Button variant="ghost" size="sm" onClick={collapseAll} className="text-xs h-8">
              Collapse
            </Button>
          </div>

          {/* Tables Tree */}
          <ScrollArea className="flex-1 -mx-4 px-4">
            {filteredTables.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                {tables.length === 0 ? (
                  <>
                    <Database className="w-12 h-12 mx-auto mb-2 opacity-30" />
                    <p>No tables loaded</p>
                    <p className="text-xs mt-1">Upload files or load external data to get started</p>
                  </>
                ) : (
                  <p>No tables or columns match "{searchTerm}"</p>
                )}
              </div>
            ) : (
              <div className="space-y-1">
                {filteredTables.map((table) => {
                  const isExpanded = expandedTables.has(table.name);
                  const matchingColumns = searchTerm 
                    ? table.columns.filter(col => 
                        col.name.toLowerCase().includes(searchTerm.toLowerCase())
                      )
                    : table.columns;

                  return (
                    <Collapsible
                      key={table.name}
                      open={isExpanded}
                      onOpenChange={() => toggleTable(table.name)}
                    >
                      <div className="group rounded-md hover:bg-muted/50 transition-colors">
                        <CollapsibleTrigger className="w-full">
                          <div className="flex items-center gap-2 p-2">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-muted-foreground" />
                            )}
                            <TableIcon className="w-4 h-4 text-primary" />
                            <span className="font-medium text-sm flex-1 text-left truncate">
                              {table.name}
                            </span>
                            <Badge variant="secondary" className="text-[10px] mr-1">
                              {table.columns.length} cols
                            </Badge>
                            <Badge variant="outline" className="text-[10px]">
                              {table.rowCount.toLocaleString()} rows
                            </Badge>
                          </div>
                        </CollapsibleTrigger>
                        
                        {/* Table actions (visible on hover) */}
                        <div className="absolute right-2 top-2 hidden group-hover:flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-6 w-6"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyTableName(table.name);
                            }}
                          >
                            <Copy className="w-3 h-3" />
                          </Button>
                          {onPreviewTable && (
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-6 w-6"
                              onClick={(e) => {
                                e.stopPropagation();
                                onPreviewTable(table.name);
                                setOpen(false);
                              }}
                            >
                              <Eye className="w-3 h-3" />
                            </Button>
                          )}
                        </div>
                      </div>

                      <CollapsibleContent>
                        <div className="ml-6 border-l border-border pl-2 space-y-0.5 pb-2">
                          {(searchTerm && matchingColumns.length < table.columns.length 
                            ? matchingColumns 
                            : table.columns
                          ).map((column) => {
                            const isMatch = searchTerm && 
                              column.name.toLowerCase().includes(searchTerm.toLowerCase());
                            
                            return (
                              <div
                                key={column.name}
                                className={`
                                  group/col flex items-center gap-2 py-1 px-2 rounded-md
                                  hover:bg-muted/50 cursor-pointer transition-colors
                                  ${isMatch ? 'bg-yellow-500/10' : ''}
                                `}
                                onClick={() => copyColumnName(table.name, column.name)}
                              >
                                {getTypeIcon(column.type)}
                                <span className="text-sm flex-1 truncate">{column.name}</span>
                                <span className="text-[10px] text-muted-foreground uppercase font-mono">
                                  {formatType(column.type)}
                                </span>
                                <Copy className="w-3 h-3 opacity-0 group-hover/col:opacity-50" />
                              </div>
                            );
                          })}
                          {searchTerm && matchingColumns.length < table.columns.length && (
                            <div className="text-[10px] text-muted-foreground pl-2 py-1">
                              +{table.columns.length - matchingColumns.length} more columns
                            </div>
                          )}
                        </div>
                      </CollapsibleContent>
                    </Collapsible>
                  );
                })}
              </div>
            )}
          </ScrollArea>

          {/* Quick Reference */}
          <div className="pt-2 border-t border-border">
            <div className="text-[10px] text-muted-foreground space-y-1">
              <div className="font-medium mb-1">Quick Reference</div>
              <div className="flex items-center gap-2">
                <Hash className="w-3 h-3 text-blue-500" />
                <span>Numeric</span>
                <Type className="w-3 h-3 text-green-500 ml-2" />
                <span>String</span>
                <Calendar className="w-3 h-3 text-orange-500 ml-2" />
                <span>Date/Time</span>
              </div>
              <div className="flex items-center gap-2">
                <ToggleLeft className="w-3 h-3 text-purple-500" />
                <span>Boolean</span>
                <List className="w-3 h-3 text-cyan-500 ml-2" />
                <span>Array</span>
                <MapPin className="w-3 h-3 text-pink-500 ml-2" />
                <span>Struct/Map</span>
              </div>
              <p className="mt-2 opacity-60">Click any column to copy its qualified name</p>
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
}
