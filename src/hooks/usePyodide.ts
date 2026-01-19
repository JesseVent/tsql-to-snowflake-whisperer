import { useState, useEffect, useRef, useCallback } from 'react';

declare global {
  interface Window {
    loadPyodide: (config: { indexURL: string }) => Promise<any>;
  }
}

interface PyodideState {
  ready: boolean;
  loading: boolean;
  error: string | null;
  progress: string;
}

export function usePyodide() {
  const [state, setState] = useState<PyodideState>({
    ready: false,
    loading: true,
    error: null,
    progress: 'Loading Pyodide runtime...',
  });
  const pyodideRef = useRef<any>(null);

  useEffect(() => {
    let mounted = true;

    async function initPyodide() {
      try {
        // Load Pyodide script if not already loaded
        if (!window.loadPyodide) {
          setState(s => ({ ...s, progress: 'Loading Pyodide script...' }));
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/pyodide.js';
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Failed to load Pyodide script'));
            document.head.appendChild(script);
          });
        }

        if (!mounted) return;
        setState(s => ({ ...s, progress: 'Initializing Python runtime...' }));

        // Load Pyodide runtime
        const pyodide = await window.loadPyodide({
          indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.25.0/full/',
        });

        if (!mounted) return;
        setState(s => ({ ...s, progress: 'Loading package manager...' }));

        // Load micropip
        await pyodide.loadPackage('micropip');
        const micropip = pyodide.pyimport('micropip');

        if (!mounted) return;
        setState(s => ({ ...s, progress: 'Installing SQLGlot...' }));

        // Install sqlglot
        await micropip.install('sqlglot');

        if (!mounted) return;
        pyodideRef.current = pyodide;
        setState({
          ready: true,
          loading: false,
          error: null,
          progress: 'Ready',
        });
      } catch (error) {
        if (!mounted) return;
        setState({
          ready: false,
          loading: false,
          error: error instanceof Error ? error.message : 'Failed to initialize Pyodide',
          progress: '',
        });
      }
    }

    initPyodide();

    return () => {
      mounted = false;
    };
  }, []);

  const runPython = useCallback(async (code: string): Promise<string> => {
    if (!pyodideRef.current) {
      throw new Error('Pyodide not initialized');
    }
    return await pyodideRef.current.runPythonAsync(code);
  }, []);

  return {
    ...state,
    runPython,
    pyodide: pyodideRef.current,
  };
}
