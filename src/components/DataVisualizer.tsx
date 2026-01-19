import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ScatterChart,
  Scatter,
  AreaChart,
  Area,
} from 'recharts';
import { BarChart3, LineChartIcon, PieChartIcon, ScatterChartIcon, AreaChartIcon } from 'lucide-react';

interface QueryResult {
  columns: string[];
  rows: any[];
  rowCount: number;
  executionTime: number;
}

interface DataVisualizerProps {
  data: QueryResult;
}

type ChartType = 'bar' | 'line' | 'pie' | 'scatter' | 'area';

const COLORS = [
  'hsl(var(--primary))',
  'hsl(var(--chart-1, 220 70% 50%))',
  'hsl(var(--chart-2, 160 60% 45%))',
  'hsl(var(--chart-3, 30 80% 55%))',
  'hsl(var(--chart-4, 280 65% 60%))',
  'hsl(var(--chart-5, 340 75% 55%))',
];

export function DataVisualizer({ data }: DataVisualizerProps) {
  const [chartType, setChartType] = useState<ChartType>('bar');
  const [xAxis, setXAxis] = useState<string>('');
  const [yAxis, setYAxis] = useState<string>('');
  const [groupBy, setGroupBy] = useState<string>('');

  // Detect column types
  const columnTypes = useMemo(() => {
    const types: Record<string, 'numeric' | 'categorical' | 'date'> = {};
    
    data.columns.forEach((col) => {
      const sampleValues = data.rows.slice(0, 100).map((row) => row[col]);
      const numericCount = sampleValues.filter((v) => 
        typeof v === 'number' || typeof v === 'bigint' || !isNaN(Number(v))
      ).length;
      
      if (numericCount > sampleValues.length * 0.8) {
        types[col] = 'numeric';
      } else {
        types[col] = 'categorical';
      }
    });
    
    return types;
  }, [data]);

  const numericColumns = useMemo(() => 
    data.columns.filter((col) => columnTypes[col] === 'numeric'),
    [data.columns, columnTypes]
  );

  const categoricalColumns = useMemo(() => 
    data.columns.filter((col) => columnTypes[col] === 'categorical'),
    [data.columns, columnTypes]
  );

  // Set defaults
  useMemo(() => {
    if (!xAxis && data.columns.length > 0) {
      setXAxis(categoricalColumns[0] || data.columns[0]);
    }
    if (!yAxis && numericColumns.length > 0) {
      setYAxis(numericColumns[0]);
    }
  }, [data.columns, numericColumns, categoricalColumns, xAxis, yAxis]);

  // Prepare chart data
  const chartData = useMemo(() => {
    if (!xAxis) return [];

    // For pie charts, aggregate by category
    if (chartType === 'pie') {
      const aggregated: Record<string, number> = {};
      data.rows.forEach((row) => {
        const key = String(row[xAxis] ?? 'Unknown');
        const value = yAxis ? Number(row[yAxis]) || 0 : 1;
        aggregated[key] = (aggregated[key] || 0) + value;
      });
      
      return Object.entries(aggregated)
        .slice(0, 10)
        .map(([name, value]) => ({ name, value }));
    }

    // Limit data for performance
    return data.rows.slice(0, 500).map((row, index) => ({
      ...row,
      __index: index,
      [xAxis]: row[xAxis] ?? `Row ${index}`,
      [yAxis]: yAxis ? Number(row[yAxis]) || 0 : index,
    }));
  }, [data.rows, xAxis, yAxis, chartType]);

  const chartTypeOptions = [
    { value: 'bar', label: 'Bar Chart', icon: BarChart3 },
    { value: 'line', label: 'Line Chart', icon: LineChartIcon },
    { value: 'area', label: 'Area Chart', icon: AreaChartIcon },
    { value: 'pie', label: 'Pie Chart', icon: PieChartIcon },
    { value: 'scatter', label: 'Scatter Plot', icon: ScatterChartIcon },
  ];

  const renderChart = () => {
    if (!chartData.length || !xAxis) {
      return (
        <div className="flex items-center justify-center h-full text-muted-foreground">
          <p>Select columns to visualize</p>
        </div>
      );
    }

    switch (chartType) {
      case 'bar':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey={xAxis} 
                tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                angle={-45}
                textAnchor="end"
                height={60}
              />
              <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'hsl(var(--popover))', 
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  color: 'hsl(var(--popover-foreground))'
                }} 
              />
              <Legend />
              <Bar dataKey={yAxis} fill={COLORS[0]} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        );

      case 'line':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey={xAxis}
                tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                angle={-45}
                textAnchor="end"
                height={60}
              />
              <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'hsl(var(--popover))', 
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  color: 'hsl(var(--popover-foreground))'
                }} 
              />
              <Legend />
              <Line 
                type="monotone" 
                dataKey={yAxis} 
                stroke={COLORS[0]} 
                strokeWidth={2}
                dot={{ fill: COLORS[0], r: 3 }}
              />
            </LineChart>
          </ResponsiveContainer>
        );

      case 'area':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey={xAxis}
                tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                angle={-45}
                textAnchor="end"
                height={60}
              />
              <YAxis tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }} />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'hsl(var(--popover))', 
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  color: 'hsl(var(--popover-foreground))'
                }} 
              />
              <Legend />
              <Area 
                type="monotone" 
                dataKey={yAxis} 
                stroke={COLORS[0]} 
                fill={COLORS[0]}
                fillOpacity={0.3}
              />
            </AreaChart>
          </ResponsiveContainer>
        );

      case 'pie':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={chartData}
                dataKey="value"
                nameKey="name"
                cx="50%"
                cy="50%"
                outerRadius={120}
                label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                labelLine={{ stroke: 'hsl(var(--muted-foreground))' }}
              >
                {chartData.map((_, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'hsl(var(--popover))', 
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  color: 'hsl(var(--popover-foreground))'
                }} 
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        );

      case 'scatter':
        return (
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 20, right: 30, left: 20, bottom: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey={xAxis} 
                name={xAxis}
                tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                type="number"
              />
              <YAxis 
                dataKey={yAxis} 
                name={yAxis}
                tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
              />
              <Tooltip 
                cursor={{ strokeDasharray: '3 3' }}
                contentStyle={{ 
                  backgroundColor: 'hsl(var(--popover))', 
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  color: 'hsl(var(--popover-foreground))'
                }} 
              />
              <Scatter data={chartData} fill={COLORS[0]} />
            </ScatterChart>
          </ResponsiveContainer>
        );
    }
  };

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="py-3 px-4 border-b">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Label className="text-xs">Chart Type</Label>
            <Select value={chartType} onValueChange={(v) => setChartType(v as ChartType)}>
              <SelectTrigger className="w-36 h-8">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {chartTypeOptions.map((opt) => (
                  <SelectItem key={opt.value} value={opt.value}>
                    <span className="flex items-center gap-2">
                      <opt.icon className="w-4 h-4" />
                      {opt.label}
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-2">
            <Label className="text-xs">X Axis</Label>
            <Select value={xAxis} onValueChange={setXAxis}>
              <SelectTrigger className="w-40 h-8">
                <SelectValue placeholder="Select column" />
              </SelectTrigger>
              <SelectContent>
                {data.columns.map((col) => (
                  <SelectItem key={col} value={col}>
                    {col}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {chartType !== 'pie' && (
            <div className="flex items-center gap-2">
              <Label className="text-xs">Y Axis</Label>
              <Select value={yAxis} onValueChange={setYAxis}>
                <SelectTrigger className="w-40 h-8">
                  <SelectValue placeholder="Select column" />
                </SelectTrigger>
                <SelectContent>
                  {data.columns.map((col) => (
                    <SelectItem key={col} value={col}>
                      {col}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {chartType === 'pie' && numericColumns.length > 0 && (
            <div className="flex items-center gap-2">
              <Label className="text-xs">Value</Label>
              <Select value={yAxis} onValueChange={setYAxis}>
                <SelectTrigger className="w-40 h-8">
                  <SelectValue placeholder="Count" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="">Count</SelectItem>
                  {numericColumns.map((col) => (
                    <SelectItem key={col} value={col}>
                      Sum of {col}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent className="flex-1 p-4 min-h-0">
        {renderChart()}
      </CardContent>
    </Card>
  );
}
