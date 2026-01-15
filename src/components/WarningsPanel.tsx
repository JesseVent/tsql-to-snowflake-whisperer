import { AlertTriangle, Info } from "lucide-react";
import { cn } from "@/lib/utils";

interface WarningsPanelProps {
  warnings?: string[];
  errors?: string[];
}

export function WarningsPanel({ warnings = [], errors = [] }: WarningsPanelProps) {
  if (warnings.length === 0 && errors.length === 0) {
    return null;
  }

  return (
    <div className="space-y-2 animate-fade-in">
      {errors.map((error, index) => (
        <div
          key={`error-${index}`}
          className={cn(
            "flex items-start gap-2 p-3 rounded-lg",
            "bg-destructive/10 border border-destructive/20"
          )}
        >
          <AlertTriangle className="w-4 h-4 mt-0.5 text-destructive flex-shrink-0" />
          <span className="text-sm text-destructive">{error}</span>
        </div>
      ))}
      
      {warnings.map((warning, index) => (
        <div
          key={`warning-${index}`}
          className={cn(
            "flex items-start gap-2 p-3 rounded-lg",
            "bg-warning/10 border border-warning/20"
          )}
        >
          <Info className="w-4 h-4 mt-0.5 text-warning flex-shrink-0" />
          <span className="text-sm text-warning">{warning}</span>
        </div>
      ))}
    </div>
  );
}
