import { useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Dialog,
  DialogContent,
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
import {
  Globe,
  Cloud,
  FileSpreadsheet,
  Loader2,
  ExternalLink,
  Download,
  Database,
} from 'lucide-react';
import { toast } from 'sonner';

interface ExternalDataLoaderProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLoadFromUrl: (url: string, format: string, tableName: string) => Promise<void>;
  onLoadFromS3: (config: S3Config) => Promise<void>;
  disabled?: boolean;
}

interface S3Config {
  bucket: string;
  path: string;
  format: string;
  tableName: string;
  region?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  endpoint?: string;
  usePublic?: boolean;
}

interface SampleDataset {
  name: string;
  description: string;
  url: string;
  format: string;
  size: string;
}

const SAMPLE_DATASETS: SampleDataset[] = [
  {
    name: 'NYC Taxi (Sample)',
    description: 'New York City taxi trip records - 1000 rows sample',
    url: 'https://raw.githubusercontent.com/duckdb/duckdb-data/master/taxi_2019_04.csv',
    format: 'csv',
    size: '~100KB',
  },
  {
    name: 'Iris Dataset',
    description: 'Classic ML dataset with flower measurements',
    url: 'https://raw.githubusercontent.com/mwaskom/seaborn-data/master/iris.csv',
    format: 'csv',
    size: '~4KB',
  },
  {
    name: 'Titanic',
    description: 'Titanic passenger survival dataset',
    url: 'https://raw.githubusercontent.com/datasciencedojo/datasets/master/titanic.csv',
    format: 'csv',
    size: '~60KB',
  },
  {
    name: 'World Cities',
    description: 'Major cities of the world with populations',
    url: 'https://raw.githubusercontent.com/datasets/world-cities/master/data/world-cities.csv',
    format: 'csv',
    size: '~500KB',
  },
  {
    name: 'COVID-19 Data',
    description: 'Johns Hopkins COVID-19 time series data',
    url: 'https://raw.githubusercontent.com/CSSEGISandData/COVID-19/master/csse_covid_19_data/csse_covid_19_time_series/time_series_covid19_confirmed_global.csv',
    format: 'csv',
    size: '~1MB',
  },
  {
    name: 'Countries (GeoJSON)',
    description: 'World countries boundaries',
    url: 'https://raw.githubusercontent.com/datasets/geo-countries/master/data/countries.geojson',
    format: 'json',
    size: '~23MB',
  },
];

