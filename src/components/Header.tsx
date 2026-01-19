import { Database, Snowflake, ArrowRight, Zap } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

interface HeaderProps {
  isConnected: boolean;
}

export function Header({ isConnected }: HeaderProps) {
  return (
    <header className="border-b border-border bg-card/50 backdrop-blur-sm">
      <div className="container flex items-center justify-between h-16 px-4 mx-auto">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="flex items-center justify-center w-10 h-10 rounded-lg bg-gradient-to-br from-primary to-accent">
              <Zap className="w-5 h-5 text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-foreground">
                SQLGlot Translator
              </h1>
              <p className="text-xs text-muted-foreground">
                T-SQL → Snowflake
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-3 px-4 py-2 rounded-full bg-secondary/50">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-syntax-keyword" />
              <span className="text-sm font-medium text-foreground">T-SQL</span>
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground" />
            <div className="flex items-center gap-2">
              <Snowflake className="w-4 h-4 text-accent" />
              <span className="text-sm font-medium text-foreground">Snowflake</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2">
              <div
                className={`w-2 h-2 rounded-full ${
                  isConnected ? "bg-success animate-pulse" : "bg-warning"
                }`}
              />
              <span className="text-xs text-muted-foreground">
                {isConnected ? "API Connected" : "Demo Mode"}
              </span>
            </div>
            
            <ThemeToggle />
          </div>
        </div>
      </div>
    </header>
  );
}
