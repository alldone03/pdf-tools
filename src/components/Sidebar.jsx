import React, { useEffect } from 'react';
import { Image, FileText, Layers, PenTool, X, Sparkles, ShieldCheck } from 'lucide-react';

const Sidebar = ({ activeTab, setActiveTab, isOpen, setIsOpen }) => {
    const menuItems = [
        { 
            id: 'image', 
            icon: Image, 
            label: 'Image Tools',
            description: 'Convert, resize & merge'
        },
        { 
            id: 'pdf', 
            icon: FileText, 
            label: 'PDF Tools',
            description: 'PDF to images, compress & convert'
        },
        { 
            id: 'organize', 
            icon: Layers, 
            label: 'Organize PDF',
            description: 'Reorder, rotate & extract pages'
        },
        { 
            id: 'sign', 
            icon: PenTool, 
            label: 'Sign PDF',
            description: 'Add signature, text & shapes'
        },
    ];

    // Close sidebar on ESC key
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isOpen) {
                setIsOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, setIsOpen]);

    // Lock body scroll when mobile drawer is open
    useEffect(() => {
        if (isOpen) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
        return () => {
            document.body.style.overflow = '';
        };
    }, [isOpen]);

    const handleSelectTab = (tabId) => {
        setActiveTab(tabId);
        if (isOpen) {
            setIsOpen(false);
        }
    };

    return (
        <>
            {/* Mobile Backdrop Overlay */}
            {isOpen && (
                <div
                    onClick={() => setIsOpen(false)}
                    className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 lg:hidden transition-opacity duration-300 animate-fadeIn"
                    aria-hidden="true"
                />
            )}

            {/* Sidebar / Drawer Container */}
            <aside
                aria-label="Sidebar Navigation"
                className={`fixed top-0 bottom-0 left-0 z-50 w-72 max-w-[85vw] bg-base-200 text-base-content border-r border-base-300 flex flex-col shadow-2xl lg:shadow-none transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:w-64 lg:min-h-screen lg:z-auto ${
                    isOpen ? 'translate-x-0' : '-translate-x-full'
                }`}
            >
                {/* Header */}
                <div className="p-4 lg:p-5 border-b border-base-300 flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                        <div className="w-10 h-10 rounded-xl bg-primary text-primary-content flex items-center justify-center shadow-sm">
                            <Sparkles size={20} />
                        </div>
                        <div>
                            <h1 className="text-xl font-black tracking-tight text-primary leading-none">
                                Unified Tools
                            </h1>
                            <p className="text-[11px] text-base-content/60 mt-1 font-medium">Web Edition</p>
                        </div>
                    </div>

                    {/* Close button (Mobile only) */}
                    <button
                        onClick={() => setIsOpen(false)}
                        className="p-2 rounded-lg text-base-content/60 hover:text-base-content hover:bg-base-300 lg:hidden transition-colors"
                        aria-label="Close menu"
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Navigation Menu */}
                <nav className="flex-1 p-3 lg:p-4 space-y-1.5 overflow-y-auto">
                    <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-base-content/50">
                        Tools Navigation
                    </div>

                    {menuItems.map((item) => {
                        const isActive = activeTab === item.id;
                        const Icon = item.icon;

                        return (
                            <button
                                key={item.id}
                                onClick={() => handleSelectTab(item.id)}
                                className={`w-full flex items-center space-x-3.5 px-3.5 py-3 rounded-xl transition-all duration-200 text-left group ${
                                    isActive
                                        ? 'bg-primary text-primary-content font-bold shadow-md shadow-primary/20 scale-[1.01]'
                                        : 'text-base-content/80 hover:bg-base-300 hover:text-base-content font-medium'
                                }`}
                            >
                                <div className={`p-2 rounded-lg transition-colors ${
                                    isActive 
                                        ? 'bg-primary-content/15 text-primary-content' 
                                        : 'bg-base-100 text-base-content/70 group-hover:text-primary group-hover:bg-primary/10'
                                }`}>
                                    <Icon size={18} />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="text-sm font-semibold truncate leading-tight">{item.label}</div>
                                    <div className={`text-[11px] truncate mt-0.5 ${
                                        isActive ? 'text-primary-content/80' : 'text-base-content/50'
                                    }`}>
                                        {item.description}
                                    </div>
                                </div>
                            </button>
                        );
                    })}
                </nav>

                {/* Privacy Badge */}
                <div className="p-3 mx-3 lg:mx-4 mb-3 bg-base-100/60 rounded-xl border border-base-300 text-xs text-base-content/70 flex items-start gap-2.5">
                    <ShieldCheck size={18} className="text-success shrink-0 mt-0.5" />
                    <div>
                        <p className="font-semibold text-base-content leading-tight">100% Client-Side</p>
                        <p className="text-[11px] text-base-content/60 mt-0.5 leading-snug">Files are processed in your browser without uploading to any server.</p>
                    </div>
                </div>

                {/* Footer */}
                <div className="p-4 border-t border-base-300 text-center text-xs text-base-content/60 font-medium">
                    © 2026 Unified Tools by Alldone03
                </div>
            </aside>
        </>
    );
};

export default Sidebar;