export function ExternalDataLoader({
  open,
  onOpenChange,
  onLoadFromUrl,
  onLoadFromS3,
  disabled,
}: ExternalDataLoaderProps) {
  const [activeTab, setActiveTab] = useState<'url' | 's3' | 'samples'>('url');
  const [loading, setLoading] = useState(false);

  // URL state
  const [url, setUrl] = useState('');
  const [urlFormat, setUrlFormat] = useState('auto');
  const [urlTableName, setUrlTableName] = useState('');

  // S3 state
  const [s3Config, setS3Config] = useState<S3Config>({
    bucket: '',
    path: '',
    format: 'parquet',
    tableName: '',
    region: 'us-east-1',
    accessKeyId: '',
    secretAccessKey: '',
    endpoint: '',
    usePublic: true,
  });

  const detectFormatFromUrl = useCallback((inputUrl: string): string => {
    const lowerUrl = inputUrl.toLowerCase();
    if (lowerUrl.includes('.parquet')) return 'parquet';
    if (lowerUrl.includes('.csv')) return 'csv';
    if (lowerUrl.includes('.json') || lowerUrl.includes('.geojson')) return 'json';
    if (lowerUrl.includes('.ndjson') || lowerUrl.includes('.jsonl')) return 'ndjson';
    return 'csv'; // default
  }, []);

  const generateTableName = useCallback((inputUrl: string): string => {
    try {
      const urlObj = new URL(inputUrl);
      const pathname = urlObj.pathname;
      const filename = pathname.split('/').pop() || 'external_data';
      return filename.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_]/g, '_');
    } catch {
      return 'external_data';
    }
  }, []);

  const handleUrlChange = useCallback((newUrl: string) => {
    setUrl(newUrl);
    if (urlFormat === 'auto' && newUrl) {
      // We'll auto-detect on load
    }
    if (!urlTableName && newUrl) {
      setUrlTableName(generateTableName(newUrl));
    }
  }, [urlFormat, urlTableName, generateTableName]);

  const handleLoadFromUrl = useCallback(async () => {
    if (!url.trim()) {
      toast.error('Please enter a URL');
      return;
    }

    setLoading(true);
    try {
      const format = urlFormat === 'auto' ? detectFormatFromUrl(url) : urlFormat;
      const tableName = urlTableName || generateTableName(url);
      await onLoadFromUrl(url, format, tableName);
      toast.success(`Loaded data from URL as "${tableName}"`);
      onOpenChange(false);
      // Reset form
      setUrl('');
      setUrlFormat('auto');
      setUrlTableName('');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load data from URL';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [url, urlFormat, urlTableName, onLoadFromUrl, onOpenChange, detectFormatFromUrl, generateTableName]);

  const handleLoadFromS3 = useCallback(async () => {
    if (!s3Config.bucket.trim() || !s3Config.path.trim()) {
      toast.error('Please enter bucket and path');
      return;
    }

    setLoading(true);
    try {
      const config = {
        ...s3Config,
        tableName: s3Config.tableName || s3Config.path.replace(/\.[^/.]+$/, '').replace(/[^a-zA-Z0-9_]/g, '_'),
      };
      await onLoadFromS3(config);
      toast.success(`Loaded data from S3 as "${config.tableName}"`);
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load data from S3';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [s3Config, onLoadFromS3, onOpenChange]);

  const handleLoadSample = useCallback(async (dataset: SampleDataset) => {
    setLoading(true);
    try {
      const tableName = dataset.name.toLowerCase().replace(/[^a-zA-Z0-9_]/g, '_');
      await onLoadFromUrl(dataset.url, dataset.format, tableName);
      toast.success(`Loaded "${dataset.name}" as table "${tableName}"`);
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to load sample dataset';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  }, [onLoadFromUrl, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Globe className="w-5 h-5" />
            Load External Data
          </DialogTitle>
        </DialogHeader>

        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)} className="flex-1 flex flex-col min-h-0">
          <TabsList className="grid grid-cols-3 w-full">
            <TabsTrigger value="url" className="gap-2">
              <ExternalLink className="w-4 h-4" />
              URL
            </TabsTrigger>
            <TabsTrigger value="s3" className="gap-2">
              <Cloud className="w-4 h-4" />
              S3 / Cloud
            </TabsTrigger>
            <TabsTrigger value="samples" className="gap-2">
              <FileSpreadsheet className="w-4 h-4" />
              Samples
            </TabsTrigger>
          </TabsList>

          <TabsContent value="url" className="flex-1 space-y-4 mt-4">
            <div className="space-y-3">
              <div className="space-y-2">
                <Label htmlFor="url">Data URL</Label>
                <Input
                  id="url"
                  placeholder="https://example.com/data.csv or https://example.com/data.parquet"
                  value={url}
                  onChange={(e) => handleUrlChange(e.target.value)}
                  disabled={loading || disabled}
                />
                <p className="text-xs text-muted-foreground">
                  Supports CSV, Parquet, JSON, and NDJSON files from any publicly accessible URL
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="format">Format</Label>
                  <Select value={urlFormat} onValueChange={setUrlFormat} disabled={loading || disabled}>
                    <SelectTrigger id="format">
                      <SelectValue placeholder="Auto-detect" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="auto">Auto-detect</SelectItem>
                      <SelectItem value="csv">CSV</SelectItem>
                      <SelectItem value="parquet">Parquet</SelectItem>
                      <SelectItem value="json">JSON</SelectItem>
                      <SelectItem value="ndjson">NDJSON/JSONL</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="tableName">Table Name</Label>
                  <Input
                    id="tableName"
                    placeholder="Auto-generated from URL"
                    value={urlTableName}
                    onChange={(e) => setUrlTableName(e.target.value)}
                    disabled={loading || disabled}
                  />
                </div>
              </div>

              <Button
                onClick={handleLoadFromUrl}
                disabled={loading || disabled || !url.trim()}
                className="w-full gap-2"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Load from URL
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="s3" className="flex-1 space-y-4 mt-4">
            <div className="space-y-3">
              <Card className="border-muted">
                <CardContent className="p-3 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="bucket">Bucket</Label>
                      <Input
                        id="bucket"
                        placeholder="my-bucket"
                        value={s3Config.bucket}
                        onChange={(e) => setS3Config({ ...s3Config, bucket: e.target.value })}
                        disabled={loading || disabled}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="path">Path / Key</Label>
                      <Input
                        id="path"
                        placeholder="data/*.parquet or data/file.csv"
                        value={s3Config.path}
                        onChange={(e) => setS3Config({ ...s3Config, path: e.target.value })}
                        disabled={loading || disabled}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="s3Format">Format</Label>
                      <Select
                        value={s3Config.format}
                        onValueChange={(v) => setS3Config({ ...s3Config, format: v })}
                        disabled={loading || disabled}
                      >
                        <SelectTrigger id="s3Format">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="parquet">Parquet</SelectItem>
                          <SelectItem value="csv">CSV</SelectItem>
                          <SelectItem value="json">JSON</SelectItem>
                          <SelectItem value="iceberg">Iceberg</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="region">Region</Label>
                      <Input
                        id="region"
                        placeholder="us-east-1"
                        value={s3Config.region}
                        onChange={(e) => setS3Config({ ...s3Config, region: e.target.value })}
                        disabled={loading || disabled}
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="s3TableName">Table Name</Label>
                    <Input
                      id="s3TableName"
                      placeholder="Auto-generated from path"
                      value={s3Config.tableName}
                      onChange={(e) => setS3Config({ ...s3Config, tableName: e.target.value })}
                      disabled={loading || disabled}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-muted">
                <CardHeader className="py-2 px-3">
                  <CardDescription className="text-xs">
                    Credentials (optional - for private buckets)
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-3 pt-0 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-2">
                      <Label htmlFor="accessKey">Access Key ID</Label>
                      <Input
                        id="accessKey"
                        type="password"
                        placeholder="AKIA..."
                        value={s3Config.accessKeyId}
                        onChange={(e) => setS3Config({ ...s3Config, accessKeyId: e.target.value, usePublic: !e.target.value })}
                        disabled={loading || disabled}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="secretKey">Secret Access Key</Label>
                      <Input
                        id="secretKey"
                        type="password"
                        placeholder="••••••••"
                        value={s3Config.secretAccessKey}
                        onChange={(e) => setS3Config({ ...s3Config, secretAccessKey: e.target.value, usePublic: !e.target.value })}
                        disabled={loading || disabled}
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="endpoint">Custom Endpoint (S3-compatible)</Label>
                    <Input
                      id="endpoint"
                      placeholder="https://s3.custom-provider.com (optional)"
                      value={s3Config.endpoint}
                      onChange={(e) => setS3Config({ ...s3Config, endpoint: e.target.value })}
                      disabled={loading || disabled}
                    />
                    <p className="text-xs text-muted-foreground">
                      For MinIO, Cloudflare R2, DigitalOcean Spaces, etc.
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Button
                onClick={handleLoadFromS3}
                disabled={loading || disabled || !s3Config.bucket.trim() || !s3Config.path.trim()}
                className="w-full gap-2"
              >
                {loading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Cloud className="w-4 h-4" />
                )}
                Load from S3
              </Button>
            </div>
          </TabsContent>

          <TabsContent value="samples" className="flex-1 min-h-0 mt-4">
            <ScrollArea className="h-[350px] pr-4">
              <div className="grid gap-3">
                {SAMPLE_DATASETS.map((dataset) => (
                  <Card
                    key={dataset.name}
                    className="cursor-pointer hover:bg-muted/50 transition-colors"
                    onClick={() => !loading && !disabled && handleLoadSample(dataset)}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-start justify-between">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Database className="w-4 h-4 text-primary" />
                            <span className="font-medium text-sm">{dataset.name}</span>
                            <Badge variant="secondary" className="text-[10px]">
                              {dataset.format.toUpperCase()}
                            </Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {dataset.description}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[10px]">
                          {dataset.size}
                        </Badge>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>
            <p className="text-xs text-muted-foreground text-center mt-3">
              Click on a dataset to load it directly into DuckDB
            </p>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
