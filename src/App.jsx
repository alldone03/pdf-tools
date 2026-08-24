import React, { useState } from 'react';
import { Menu, Sparkles, Image, FileText, Layers, PenTool } from 'lucide-react';
import Sidebar from './components/Sidebar';
import ImageTools from './modules/ImageTools';
import PdfTools from './modules/PdfTools';
import OrganizePdf from './modules/OrganizePdf';
import SignPdf from './modules/SignPdf';

function App() {
  const [activeTab, setActiveTab] = useState('image');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const tabsInfo = {
    image: { label: 'Image Tools', icon: Image },
    pdf: { label: 'PDF Tools', icon: FileText },
    organize: { label: 'Organize PDF', icon: Layers },
    sign: { label: 'Sign PDF', icon: PenTool },
  };

  const ActiveIcon = tabsInfo[activeTab]?.icon || Sparkles;
  const activeLabel = tabsInfo[activeTab]?.label || 'Tools';

  const renderContent = () => {
    switch (activeTab) {
      case 'image': return <ImageTools />;
      case 'pdf': return <PdfTools />;
      case 'organize': return <OrganizePdf />;
      case 'sign': return <SignPdf />;
      default: return <ImageTools />;
    }
  };

  return (
    <div className="flex min-h-screen bg-base-100 text-base-content font-sans antialiased">
      {/* Sidebar / Mobile Drawer */}
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        isOpen={sidebarOpen} 
        setIsOpen={setSidebarOpen} 
      />

      {/* Main Container */}
      <div className="flex-1 flex flex-col min-w-0 w-full min-h-screen">
        {/* Mobile Top Header / Navbar */}
        <header className="sticky top-0 z-30 bg-base-200/90 backdrop-blur-md border-b border-base-300 px-4 py-3 flex items-center justify-between shadow-xs lg:hidden">
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="p-2 rounded-xl bg-base-100 text-base-content border border-base-300 hover:bg-base-300 active:scale-95 transition-all cursor-pointer"
              aria-label="Open menu navigation"
            >
              <Menu size={20} />
            </button>
            <div className="flex items-center space-x-2">
              <div className="w-7 h-7 rounded-lg bg-primary text-primary-content flex items-center justify-center font-bold text-xs shadow-xs">
                UT
              </div>
              <span className="font-bold text-base tracking-tight text-primary">Unified Tools</span>
            </div>
          </div>

          {/* Current Active Tab Badge */}
          <div className="flex items-center space-x-1.5 px-2.5 py-1 bg-primary/10 text-primary border border-primary/20 rounded-full text-xs font-semibold">
            <ActiveIcon size={14} />
            <span className="truncate max-w-[120px]">{activeLabel}</span>
          </div>
        </header>

        {/* Content Area */}
        <main className="flex-1 min-w-0 overflow-auto pb-20 lg:pb-0">
          {renderContent()}
        </main>

        {/* Mobile Bottom Navigation Bar */}
        <nav 
          aria-label="Mobile quick navigation" 
          className="fixed bottom-0 left-0 right-0 z-30 bg-base-200/95 backdrop-blur-md border-t border-base-300 px-2 py-1.5 flex items-center justify-around shadow-lg lg:hidden"
        >
          {Object.entries(tabsInfo).map(([tabKey, info]) => {
            const TabIcon = info.icon;
            const isCurrent = activeTab === tabKey;
            return (
              <button
                key={tabKey}
                onClick={() => setActiveTab(tabKey)}
                className={`flex flex-col items-center justify-center py-1 px-2.5 rounded-xl transition-all cursor-pointer ${
                  isCurrent
                    ? 'text-primary font-bold scale-105'
                    : 'text-base-content/60 hover:text-base-content'
                }`}
              >
                <div className={`p-1 rounded-lg transition-colors ${isCurrent ? 'bg-primary/15' : ''}`}>
                  <TabIcon size={18} />
                </div>
                <span className="text-[10px] mt-0.5 leading-tight">{info.label.replace(' Tools', '')}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export default App;
