import { useState, useCallback } from 'react';
import { faker } from '@faker-js/faker';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Badge } from '@/components/ui/badge';
import { Loader2, Wand2, Database, Sparkles } from 'lucide-react';
import { toast } from 'sonner';

interface FakeDataGeneratorProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  runQuery: (sql: string) => Promise<any>;
  onComplete: () => void;
}

interface ColumnDef {
  name: string;
  type: string;
  fakerType: string;
}

const FAKER_TYPES = [
  { value: 'auto', label: 'Auto-detect', category: 'General' },
  { value: 'uuid', label: 'UUID', category: 'General' },
  { value: 'firstName', label: 'First Name', category: 'Person' },
  { value: 'lastName', label: 'Last Name', category: 'Person' },
  { value: 'fullName', label: 'Full Name', category: 'Person' },
  { value: 'email', label: 'Email', category: 'Contact' },
  { value: 'phone', label: 'Phone', category: 'Contact' },
  { value: 'company', label: 'Company', category: 'Business' },
  { value: 'jobTitle', label: 'Job Title', category: 'Business' },
  { value: 'department', label: 'Department', category: 'Business' },
  { value: 'street', label: 'Street Address', category: 'Address' },
  { value: 'city', label: 'City', category: 'Address' },
  { value: 'state', label: 'State', category: 'Address' },
  { value: 'country', label: 'Country', category: 'Address' },
  { value: 'zipCode', label: 'Zip Code', category: 'Address' },
  { value: 'latitude', label: 'Latitude', category: 'Address' },
  { value: 'longitude', label: 'Longitude', category: 'Address' },
  { value: 'price', label: 'Price', category: 'Commerce' },
  { value: 'product', label: 'Product Name', category: 'Commerce' },
  { value: 'productDescription', label: 'Product Description', category: 'Commerce' },
  { value: 'quantity', label: 'Quantity (1-100)', category: 'Commerce' },
  { value: 'date', label: 'Date', category: 'Date' },
  { value: 'pastDate', label: 'Past Date', category: 'Date' },
  { value: 'futureDate', label: 'Future Date', category: 'Date' },
  { value: 'recentDate', label: 'Recent Date', category: 'Date' },
  { value: 'boolean', label: 'Boolean', category: 'General' },
  { value: 'integer', label: 'Integer (1-1000)', category: 'Number' },
  { value: 'decimal', label: 'Decimal', category: 'Number' },
  { value: 'percentage', label: 'Percentage', category: 'Number' },
  { value: 'word', label: 'Word', category: 'Text' },
  { value: 'sentence', label: 'Sentence', category: 'Text' },
  { value: 'paragraph', label: 'Paragraph', category: 'Text' },
  { value: 'url', label: 'URL', category: 'Internet' },
  { value: 'avatar', label: 'Avatar URL', category: 'Internet' },
  { value: 'username', label: 'Username', category: 'Internet' },
  { value: 'ipAddress', label: 'IP Address', category: 'Internet' },
  { value: 'color', label: 'Color (Hex)', category: 'General' },
  { value: 'fileName', label: 'File Name', category: 'System' },
  { value: 'mimeType', label: 'MIME Type', category: 'System' },
];

const SAMPLE_DDL = `CREATE TABLE customers (
  id INTEGER PRIMARY KEY,
  first_name VARCHAR,
  last_name VARCHAR,
  email VARCHAR,
  phone VARCHAR,
  city VARCHAR,
  created_at DATE
);

CREATE TABLE orders (
  id INTEGER PRIMARY KEY,
  customer_id INTEGER,
  product_name VARCHAR,
  quantity INTEGER,
  price DECIMAL,
  order_date DATE
);`;

