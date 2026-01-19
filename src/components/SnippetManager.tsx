import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { 
  Code2, 
  Plus, 
  Search, 
  Copy, 
  Pencil, 
  Trash2, 
  X,
  FileCode,
  Loader2,
  Check,
  FolderOpen
} from "lucide-react";
import { useSnippets } from "@/hooks/useSnippets";
import { Snippet } from "@/lib/snippetDb";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { highlightSql } from "@/lib/sqlSyntaxHighlighter";

interface SnippetManagerProps {
  onClose: () => void;
  onUseSnippet?: (sql: string) => void;
}

interface SnippetFormData {
  name: string;
  comment: string;
  sql: string;
}

const initialFormData: SnippetFormData = {
  name: "",
  comment: "",
  sql: "",
};

export function SnippetManager({ onClose, onUseSnippet }: SnippetManagerProps) {
  const { snippets, loading, addSnippet, editSnippet, removeSnippet } = useSnippets();
  const [searchQuery, setSearchQuery] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingSnippet, setEditingSnippet] = useState<Snippet | null>(null);
  const [formData, setFormData] = useState<SnippetFormData>(initialFormData);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Snippet | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const filteredSnippets = searchQuery
    ? snippets.filter(
        s =>
          s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.comment.toLowerCase().includes(searchQuery.toLowerCase()) ||
          s.sql.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : snippets;

  const handleOpenForm = useCallback((snippet?: Snippet) => {
    if (snippet) {
      setEditingSnippet(snippet);
      setFormData({ name: snippet.name, comment: snippet.comment, sql: snippet.sql });
    } else {
      setEditingSnippet(null);
      setFormData(initialFormData);
    }
    setShowForm(true);
  }, []);

  const handleCloseForm = useCallback(() => {
    setShowForm(false);
    setEditingSnippet(null);
    setFormData(initialFormData);
  }, []);

  const handleSave = useCallback(async () => {
    if (!formData.name.trim()) {
      toast.error("Please enter a name");
      return;
    }
    if (!formData.sql.trim()) {
      toast.error("Please enter SQL code");
      return;
    }

    setSaving(true);
    try {
      if (editingSnippet) {
        await editSnippet(editingSnippet.id, formData);
        toast.success("Snippet updated!");
      } else {
        await addSnippet(formData.name.trim(), formData.comment.trim(), formData.sql.trim());
        toast.success("Snippet saved!");
      }
      handleCloseForm();
    } catch {
      toast.error("Failed to save snippet");
    } finally {
      setSaving(false);
    }
  }, [formData, editingSnippet, addSnippet, editSnippet, handleCloseForm]);

  const handleDelete = useCallback(async () => {
    if (!deleteTarget) return;
    try {
      await removeSnippet(deleteTarget.id);
      toast.success("Snippet deleted");
      setDeleteTarget(null);
    } catch {
      toast.error("Failed to delete snippet");
    }
  }, [deleteTarget, removeSnippet]);

  const handleCopy = useCallback(async (snippet: Snippet) => {
    await navigator.clipboard.writeText(snippet.sql);
    setCopiedId(snippet.id);
    toast.success("Copied to clipboard!");
    setTimeout(() => setCopiedId(null), 2000);
  }, []);

  const handleUse = useCallback((snippet: Snippet) => {
    onUseSnippet?.(snippet.sql);
    onClose();
    toast.success(`Loaded "${snippet.name}"`);
  }, [onUseSnippet, onClose]);

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 backdrop-blur-sm">
        <div className="w-full max-w-4xl mx-4 h-[85vh] bg-card border border-border rounded-lg shadow-2xl overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10">
                <Code2 className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-lg font-semibold">SQL Snippet Manager</h2>
                <p className="text-sm text-muted-foreground">
                  {snippets.length} snippet{snippets.length !== 1 ? 's' : ''} saved
                </p>
              </div>
            </div>
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="w-5 h-5" />
            </Button>
          </div>

          {/* Toolbar */}
          <div className="flex items-center gap-3 px-6 py-3 border-b border-border">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search snippets..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
            <Button onClick={() => handleOpenForm()} className="gap-2">
              <Plus className="w-4 h-4" />
              New Snippet
            </Button>
          </div>

          {/* Content */}
          <ScrollArea className="flex-1">
            <div className="p-6">
              {loading ? (
                <div className="flex items-center justify-center py-12">
                  <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                </div>
              ) : filteredSnippets.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <FolderOpen className="w-12 h-12 mb-4 text-muted-foreground/50" />
                  <p className="text-lg font-medium text-muted-foreground">
                    {searchQuery ? "No snippets found" : "No snippets yet"}
                  </p>
                  <p className="text-sm text-muted-foreground/70 mb-4">
                    {searchQuery 
                      ? "Try a different search term" 
                      : "Save your frequently used SQL queries for quick access"}
                  </p>
                  {!searchQuery && (
                    <Button onClick={() => handleOpenForm()} variant="secondary" className="gap-2">
                      <Plus className="w-4 h-4" />
                      Create your first snippet
                    </Button>
                  )}
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredSnippets.map((snippet) => (
                    <div
                      key={snippet.id}
                      className={cn(
                        "border border-border rounded-lg overflow-hidden transition-all",
                        expandedId === snippet.id && "ring-1 ring-primary"
                      )}
                    >
                      {/* Snippet header */}
                      <div 
                        className="flex items-center gap-3 p-4 cursor-pointer hover:bg-muted/30 transition-colors"
                        onClick={() => setExpandedId(expandedId === snippet.id ? null : snippet.id)}
                      >
                        <FileCode className="w-5 h-5 text-primary shrink-0" />
                        <div className="flex-1 min-w-0">
                          <div className="font-medium truncate">{snippet.name}</div>
                          {snippet.comment && (
                            <div className="text-sm text-muted-foreground truncate">
                              {snippet.comment}
                            </div>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopy(snippet);
                            }}
                            className="h-8 w-8"
                          >
                            {copiedId === snippet.id ? (
                              <Check className="w-4 h-4 text-green-500" />
                            ) : (
                              <Copy className="w-4 h-4" />
                            )}
                          </Button>
                          {onUseSnippet && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleUse(snippet);
                              }}
                              className="h-8 text-xs"
                            >
                              Use
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenForm(snippet);
                            }}
                            className="h-8 w-8"
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              setDeleteTarget(snippet);
                            }}
                            className="h-8 w-8 text-destructive hover:text-destructive"
                          >
                            <Trash2 className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                      
                      {/* Expanded SQL view */}
                      {expandedId === snippet.id && (
                        <div className="border-t border-border bg-code-bg">
                          <pre 
                            className="p-4 font-mono text-sm overflow-x-auto max-h-64 scrollbar-thin"
                            dangerouslySetInnerHTML={{ __html: highlightSql(snippet.sql) }}
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </ScrollArea>
        </div>
      </div>

      {/* Add/Edit Dialog */}
      <Dialog open={showForm} onOpenChange={(open) => !open && handleCloseForm()}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {editingSnippet ? "Edit Snippet" : "New Snippet"}
            </DialogTitle>
            <DialogDescription>
              {editingSnippet 
                ? "Update your saved SQL snippet" 
                : "Save a SQL snippet for quick access later"}
            </DialogDescription>
          </DialogHeader>
          
          <div className="space-y-4 flex-1 overflow-auto py-4">
            <div className="space-y-2">
              <Label htmlFor="name">Name *</Label>
              <Input
                id="name"
                placeholder="e.g., Get active customers"
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                maxLength={100}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="comment">Comment</Label>
              <Input
                id="comment"
                placeholder="Optional description..."
                value={formData.comment}
                onChange={(e) => setFormData(prev => ({ ...prev, comment: e.target.value }))}
                maxLength={500}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="sql">SQL Code *</Label>
              <Textarea
                id="sql"
                placeholder="SELECT * FROM ..."
                value={formData.sql}
                onChange={(e) => setFormData(prev => ({ ...prev, sql: e.target.value }))}
                className="font-mono min-h-[200px] resize-none"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={handleCloseForm}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {editingSnippet ? "Save Changes" : "Save Snippet"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Snippet</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to delete "{deleteTarget?.name}"? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
