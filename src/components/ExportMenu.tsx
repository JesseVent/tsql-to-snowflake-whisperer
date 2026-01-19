import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";
import { Download, FileText, Code, FileCode2 } from "lucide-react";
import { TranslationOptions } from "@/types/sql";
import { generateMarkdownReport, generateHtmlReport, downloadFile } from "@/lib/exportReport";
import { toast } from "sonner";

interface ExportMenuProps {
  originalSql: string;
  translatedSql: string;
  options: TranslationOptions;
  warnings?: string[];
  disabled?: boolean;
}

export function ExportMenu({ 
  originalSql, 
  translatedSql, 
  options, 
  warnings,
  disabled 
}: ExportMenuProps) {
  const handleExportMarkdown = () => {
    const content = generateMarkdownReport({
      originalSql,
      translatedSql,
      options,
      warnings,
      timestamp: new Date()
    });
    downloadFile(content, 'sql-translation-report.md', 'text/markdown');
    toast.success('Markdown report downloaded!');
  };

  const handleExportHtml = () => {
    const content = generateHtmlReport({
      originalSql,
      translatedSql,
      options,
      warnings,
      timestamp: new Date()
    });
    downloadFile(content, 'sql-translation-report.html', 'text/html');
    toast.success('HTML report downloaded!');
  };

  const handleExportSqlOnly = () => {
    downloadFile(translatedSql, 'translated-snowflake.sql', 'text/plain');
    toast.success('SQL file downloaded!');
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="secondary" disabled={disabled} className="gap-2">
          <Download className="w-4 h-4" />
          Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Export Format</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleExportHtml} className="gap-3 cursor-pointer">
          <Code className="w-4 h-4 text-primary" />
          <div>
            <div className="font-medium">HTML Report</div>
            <div className="text-xs text-muted-foreground">Styled comparison view</div>
          </div>
        </DropdownMenuItem>
        <DropdownMenuItem onClick={handleExportMarkdown} className="gap-3 cursor-pointer">
          <FileText className="w-4 h-4 text-accent" />
          <div>
            <div className="font-medium">Markdown Report</div>
            <div className="text-xs text-muted-foreground">For docs & wikis</div>
          </div>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={handleExportSqlOnly} className="gap-3 cursor-pointer">
          <FileCode2 className="w-4 h-4 text-muted-foreground" />
          <div>
            <div className="font-medium">SQL Only</div>
            <div className="text-xs text-muted-foreground">Just the translated SQL</div>
          </div>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
