import { TranslationOptions, TARGET_DIALECTS, TargetDialect } from "@/types/sql";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Settings2 } from "lucide-react";

interface OptionsPanelProps {
  options: TranslationOptions;
  onChange: (options: TranslationOptions) => void;
}

export function OptionsPanel({ options, onChange }: OptionsPanelProps) {
  const updateOption = <K extends keyof TranslationOptions>(
    key: K,
    value: TranslationOptions[K]
  ) => {
    onChange({ ...options, [key]: value });
  };

  return (
    <div className="p-4 space-y-4 border border-border rounded-lg bg-card">
      <div className="flex items-center gap-2 text-sm font-medium text-foreground">
        <Settings2 className="w-4 h-4 text-primary" />
        Translation Options
      </div>

      <div className="space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="dialect" className="text-sm font-normal">
              Target Dialect
            </Label>
            <p className="text-xs text-muted-foreground">
              SQL dialect to translate to
            </p>
          </div>
          <Select
            value={options.targetDialect}
            onValueChange={(value) =>
              updateOption("targetDialect", value as TargetDialect)
            }
          >
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TARGET_DIALECTS.map((d) => (
                <SelectItem key={d.value} value={d.value}>
                  {d.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="uppercase" className="text-sm font-normal">
              Uppercase Identifiers
            </Label>
            <p className="text-xs text-muted-foreground">
              Convert table and column names to UPPER_CASE
            </p>
          </div>
          <Switch
            id="uppercase"
            checked={options.uppercaseIdentifiers}
            onCheckedChange={(checked) =>
              updateOption("uppercaseIdentifiers", checked)
            }
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="approx" className="text-sm font-normal">
              Use APPROX Functions
            </Label>
            <p className="text-xs text-muted-foreground">
              Convert COUNT(DISTINCT) to APPROX_COUNT_DISTINCT
            </p>
          </div>
          <Switch
            id="approx"
            checked={options.convertDistinctToApprox}
            onCheckedChange={(checked) =>
              updateOption("convertDistinctToApprox", checked)
            }
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="optimize" className="text-sm font-normal">
              Optimize for Snowflake
            </Label>
            <p className="text-xs text-muted-foreground">
              Apply Snowflake-specific optimizations
            </p>
          </div>
          <Switch
            id="optimize"
            checked={options.optimizeForSnowflake}
            onCheckedChange={(checked) =>
              updateOption("optimizeForSnowflake", checked)
            }
          />
        </div>

        <div className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <Label htmlFor="format" className="text-sm font-normal">
              Format Output
            </Label>
            <p className="text-xs text-muted-foreground">
              Pretty-print the translated SQL
            </p>
          </div>
          <Switch
            id="format"
            checked={options.formatOutput}
            onCheckedChange={(checked) => updateOption("formatOutput", checked)}
          />
        </div>
      </div>
    </div>
  );
}
