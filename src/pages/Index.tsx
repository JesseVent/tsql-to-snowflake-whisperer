import { useState, useEffect } from "react";
import { Header } from "@/components/Header";
import { TranslatorPanel } from "@/components/TranslatorPanel";
import { checkHealth } from "@/lib/api";

const Index = () => {
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    checkHealth().then(setIsConnected);
  }, []);

  return (
    <div className="flex flex-col h-screen bg-background">
      <Header isConnected={isConnected} />
      <main className="flex-1 min-h-0">
        <TranslatorPanel />
      </main>
    </div>
  );
};

export default Index;
