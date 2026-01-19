import { useState, useEffect } from "react";
import { Header } from "@/components/Header";
import { TranslatorPanel } from "@/components/TranslatorPanel";
import { DataAnalyzer } from "@/components/DataAnalyzer";
import { checkHealth } from "@/lib/api";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Languages, Database } from "lucide-react";

const Index = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [activeTab, setActiveTab] = useState<'translator' | 'analyzer'>('translator');

  useEffect(() => {
    checkHealth().then(setIsConnected);
  }, []);

  return (
    <div className="flex flex-col h-screen bg-background">
      <Header isConnected={isConnected} />
      <main className="flex-1 min-h-0 flex flex-col">
        <Tabs 
          value={activeTab} 
          onValueChange={(v) => setActiveTab(v as 'translator' | 'analyzer')}
          className="flex-1 flex flex-col min-h-0"
        >
          <div className="border-b border-border px-4">
            <TabsList className="h-12 bg-transparent p-0 gap-4">
              <TabsTrigger 
                value="translator" 
                className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-2 pb-3 pt-3 gap-2"
              >
                <Languages className="w-4 h-4" />
                SQL Translator
              </TabsTrigger>
              <TabsTrigger 
                value="analyzer" 
                className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary rounded-none px-2 pb-3 pt-3 gap-2"
              >
                <Database className="w-4 h-4" />
                Data Analyzer
              </TabsTrigger>
            </TabsList>
          </div>
          <TabsContent value="translator" className="flex-1 mt-0 min-h-0">
            <TranslatorPanel />
          </TabsContent>
          <TabsContent value="analyzer" className="flex-1 mt-0 min-h-0">
            <DataAnalyzer />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
};

export default Index;
