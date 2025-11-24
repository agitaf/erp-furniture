import React, { useState, useEffect, useMemo } from 'react';
import { ViewState, Product, Sale } from './types';
import { Dashboard } from './components/Dashboard';
import { Table } from './components/Table';
import { CSVImport } from './components/CSVImport';
import { analyzeData } from './services/geminiService';

// Mock Initial Data
const INITIAL_PRODUCTS: Product[] = [
  { id: '1', name: 'Ergonomic Chair', category: 'Office', price: 250, stock: 45, lastUpdated: '2023-10-01' },
  { id: '2', name: 'Standing Desk', category: 'Office', price: 450, stock: 12, lastUpdated: '2023-10-02' },
  { id: '3', name: 'Monitor Arm', category: 'Electronics', price: 80, stock: 8, lastUpdated: '2023-10-05' },
  { id: '4', name: 'Mechanical Keyboard', category: 'Electronics', price: 120, stock: 0, lastUpdated: '2023-10-06' },
  { id: '5', name: 'Desk Mat', category: 'Accessories', price: 25, stock: 100, lastUpdated: '2023-10-07' },
];

const INITIAL_SALES: Sale[] = [
  { id: '101', productId: '1', productName: 'Ergonomic Chair', quantity: 2, total: 500, date: '2023-10-01' },
  { id: '102', productId: '2', productName: 'Standing Desk', quantity: 1, total: 450, date: '2023-10-02' },
  { id: '103', productId: '3', productName: 'Monitor Arm', quantity: 3, total: 240, date: '2023-10-05' },
  { id: '104', productId: '5', productName: 'Desk Mat', quantity: 5, total: 125, date: '2023-10-08' },
];

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<ViewState>(ViewState.DASHBOARD);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [sales, setSales] = useState<Sale[]>(INITIAL_SALES);
  
  // AI Analysis State
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [aiInsight, setAiInsight] = useState<string | null>(null);
  const [insightType, setInsightType] = useState<'inventory' | 'sales' | null>(null);
  const [hasNewImport, setHasNewImport] = useState(false);
  
  // Notification State
  const [notification, setNotification] = useState<{message: string, type: 'success' | 'error' | 'info'} | null>(null);

  // --- FILTERS ---
  // Inventory Filters
  const [invSearch, setInvSearch] = useState('');
  const [invCategory, setInvCategory] = useState('All');
  const [invStockStatus, setInvStockStatus] = useState('All'); // All, Low, Out

  // Sales Filters
  const [salesSearch, setSalesSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  // Auto dismiss notification
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  // Derived State for Filters
  const categories = useMemo(() => ['All', ...new Set(products.map(p => p.category).filter(Boolean))], [products]);

  const filteredProducts = useMemo(() => {
    return products.filter(p => {
      const matchesSearch = p.name.toLowerCase().includes(invSearch.toLowerCase()) || 
                            p.id.toLowerCase().includes(invSearch.toLowerCase());
      const matchesCategory = invCategory === 'All' || p.category === invCategory;
      
      let matchesStock = true;
      if (invStockStatus === 'Low') matchesStock = p.stock > 0 && p.stock < 10;
      if (invStockStatus === 'Out') matchesStock = p.stock === 0;

      return matchesSearch && matchesCategory && matchesStock;
    });
  }, [products, invSearch, invCategory, invStockStatus]);

  const filteredSales = useMemo(() => {
    return sales.filter(s => {
      const matchesSearch = s.productName.toLowerCase().includes(salesSearch.toLowerCase()) || 
                            s.id.toLowerCase().includes(salesSearch.toLowerCase());
      
      let matchesDate = true;
      if (startDate) matchesDate = matchesDate && s.date >= startDate;
      if (endDate) matchesDate = matchesDate && s.date <= endDate;

      return matchesSearch && matchesDate;
    });
  }, [sales, salesSearch, startDate, endDate]);


  const handleInventoryImport = (data: any[]) => {
    try {
        const mappedProducts: Product[] = data.map((d, idx) => ({
            // Keys are normalized to lowercase alphanumeric by the service (e.g. "Product Name" -> "productname")
            id: String(d.id || d.productid || `csv-prod-${Date.now()}-${idx}`),
            name: d.name || d.productname || d.item || 'Unknown Product',
            category: d.category || 'Uncategorized',
            price: Number(d.price) || Number(d.cost) || 0,
            stock: Number(d.stock) || Number(d.quantity) || Number(d.qty) || 0,
            lastUpdated: new Date().toISOString().split('T')[0]
        }));

        if (mappedProducts.length === 0) {
             setNotification({ message: "No valid product data found in CSV.", type: 'error' });
             return;
        }

        setProducts(prev => [...prev, ...mappedProducts]);
        setHasNewImport(true);
        setNotification({ message: `Imported ${mappedProducts.length} items. Run Analysis to process new data.`, type: 'success' });
    } catch (e) {
        console.error(e);
        setNotification({ message: "Failed to process Inventory CSV.", type: 'error' });
    }
  };

  const handleSalesImport = (data: any[]) => {
    try {
        const mappedSales: Sale[] = data.map((d, idx) => ({
            id: String(d.id || d.transactionid || d.orderid || `sale-${Date.now()}-${idx}`),
            productId: String(d.productid || d.sku || 'unknown'),
            productName: d.productname || d.name || d.item || 'Unknown Item',
            quantity: Number(d.quantity) || Number(d.qty) || 1,
            total: Number(d.total) || Number(d.amount) || Number(d.price) || 0,
            date: d.date || new Date().toISOString().split('T')[0]
        }));

        if (mappedSales.length === 0) {
            setNotification({ message: "No valid sales data found in CSV.", type: 'error' });
            return;
        }

        setSales(prev => [...prev, ...mappedSales]);
        setHasNewImport(true);
        setNotification({ message: `Imported ${mappedSales.length} sales records. Run Analysis to process new data.`, type: 'success' });
    } catch (e) {
        console.error(e);
        setNotification({ message: "Failed to process Sales CSV.", type: 'error' });
    }
  };

  const resetData = () => {
      if(window.confirm("Are you sure you want to reset data to defaults?")) {
          setProducts(INITIAL_PRODUCTS);
          setSales(INITIAL_SALES);
          setAiInsight(null);
          setHasNewImport(false);
          setNotification({ message: "Data reset to defaults.", type: 'success' });
      }
  }

  const runAnalysis = async (type: 'inventory' | 'sales') => {
    setIsAnalyzing(true);
    setInsightType(type);
    const data = type === 'inventory' ? products : sales;
    
    const result = await analyzeData(type, data);
    
    setAiInsight(result);
    setIsAnalyzing(false);
    setHasNewImport(false); // Reset flag after analysis
    setNotification({ message: "Analysis complete based on latest data.", type: 'info' });
  };

  const renderMarkdown = (text: string) => {
    if (!text) return { __html: '' };
    const html = text
        .replace(/\*\*(.*?)\*\*/g, '<strong class="text-indigo-900">$1</strong>')
        .replace(/### (.*?)\n/g, '<h4 class="text-lg font-bold text-indigo-800 mt-6 mb-2 flex items-center gap-2"><span class="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>$1</h4>')
        .replace(/## (.*?)\n/g, '<h3 class="text-xl font-bold text-indigo-900 mt-8 mb-4 border-b border-indigo-100 pb-2">$1</h3>')
        .replace(/- (.*?)\n/g, '<li class="ml-4 list-disc text-slate-700 mb-1">$1</li>')
        .replace(/\n/g, '<br/>');
    return { __html: html };
  };

  const renderContent = () => {
    switch (currentView) {
      case ViewState.DASHBOARD:
        return <Dashboard products={products} sales={sales} />;
      
      case ViewState.INVENTORY:
        return (
          <div className="space-y-6 animate-fade-in">
             {hasNewImport && (
                <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-r shadow-sm flex justify-between items-center">
                    <div>
                        <p className="font-bold text-blue-700">New CSV Data Imported</p>
                        <p className="text-sm text-blue-600">Your inventory has been updated. Run the AI analysis to identify new stock trends.</p>
                    </div>
                    <button 
                        onClick={() => runAnalysis('inventory')}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold py-2 px-4 rounded shadow transition-colors"
                    >
                        Analyze Now
                    </button>
                </div>
            )}

            {/* Inventory Filters */}
            <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex flex-col md:flex-row gap-4 items-center">
                <div className="relative flex-1 w-full">
                    <span className="absolute left-3 top-2.5 text-slate-400">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                    </span>
                    <input 
                        type="text" 
                        placeholder="Search products..." 
                        className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all text-sm"
                        value={invSearch}
                        onChange={(e) => setInvSearch(e.target.value)}
                    />
                </div>
                <div className="flex gap-4 w-full md:w-auto">
                    <select 
                        className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5 outline-none"
                        value={invCategory}
                        onChange={(e) => setInvCategory(e.target.value)}
                    >
                        {categories.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                    </select>
                    <select 
                        className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2.5 outline-none"
                        value={invStockStatus}
                        onChange={(e) => setInvStockStatus(e.target.value)}
                    >
                        <option value="All">All Stock Levels</option>
                        <option value="Low">Low Stock (&lt;10)</option>
                        <option value="Out">Out of Stock (0)</option>
                    </select>
                </div>
            </div>

            <Table 
              title="Inventory Management"
              data={filteredProducts}
              columns={[
                { header: 'ID', accessor: 'id', sortable: true },
                { header: 'Product Name', accessor: 'name', sortable: true, render: (val) => <span className="font-medium text-slate-800">{val}</span> },
                { header: 'Category', accessor: 'category', sortable: true, render: (val) => <span className="px-2 py-1 bg-slate-100 rounded text-xs text-slate-600 font-medium">{val}</span> },
                { header: 'Price', accessor: 'price', sortable: true, render: (val) => `$${val.toLocaleString()}` },
                { header: 'Stock', accessor: 'stock', sortable: true, render: (val) => (
                    <div className={`flex items-center gap-2 ${val < 10 ? 'text-red-600 font-semibold' : 'text-slate-600'}`}>
                        {val < 10 && val > 0 && <span className="w-2 h-2 rounded-full bg-orange-500"></span>}
                        {val === 0 && <span className="w-2 h-2 rounded-full bg-red-500"></span>}
                        {val === 0 ? 'Out of Stock' : val}
                    </div>
                )},
              ]}
              actions={
                <div className="flex flex-wrap gap-2">
                    <button 
                        onClick={() => runAnalysis('inventory')}
                        disabled={isAnalyzing}
                        className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all text-sm font-medium disabled:opacity-50 ${hasNewImport ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md ring-2 ring-indigo-200 ring-offset-1' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'}`}
                    >
                        {isAnalyzing && insightType === 'inventory' ? (
                            <>
                                <svg className="animate-spin h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                </svg>
                                Analyzing...
                            </>
                        ) : (hasNewImport ? '⚡ Analyze New Data' : '✨ Analyze Stock')}
                    </button>
                    <CSVImport label="Inventory" onDataLoaded={handleInventoryImport} />
                </div>
              }
            />
            {aiInsight && insightType === 'inventory' && (
                <div className="bg-gradient-to-br from-indigo-50 to-white p-6 rounded-xl border border-indigo-100 shadow-sm animate-fade-in">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="text-lg font-bold text-indigo-900 flex items-center gap-2">
                            <svg className="w-5 h-5 text-indigo-500" fill="currentColor" viewBox="0 0 20 20"><path d="M10 2a6 6 0 00-6 6v3.586l-.707.707A1 1 0 004 14h12a1 1 0 00.707-1.707L16 11.586V8a6 6 0 00-6-6zM10 18a3 3 0 01-3-3h6a3 3 0 01-3 3z"/></svg>
                            AI Inventory Insights
                        </h3>
                        <button onClick={() => setAiInsight(null)} className="text-indigo-400 hover:text-indigo-600 transition-colors">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                        </button>
                    </div>
                    <div className="prose prose-sm prose-indigo max-w-none text-slate-700">
                        <div dangerouslySetInnerHTML={renderMarkdown(aiInsight)} />
                    </div>
                </div>
            )}
          </div>
        );

      case ViewState.SALES:
        return (
            <div className="space-y-6 animate-fade-in">
              {hasNewImport && (
                <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-r shadow-sm flex justify-between items-center">
                    <div>
                        <p className="font-bold text-blue-700">New Sales Data Imported</p>
                        <p className="text-sm text-blue-600">Sales records updated. Analyze now to find the latest revenue trends.</p>
                    </div>
                    <button 
                        onClick={() => runAnalysis('sales')}
                        className="bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold py-2 px-4 rounded shadow transition-colors"
                    >
                        Analyze Now
                    </button>
                </div>
            )}

              {/* Sales Filters */}
              <div className="bg-white p-4 rounded-xl shadow-sm border border-slate-100 flex flex-col lg:flex-row gap-4 items-center">
                <div className="relative flex-1 w-full">
                    <span className="absolute left-3 top-2.5 text-slate-400">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"></path></svg>
                    </span>
                    <input 
                        type="text" 
                        placeholder="Search transactions..." 
                        className="w-full pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent outline-none transition-all text-sm"
                        value={salesSearch}
                        onChange={(e) => setSalesSearch(e.target.value)}
                    />
                </div>
                <div className="flex flex-col sm:flex-row gap-4 w-full lg:w-auto items-center">
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <span className="text-xs text-slate-500 font-medium uppercase">From:</span>
                        <input 
                            type="date" 
                            className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2 outline-none w-full sm:w-auto"
                            value={startDate}
                            onChange={(e) => setStartDate(e.target.value)}
                        />
                    </div>
                    <div className="flex items-center gap-2 w-full sm:w-auto">
                        <span className="text-xs text-slate-500 font-medium uppercase">To:</span>
                        <input 
                            type="date" 
                            className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block p-2 outline-none w-full sm:w-auto"
                            value={endDate}
                            onChange={(e) => setEndDate(e.target.value)}
                        />
                    </div>
                </div>
            </div>

              <Table 
                title="Sales Transactions"
                data={filteredSales}
                columns={[
                  { header: 'Tx ID', accessor: 'id', sortable: true },
                  { header: 'Product', accessor: 'productName', sortable: true, render: (val) => <span className="font-medium text-slate-800">{val}</span> },
                  { header: 'Qty', accessor: 'quantity', sortable: true },
                  { header: 'Total', accessor: 'total', sortable: true, render: (val) => <span className="font-semibold text-emerald-600">+${val.toLocaleString()}</span> },
                  { header: 'Date', accessor: 'date', sortable: true, render: (val) => <span className="text-slate-500 text-xs">{val}</span> },
                ]}
                actions={
                    <div className="flex flex-wrap gap-2">
                        <button 
                            onClick={() => runAnalysis('sales')}
                            disabled={isAnalyzing}
                            className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-all text-sm font-medium disabled:opacity-50 ${hasNewImport ? 'bg-indigo-600 text-white hover:bg-indigo-700 shadow-md ring-2 ring-indigo-200 ring-offset-1' : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100'}`}
                        >
                             {isAnalyzing && insightType === 'sales' ? (
                                <>
                                    <svg className="animate-spin h-4 w-4 text-current" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                                    </svg>
                                    Analyzing...
                                </>
                            ) : (hasNewImport ? '⚡ Analyze New Data' : '✨ Analyze Sales')}
                        </button>
                        <CSVImport label="Sales" onDataLoaded={handleSalesImport} />
                    </div>
                  }
              />
               {aiInsight && insightType === 'sales' && (
                <div className="bg-gradient-to-br from-indigo-50 to-white p-6 rounded-xl border border-indigo-100 shadow-sm animate-fade-in">
                    <div className="flex justify-between items-start mb-4">
                        <h3 className="text-lg font-bold text-indigo-900 flex items-center gap-2">
                            <svg className="w-5 h-5 text-indigo-500" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z" clipRule="evenodd"/></svg>
                            AI Sales Analysis
                        </h3>
                        <button onClick={() => setAiInsight(null)} className="text-indigo-400 hover:text-indigo-600 transition-colors">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12"></path></svg>
                        </button>
                    </div>
                    <div className="prose prose-sm prose-indigo max-w-none text-slate-700">
                         <div dangerouslySetInnerHTML={renderMarkdown(aiInsight)} />
                    </div>
                </div>
            )}
            </div>
          );
      default: return null;
    }
  };

  return (
    <div className="flex h-screen bg-slate-50 font-sans">
        {/* Toast Notification */}
        {notification && (
            <div className={`fixed top-4 right-4 z-[60] px-6 py-4 rounded-lg shadow-xl text-white font-medium flex items-center gap-3 animate-[slideIn_0.3s_ease-out] ${notification.type === 'success' ? 'bg-emerald-600' : notification.type === 'error' ? 'bg-red-600' : 'bg-blue-600'}`}>
                {notification.type === 'success' ? (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7"></path></svg>
                ) : notification.type === 'error' ? (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                ) : (
                    <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"></path></svg>
                )}
                {notification.message}
            </div>
        )}

      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 text-white flex-col fixed h-full z-20 hidden md:flex shadow-2xl">
        <div className="p-6 border-b border-slate-800">
          <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-indigo-400 to-cyan-400 bg-clip-text text-transparent">Furniture ERP</h1>
          <p className="text-xs text-slate-500 mt-1 uppercase tracking-widest">System</p>
        </div>
        <nav className="flex-1 px-4 space-y-2 mt-6">
          <button 
            onClick={() => setCurrentView(ViewState.DASHBOARD)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${currentView === ViewState.DASHBOARD ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z"></path></svg>
            Dashboard
          </button>
          <button 
            onClick={() => setCurrentView(ViewState.INVENTORY)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${currentView === ViewState.INVENTORY ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"></path></svg>
            Inventory
          </button>
          <button 
            onClick={() => setCurrentView(ViewState.SALES)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${currentView === ViewState.SALES ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/20' : 'text-slate-400 hover:bg-slate-800 hover:text-white'}`}
          >
             <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"></path></svg>
            Sales
          </button>
        </nav>
        <div className="p-4">
             <button onClick={resetData} className="w-full py-2 px-4 rounded bg-slate-800 hover:bg-red-900/50 text-xs text-slate-400 hover:text-red-200 transition-colors flex items-center justify-center gap-2">
                <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"></path></svg>
                Reset Data
             </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <div className="md:hidden fixed w-full bg-slate-900 z-20 p-4 flex justify-between items-center shadow-md">
        <span className="font-bold text-white">Furniture ERP System</span>
        <div className="flex gap-4">
            <button onClick={() => setCurrentView(ViewState.DASHBOARD)} className={currentView === ViewState.DASHBOARD ? 'text-indigo-400' : 'text-slate-400'}>Dash</button>
            <button onClick={() => setCurrentView(ViewState.INVENTORY)} className={currentView === ViewState.INVENTORY ? 'text-indigo-400' : 'text-slate-400'}>Inv</button>
            <button onClick={() => setCurrentView(ViewState.SALES)} className={currentView === ViewState.SALES ? 'text-indigo-400' : 'text-slate-400'}>Sales</button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 md:ml-64 overflow-y-auto h-full p-4 pt-20 md:p-8 md:pt-8">
        <header className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
            <div>
                <h2 className="text-2xl font-bold text-slate-900">
                    {currentView === ViewState.DASHBOARD && 'Executive Dashboard'}
                    {currentView === ViewState.INVENTORY && 'Inventory Overview'}
                    {currentView === ViewState.SALES && 'Sales Analytics'}
                </h2>
                <p className="text-slate-500 text-sm mt-1">
                    {currentView === ViewState.DASHBOARD && 'Real-time overview of your business performance'}
                    {currentView === ViewState.INVENTORY && 'Manage stock levels and product catalog'}
                    {currentView === ViewState.SALES && 'Track revenue and transaction history'}
                </p>
            </div>
            
            {currentView === ViewState.DASHBOARD && (
                <div className="flex items-center gap-2 text-sm text-slate-500 bg-white px-3 py-1.5 rounded-full border border-slate-200 shadow-sm">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                    System Online
                </div>
            )}
        </header>
        
        <div className="min-h-[500px]">
            {renderContent()}
        </div>
      </main>
    </div>
  );
};

export default App;