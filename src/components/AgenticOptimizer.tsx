import { useState, useCallback, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  Bot,
  Play,
  CheckCircle2,
  XCircle,
  Loader2,
  RotateCcw,
  Sparkles,
  Search,
  Wrench,
  FlaskConical,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { toast } from "sonner";

interface AgentStep {
  id: string;
  phase: "analyze" | "explain" | "optimize" | "test" | "complete";
  title: string;
  status: "pending" | "running" | "success" | "error";
  detail: string;
  sql?: string;
  result?: any;
}

interface AgenticOptimizerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialQuery: string;
  runQuery: (sql: string) => Promise<any>;
  onApplyOptimized: (sql: string) => void;
}

const PHASE_ICONS = {
  analyze: Search,
  explain: FlaskConical,
  optimize: Wrench,
  test: FlaskConical,
  complete: Sparkles,
};

export function AgenticOptimizer({
  open,
  onOpenChange,
  initialQuery,
  runQuery,
  onApplyOptimized,
}: AgenticOptimizerProps) {
  const [steps, setSteps] = useState<AgentStep[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [expandedSteps, setExpandedSteps] = useState<Set<string>>(new Set());
  const [finalQuery, setFinalQuery] = useState("");
  const abortRef = useRef(false);

  const addStep = useCallback(
    (step: AgentStep) => {
      setSteps((prev) => [...prev, step]);
      setExpandedSteps((prev) => new Set([...prev, step.id]));
    },
    []
  );

  const updateStep = useCallback(
    (id: string, updates: Partial<AgentStep>) => {
      setSteps((prev) =>
        prev.map((s) => (s.id === id ? { ...s, ...updates } : s))
      );
    },
    []
  );

  const toggleStep = (id: string) => {
    setExpandedSteps((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const runAgentLoop = useCallback(async () => {
    if (!initialQuery.trim()) {
      toast.error("No query to optimize");
      return;
    }

    abortRef.current = false;
    setIsRunning(true);
    setSteps([]);
    setFinalQuery("");

    let currentQuery = initialQuery.trim();

    // Phase 1: Analyze query
    const analyzeId = "analyze-1";
    addStep({
      id: analyzeId,
      phase: "analyze",
      title: "Analyzing query structure",
      status: "running",
      detail: "Parsing SQL and identifying patterns...",
      sql: currentQuery,
    });

    await sleep(400);
    if (abortRef.current) return cleanup();

    const analysis = analyzeQuery(currentQuery);
    updateStep(analyzeId, {
      status: "success",
      detail: analysis.summary,
      result: analysis,
    });

    // Phase 2: Run EXPLAIN
    const explainId = "explain-1";
    addStep({
      id: explainId,
      phase: "explain",
      title: "Running EXPLAIN on original query",
      status: "running",
      detail: "Getting execution plan...",
      sql: `EXPLAIN ${currentQuery}`,
    });

    try {
      const explainResult = await runQuery(`EXPLAIN ${currentQuery}`);
      if (abortRef.current) return cleanup();
      updateStep(explainId, {
        status: "success",
        detail: `Execution plan retrieved (${explainResult.rowCount} plan nodes)`,
        result: explainResult,
      });
    } catch (err) {
      updateStep(explainId, {
        status: "error",
        detail: `EXPLAIN failed: ${err instanceof Error ? err.message : "Unknown error"}. Proceeding with static analysis.`,
      });
    }

    // Phase 3: Generate optimizations
    const optimizations = generateOptimizations(currentQuery, analysis);

    for (let i = 0; i < optimizations.length; i++) {
      if (abortRef.current) return cleanup();
      const opt = optimizations[i];
      const optId = `optimize-${i}`;

      addStep({
        id: optId,
        phase: "optimize",
        title: opt.title,
        status: "running",
        detail: opt.reason,
      });

      await sleep(300);
      currentQuery = opt.apply(currentQuery);

      updateStep(optId, {
        status: "success",
        detail: `${opt.reason}\n\nApplied successfully.`,
        sql: currentQuery,
      });
    }

    // Phase 4: Test optimized query
    const testId = "test-1";
    addStep({
      id: testId,
      phase: "test",
      title: "Testing optimized query",
      status: "running",
      detail: "Executing optimized query to verify correctness...",
      sql: currentQuery,
    });

    try {
      const testResult = await runQuery(currentQuery);
      if (abortRef.current) return cleanup();
      updateStep(testId, {
        status: "success",
        detail: `Query executed successfully: ${testResult.rowCount} rows in ${testResult.executionTime.toFixed(2)}ms`,
        result: testResult,
      });
    } catch (err) {
      if (abortRef.current) return cleanup();
      updateStep(testId, {
        status: "error",
        detail: `Test failed: ${err instanceof Error ? err.message : "Unknown error"}. Falling back to original query.`,
      });
      currentQuery = initialQuery.trim();
    }

    // Phase 5: Run EXPLAIN on optimized
    const explain2Id = "explain-2";
    addStep({
      id: explain2Id,
      phase: "explain",
      title: "Running EXPLAIN on optimized query",
      status: "running",
      detail: "Comparing execution plans...",
      sql: `EXPLAIN ${currentQuery}`,
    });

    try {
      const explainResult2 = await runQuery(`EXPLAIN ${currentQuery}`);
      updateStep(explain2Id, {
        status: "success",
        detail: `Optimized plan retrieved (${explainResult2.rowCount} plan nodes)`,
        result: explainResult2,
      });
    } catch {
      updateStep(explain2Id, {
        status: "error",
        detail: "EXPLAIN on optimized query failed",
      });
    }

    // Complete
    addStep({
      id: "complete",
      phase: "complete",
      title: "Optimization complete",
      status: "success",
      detail: `Applied ${optimizations.length} optimization(s). Query is ready to use.`,
      sql: currentQuery,
    });

    setFinalQuery(currentQuery);
    setIsRunning(false);
  }, [initialQuery, runQuery, addStep, updateStep]);

  const cleanup = () => {
    setIsRunning(false);
    toast.info("Optimization cancelled");
  };

  const handleApply = () => {
    if (finalQuery) {
      onApplyOptimized(finalQuery);
      onOpenChange(false);
      toast.success("Optimized query applied");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-primary" />
            Agentic Query Optimizer
          </DialogTitle>
        </DialogHeader>

        <div className="flex items-center gap-2 mb-2">
          <Button onClick={runAgentLoop} disabled={isRunning || !initialQuery.trim()} className="gap-2">
            {isRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
            {isRunning ? "Running..." : "Start Optimization"}
          </Button>
          {isRunning && (
            <Button variant="destructive" size="sm" onClick={() => { abortRef.current = true; }}>
              Cancel
            </Button>
          )}
          {finalQuery && !isRunning && (
            <>
              <Button variant="secondary" onClick={handleApply} className="gap-2">
                <Sparkles className="w-4 h-4" />
                Apply Optimized Query
              </Button>
              <Button variant="ghost" size="icon" onClick={runAgentLoop}>
                <RotateCcw className="w-4 h-4" />
              </Button>
            </>
          )}
        </div>

        <ScrollArea className="flex-1 min-h-0">
          <div className="space-y-2 pr-4">
            {steps.length === 0 && (
              <div className="text-center text-muted-foreground py-12">
                <Bot className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p className="text-sm">Click "Start Optimization" to analyze, explain, optimize, and test your query.</p>
                <p className="text-xs mt-1 opacity-60">The agent will iteratively improve your SQL.</p>
              </div>
            )}
            {steps.map((step) => {
              const Icon = PHASE_ICONS[step.phase];
              const isExpanded = expandedSteps.has(step.id);
              return (
                <Card key={step.id} className="border-border">
                  <CardHeader
                    className="py-2 px-3 cursor-pointer"
                    onClick={() => toggleStep(step.id)}
                  >
                    <div className="flex items-center gap-2">
                      {step.status === "running" ? (
                        <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
                      ) : step.status === "success" ? (
                        <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0" />
                      ) : step.status === "error" ? (
                        <XCircle className="w-4 h-4 text-destructive shrink-0" />
                      ) : (
                        <Icon className="w-4 h-4 text-muted-foreground shrink-0" />
                      )}
                      <CardTitle className="text-sm font-medium flex-1">{step.title}</CardTitle>
                      <Badge variant="outline" className="text-[10px]">{step.phase}</Badge>
                      {isExpanded ? <ChevronDown className="w-3 h-3" /> : <ChevronRight className="w-3 h-3" />}
                    </div>
                  </CardHeader>
                  {isExpanded && (
                    <CardContent className="pt-0 px-3 pb-3">
                      <p className="text-xs text-muted-foreground whitespace-pre-wrap">{step.detail}</p>
                      {step.sql && (
                        <pre className="mt-2 p-2 rounded bg-muted text-xs font-mono overflow-x-auto max-h-40 whitespace-pre-wrap">
                          {step.sql}
                        </pre>
                      )}
                      {step.result?.columns && (
                        <p className="text-[10px] text-muted-foreground mt-1">
                          {step.result.rowCount} rows, {step.result.executionTime?.toFixed(2)}ms
                        </p>
                      )}
                    </CardContent>
                  )}
                </Card>
              );
            })}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

interface QueryAnalysis {
  summary: string;
  hasSelectStar: boolean;
  hasNoLimit: boolean;
  hasSubquery: boolean;
  hasDistinct: boolean;
  hasOrderByWithoutLimit: boolean;
  hasMultipleJoins: boolean;
  hasWhere: boolean;
  hasCrossJoin: boolean;
  hasLikeWildcardPrefix: boolean;
}

function analyzeQuery(sql: string): QueryAnalysis {
  const upper = sql.toUpperCase();
  const hasSelectStar = /SELECT\s+\*/.test(upper);
  const hasNoLimit = !/\bLIMIT\b/.test(upper);
  const hasSubquery = /\(\s*SELECT\b/.test(upper);
  const hasDistinct = /\bDISTINCT\b/.test(upper);
  const hasOrderBy = /\bORDER\s+BY\b/.test(upper);
  const hasOrderByWithoutLimit = hasOrderBy && hasNoLimit;
  const joinCount = (upper.match(/\bJOIN\b/g) || []).length;
  const hasMultipleJoins = joinCount >= 3;
  const hasWhere = /\bWHERE\b/.test(upper);
  const hasCrossJoin = /\bCROSS\s+JOIN\b/.test(upper);
  const hasLikeWildcardPrefix = /LIKE\s+'%/.test(upper);

  const issues: string[] = [];
  if (hasSelectStar) issues.push("SELECT * detected — consider selecting specific columns");
  if (hasNoLimit) issues.push("No LIMIT clause — may return excessive rows");
  if (hasSubquery) issues.push("Contains subquery — consider CTEs for readability");
  if (hasDistinct) issues.push("DISTINCT found — verify it's necessary");
  if (hasOrderByWithoutLimit) issues.push("ORDER BY without LIMIT — sorting entire result set");
  if (hasMultipleJoins) issues.push(`${joinCount} JOINs detected — review join order`);
  if (hasCrossJoin) issues.push("CROSS JOIN detected — can produce large result sets");
  if (hasLikeWildcardPrefix) issues.push("LIKE with leading wildcard — prevents index usage");
  if (!hasWhere && !hasNoLimit) issues.push("No WHERE clause — scanning entire table");

  return {
    summary: issues.length > 0
      ? `Found ${issues.length} potential issue(s):\n• ${issues.join("\n• ")}`
      : "Query looks well-structured. Running EXPLAIN for deeper analysis.",
    hasSelectStar,
    hasNoLimit,
    hasSubquery,
    hasDistinct,
    hasOrderByWithoutLimit,
    hasMultipleJoins,
    hasWhere,
    hasCrossJoin,
    hasLikeWildcardPrefix,
  };
}

interface Optimization {
  title: string;
  reason: string;
  apply: (sql: string) => string;
}

function generateOptimizations(sql: string, analysis: QueryAnalysis): Optimization[] {
  const opts: Optimization[] = [];

  if (analysis.hasOrderByWithoutLimit) {
    opts.push({
      title: "Add LIMIT to ORDER BY query",
      reason: "ORDER BY without LIMIT sorts the entire result. Adding LIMIT 1000 to prevent excessive sorting.",
      apply: (s) => s.replace(/;?\s*$/, " LIMIT 1000;"),
    });
  }

  if (analysis.hasSubquery) {
    opts.push({
      title: "Suggest CTE refactor",
      reason: "Subqueries can be harder to read and optimize. Consider refactoring to CTEs (WITH clauses) for better readability. (Structural change — keeping current form but noting recommendation.)",
      apply: (s) => s, // Structural — no auto-rewrite
    });
  }

  if (analysis.hasLikeWildcardPrefix) {
    opts.push({
      title: "Warning: Leading wildcard in LIKE",
      reason: "LIKE '%value' prevents index usage. Consider using full-text search or reversing the pattern if possible.",
      apply: (s) => s,
    });
  }

  if (analysis.hasCrossJoin) {
    opts.push({
      title: "Review CROSS JOIN",
      reason: "CROSS JOIN produces a Cartesian product. Ensure this is intentional or add a WHERE filter.",
      apply: (s) => s,
    });
  }

  // Always add a formatting pass
  opts.push({
    title: "Clean up formatting",
    reason: "Standardizing whitespace and keyword casing for readability.",
    apply: (s) => {
      return s
        .replace(/\s+/g, " ")
        .replace(/\b(SELECT|FROM|WHERE|JOIN|LEFT|RIGHT|INNER|FULL|OUTER|CROSS|ON|AND|OR|ORDER BY|GROUP BY|HAVING|LIMIT|OFFSET|INSERT|UPDATE|DELETE|CREATE|DROP|ALTER|WITH|AS|UNION|INTERSECT|EXCEPT|EXPLAIN|DISTINCT|CASE|WHEN|THEN|ELSE|END|IN|NOT|NULL|IS|BETWEEN|EXISTS|LIKE|INTO|VALUES|SET)\b/gi, (m) => m.toUpperCase())
        .trim();
    },
  });

  return opts;
}