function generateFakeValue(fakerType: string, sqlType: string): any {
  const type = fakerType === 'auto' ? detectFakerType(sqlType, '') : fakerType;
  
  switch (type) {
    case 'uuid': return faker.string.uuid();
    case 'firstName': return faker.person.firstName();
    case 'lastName': return faker.person.lastName();
    case 'fullName': return faker.person.fullName();
    case 'email': return faker.internet.email();
    case 'phone': return faker.phone.number();
    case 'company': return faker.company.name();
    case 'jobTitle': return faker.person.jobTitle();
    case 'department': return faker.commerce.department();
    case 'street': return faker.location.streetAddress();
    case 'city': return faker.location.city();
    case 'state': return faker.location.state();
    case 'country': return faker.location.country();
    case 'zipCode': return faker.location.zipCode();
    case 'latitude': return faker.location.latitude();
    case 'longitude': return faker.location.longitude();
    case 'price': return parseFloat(faker.commerce.price({ min: 1, max: 1000 }));
    case 'product': return faker.commerce.productName();
    case 'productDescription': return faker.commerce.productDescription();
    case 'quantity': return faker.number.int({ min: 1, max: 100 });
    case 'date': return faker.date.anytime().toISOString().split('T')[0];
    case 'pastDate': return faker.date.past().toISOString().split('T')[0];
    case 'futureDate': return faker.date.future().toISOString().split('T')[0];
    case 'recentDate': return faker.date.recent().toISOString().split('T')[0];
    case 'boolean': return faker.datatype.boolean();
    case 'integer': return faker.number.int({ min: 1, max: 1000 });
    case 'decimal': return faker.number.float({ min: 0, max: 10000, fractionDigits: 2 });
    case 'percentage': return faker.number.float({ min: 0, max: 100, fractionDigits: 2 });
    case 'word': return faker.lorem.word();
    case 'sentence': return faker.lorem.sentence();
    case 'paragraph': return faker.lorem.paragraph();
    case 'url': return faker.internet.url();
    case 'avatar': return faker.image.avatar();
    case 'username': return faker.internet.username();
    case 'ipAddress': return faker.internet.ip();
    case 'color': return faker.color.rgb();
    case 'fileName': return faker.system.fileName();
    case 'mimeType': return faker.system.mimeType();
    default:
      // Fallback based on SQL type
      if (sqlType.includes('INT')) return faker.number.int({ min: 1, max: 10000 });
      if (sqlType.includes('DECIMAL') || sqlType.includes('FLOAT') || sqlType.includes('DOUBLE')) 
        return faker.number.float({ min: 0, max: 10000, fractionDigits: 2 });
      if (sqlType.includes('BOOL')) return faker.datatype.boolean();
      if (sqlType.includes('DATE') || sqlType.includes('TIME')) 
        return faker.date.recent().toISOString().split('T')[0];
      return faker.lorem.word();
  }
}

function detectFakerType(sqlType: string, columnName: string): string {
  const name = columnName.toLowerCase();
  
  // Check column name patterns
  if (name === 'id' || name.endsWith('_id')) return 'integer';
  if (name.includes('first_name') || name === 'firstname') return 'firstName';
  if (name.includes('last_name') || name === 'lastname') return 'lastName';
  if (name.includes('name') && !name.includes('product')) return 'fullName';
  if (name.includes('email')) return 'email';
  if (name.includes('phone') || name.includes('mobile')) return 'phone';
  if (name.includes('company') || name.includes('organization')) return 'company';
  if (name.includes('job') || name.includes('title') || name.includes('position')) return 'jobTitle';
  if (name.includes('department') || name.includes('dept')) return 'department';
  if (name.includes('street') || name.includes('address')) return 'street';
  if (name.includes('city')) return 'city';
  if (name.includes('state') || name.includes('province')) return 'state';
  if (name.includes('country')) return 'country';
  if (name.includes('zip') || name.includes('postal')) return 'zipCode';
  if (name.includes('lat')) return 'latitude';
  if (name.includes('lon') || name.includes('lng')) return 'longitude';
  if (name.includes('price') || name.includes('cost') || name.includes('amount')) return 'price';
  if (name.includes('product')) return 'product';
  if (name.includes('description') || name.includes('desc')) return 'productDescription';
  if (name.includes('quantity') || name.includes('qty') || name.includes('count')) return 'quantity';
  if (name.includes('date') || name.includes('_at') || name.includes('time')) return 'date';
  if (name.includes('created') || name.includes('updated')) return 'recentDate';
  if (name.includes('url') || name.includes('link') || name.includes('website')) return 'url';
  if (name.includes('avatar') || name.includes('image') || name.includes('photo')) return 'avatar';
  if (name.includes('username') || name.includes('user_name')) return 'username';
  if (name.includes('ip')) return 'ipAddress';
  if (name.includes('color') || name.includes('colour')) return 'color';
  if (name.includes('active') || name.includes('enabled') || name.includes('is_')) return 'boolean';
  
  // Fallback to SQL type
  const type = sqlType.toUpperCase();
  if (type.includes('UUID')) return 'uuid';
  if (type.includes('INT')) return 'integer';
  if (type.includes('DECIMAL') || type.includes('FLOAT') || type.includes('DOUBLE') || type.includes('NUMERIC')) return 'decimal';
  if (type.includes('BOOL')) return 'boolean';
  if (type.includes('DATE') || type.includes('TIME')) return 'date';
  
  return 'word';
}

