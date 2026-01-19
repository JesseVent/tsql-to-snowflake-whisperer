import { openDB, DBSchema, IDBPDatabase } from 'idb';

export interface Snippet {
  id: string;
  name: string;
  comment: string;
  sql: string;
  createdAt: Date;
  updatedAt: Date;
}

interface SnippetDB extends DBSchema {
  snippets: {
    key: string;
    value: Snippet;
    indexes: { 'by-name': string; 'by-updated': Date };
  };
}

const DB_NAME = 'sql-translator-snippets';
const DB_VERSION = 1;

let dbInstance: IDBPDatabase<SnippetDB> | null = null;

async function getDB(): Promise<IDBPDatabase<SnippetDB>> {
  if (dbInstance) return dbInstance;
  
  dbInstance = await openDB<SnippetDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      const store = db.createObjectStore('snippets', { keyPath: 'id' });
      store.createIndex('by-name', 'name');
      store.createIndex('by-updated', 'updatedAt');
    },
  });
  
  return dbInstance;
}

export async function getAllSnippets(): Promise<Snippet[]> {
  const db = await getDB();
  const snippets = await db.getAll('snippets');
  return snippets.sort((a, b) => 
    new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export async function getSnippet(id: string): Promise<Snippet | undefined> {
  const db = await getDB();
  return db.get('snippets', id);
}

export async function saveSnippet(snippet: Omit<Snippet, 'id' | 'createdAt' | 'updatedAt'>): Promise<Snippet> {
  const db = await getDB();
  const now = new Date();
  const newSnippet: Snippet = {
    ...snippet,
    id: crypto.randomUUID(),
    createdAt: now,
    updatedAt: now,
  };
  await db.put('snippets', newSnippet);
  return newSnippet;
}

export async function updateSnippet(id: string, updates: Partial<Omit<Snippet, 'id' | 'createdAt'>>): Promise<Snippet | undefined> {
  const db = await getDB();
  const existing = await db.get('snippets', id);
  if (!existing) return undefined;
  
  const updated: Snippet = {
    ...existing,
    ...updates,
    updatedAt: new Date(),
  };
  await db.put('snippets', updated);
  return updated;
}

export async function deleteSnippet(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('snippets', id);
}

export async function searchSnippets(query: string): Promise<Snippet[]> {
  const all = await getAllSnippets();
  const lowerQuery = query.toLowerCase();
  return all.filter(
    s => s.name.toLowerCase().includes(lowerQuery) ||
         s.comment.toLowerCase().includes(lowerQuery) ||
         s.sql.toLowerCase().includes(lowerQuery)
  );
}
