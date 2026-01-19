import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Keyboard } from "lucide-react";
import { formatShortcut } from "@/hooks/useKeyboardShortcuts";

const shortcuts = [
  { key: 'Enter', ctrl: true, description: 'Translate SQL' },
  { key: 'C', ctrl: true, shift: true, description: 'Copy output to clipboard' },
  { key: 'X', ctrl: true, shift: true, description: 'Clear all' },
  { key: 'D', ctrl: true, shift: true, description: 'Toggle diff view' },
  { key: 'B', ctrl: true, shift: true, description: 'Open batch upload' },
  { key: 'S', ctrl: true, shift: true, description: 'Load sample SQL' },
];

export function KeyboardShortcutsHelp() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground">
          <Keyboard className="w-4 h-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Keyboard className="w-5 h-5" />
            Keyboard Shortcuts
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-1 mt-4">
          {shortcuts.map((shortcut, idx) => (
            <div
              key={idx}
              className="flex items-center justify-between py-2 px-3 rounded-lg hover:bg-muted/50"
            >
              <span className="text-sm text-muted-foreground">
                {shortcut.description}
              </span>
              <kbd className="px-2 py-1 text-xs font-mono bg-muted rounded border border-border">
                {formatShortcut(shortcut)}
              </kbd>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-4 text-center">
          Press <kbd className="px-1.5 py-0.5 text-xs font-mono bg-muted rounded border border-border">?</kbd> to toggle this dialog
        </p>
      </DialogContent>
    </Dialog>
  );
}