function parseDDL(ddl: string): { tableName: string; columns: ColumnDef[] }[] {
  const tables: { tableName: string; columns: ColumnDef[] }[] = [];
  
  // Match CREATE TABLE statements
  const createTableRegex = /CREATE\s+(?:OR\s+REPLACE\s+)?TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?["']?(\w+)["']?\s*\(([\s\S]*?)\);/gi;
  
  let match;
  while ((match = createTableRegex.exec(ddl)) !== null) {
    const tableName = match[1];
    const columnsStr = match[2];
    
    const columns: ColumnDef[] = [];
    const columnLines = columnsStr.split(',').map(l => l.trim()).filter(l => l);
    
    for (const line of columnLines) {
      // Skip constraints
      if (/^\s*(PRIMARY|FOREIGN|UNIQUE|CHECK|CONSTRAINT)/i.test(line)) continue;
      
      // Parse column: name TYPE [constraints]
      const colMatch = line.match(/["']?(\w+)["']?\s+(\w+(?:\([^)]+\))?)/i);
      if (colMatch) {
        const name = colMatch[1];
        const type = colMatch[2].toUpperCase();
        columns.push({
          name,
          type,
          fakerType: detectFakerType(type, name),
        });
      }
    }
    
    if (columns.length > 0) {
      tables.push({ tableName, columns });
    }
  }
  
  return tables;
}

export function FakeDataGenerator({ open, onOpenChange, runQuery, onComplete }: FakeDataGeneratorProps) {
  const [ddl, setDdl] = useState(SAMPLE_DDL);
  const [rowCount, setRowCount] = useState(100);
  const [isGenerating, setIsGenerating] = useState(false);
  const [parsedTables, setParsedTables] = useState<{ tableName: string; columns: ColumnDef[] }[]>([]);
  const [step, setStep] = useState<'ddl' | 'configure'>('ddl');

  const handleParseDDL = useCallback(() => {
    const tables = parseDDL(ddl);
    if (tables.length === 0) {
      toast.error('No valid CREATE TABLE statements found');
      return;
    }
    setParsedTables(tables);
    setStep('configure');
    toast.success(`Found ${tables.length} table(s)`);
  }, [ddl]);

  const handleUpdateFakerType = (tableIndex: number, columnIndex: number, fakerType: string) => {
    setParsedTables(prev => {
      const updated = [...prev];
      updated[tableIndex] = {
        ...updated[tableIndex],
        columns: updated[tableIndex].columns.map((col, i) => 
          i === columnIndex ? { ...col, fakerType } : col
        ),
      };
      return updated;
    });
  };

  const handleGenerate = useCallback(async () => {
    setIsGenerating(true);
    try {
      // First, run the DDL to create tables
      await runQuery(ddl);
      toast.success('Tables created successfully');

      // Generate and insert fake data for each table
      for (const table of parsedTables) {
        const columns = table.columns.map(c => `"${c.name}"`).join(', ');
        
        // Generate data in batches
        const batchSize = 100;
        const batches = Math.ceil(rowCount / batchSize);
        
        for (let batch = 0; batch < batches; batch++) {
          const currentBatchSize = Math.min(batchSize, rowCount - batch * batchSize);
          const values: string[] = [];
          
          for (let i = 0; i < currentBatchSize; i++) {
            const rowValues = table.columns.map(col => {
              const value = generateFakeValue(col.fakerType, col.type);
              
              if (value === null || value === undefined) return 'NULL';
              if (typeof value === 'boolean') return value ? 'TRUE' : 'FALSE';
              if (typeof value === 'number') return String(value);
              // Escape single quotes in strings
              return `'${String(value).replace(/'/g, "''")}'`;
            });
            values.push(`(${rowValues.join(', ')})`);
          }
          
          const insertSQL = `INSERT INTO "${table.tableName}" (${columns}) VALUES ${values.join(', ')}`;
          await runQuery(insertSQL);
        }
        
        toast.success(`Generated ${rowCount} rows for "${table.tableName}"`);
      }

      onComplete();
      onOpenChange(false);
      setStep('ddl');
      setParsedTables([]);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Generation failed';
      toast.error(message);
    } finally {
      setIsGenerating(false);
    }
  }, [ddl, parsedTables, rowCount, runQuery, onComplete, onOpenChange]);

  const handleClose = () => {
    onOpenChange(false);
    setStep('ddl');
    setParsedTables([]);
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-3xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Wand2 className="w-5 h-5" />
            {step === 'ddl' ? 'Create Tables & Generate Data' : 'Configure Fake Data'}
          </DialogTitle>
          <DialogDescription>
            {step === 'ddl' 
              ? 'Enter CREATE TABLE statements to define your schema, then generate realistic fake data.'
              : 'Configure how fake data should be generated for each column.'}
          </DialogDescription>
        </DialogHeader>

        {step === 'ddl' ? (
          <>
            <div className="flex-1 min-h-0 space-y-4">
              <div className="space-y-2">
                <Label>DDL Statements</Label>
                <Textarea
                  value={ddl}
                  onChange={(e) => setDdl(e.target.value)}
                  placeholder="CREATE TABLE..."
                  className="font-mono text-sm h-64 resize-none"
                />
              </div>
              <div className="flex items-center gap-4">
                <div className="space-y-2">
                  <Label>Rows per table</Label>
                  <Input
                    type="number"
                    value={rowCount}
                    onChange={(e) => setRowCount(Math.max(1, Math.min(10000, parseInt(e.target.value) || 100)))}
                    min={1}
                    max={10000}
                    className="w-32"
                  />
                </div>
                <p className="text-xs text-muted-foreground mt-6">
                  Maximum 10,000 rows per table
                </p>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={handleClose}>Cancel</Button>
              <Button onClick={handleParseDDL} className="gap-2">
                <Database className="w-4 h-4" />
                Parse DDL
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <ScrollArea className="flex-1 min-h-0 max-h-[50vh]">
              <div className="space-y-6 pr-4">
                {parsedTables.map((table, tableIndex) => (
                  <div key={table.tableName} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline" className="font-mono">
                        {table.tableName}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        {table.columns.length} columns
                      </span>
                    </div>
                    <div className="grid gap-2">
                      {table.columns.map((col, colIndex) => (
                        <div 
                          key={col.name}
                          className="flex items-center gap-3 p-2 rounded-md bg-muted/50"
                        >
                          <div className="flex-1 min-w-0">
                            <span className="font-mono text-sm">{col.name}</span>
                            <span className="text-xs text-muted-foreground ml-2">
                              {col.type}
                            </span>
                          </div>
                          <Select
                            value={col.fakerType}
                            onValueChange={(v) => handleUpdateFakerType(tableIndex, colIndex, v)}
                          >
                            <SelectTrigger className="w-44 h-8">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {FAKER_TYPES.map((ft) => (
                                <SelectItem key={ft.value} value={ft.value}>
                                  <span className="flex items-center gap-2">
                                    <span className="text-xs text-muted-foreground w-16">
                                      {ft.category}
                                    </span>
                                    {ft.label}
                                  </span>
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
            <DialogFooter className="gap-2">
              <Button variant="outline" onClick={() => setStep('ddl')}>
                Back
              </Button>
              <Button onClick={handleGenerate} disabled={isGenerating} className="gap-2">
                {isGenerating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                Generate {rowCount.toLocaleString()} Rows
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
