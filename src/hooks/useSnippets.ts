import { useState, useEffect, useCallback } from "react";
import { 
  Snippet, 
  getAllSnippets, 
  saveSnippet, 
  updateSnippet, 
  deleteSnippet 
} from "@/lib/snippetDb";

export function useSnippets() {
  const [snippets, setSnippets] = useState<Snippet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSnippets = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAllSnippets();
      setSnippets(data);
      setError(null);
    } catch (err) {
      setError("Failed to load snippets");
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSnippets();
  }, [loadSnippets]);

  const addSnippet = useCallback(async (name: string, comment: string, sql: string) => {
    try {
      const newSnippet = await saveSnippet({ name, comment, sql });
      setSnippets(prev => [newSnippet, ...prev]);
      return newSnippet;
    } catch (err) {
      setError("Failed to save snippet");
      throw err;
    }
  }, []);

  const editSnippet = useCallback(async (id: string, updates: { name?: string; comment?: string; sql?: string }) => {
    try {
      const updated = await updateSnippet(id, updates);
      if (updated) {
        setSnippets(prev => prev.map(s => s.id === id ? updated : s));
      }
      return updated;
    } catch (err) {
      setError("Failed to update snippet");
      throw err;
    }
  }, []);

  const removeSnippet = useCallback(async (id: string) => {
    try {
      await deleteSnippet(id);
      setSnippets(prev => prev.filter(s => s.id !== id));
    } catch (err) {
      setError("Failed to delete snippet");
      throw err;
    }
  }, []);

  return {
    snippets,
    loading,
    error,
    addSnippet,
    editSnippet,
    removeSnippet,
    refresh: loadSnippets,
  };
}
