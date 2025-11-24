import React, { useMemo } from 'react';
import { Product, Sale } from '../types';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, Legend, ResponsiveContainer, 
  LineChart, Line, AreaChart, Area
} from 'recharts';

interface DashboardProps {
  products: Product[];
  sales: Sale[];
}

const StatCard: React.FC<{ title: string; value: string; trend?: string; color: string }> = ({ title, value, trend, color }) => (
  <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100 flex flex-col hover:shadow-md transition-shadow">
    <span className="text-slate-500 text-sm font-medium uppercase tracking-wider">{title}</span>
    <div className="flex items-end justify-between mt-2">
      <span className="text-3xl font-bold text-slate-800">{value}</span>
      {trend && (
        <span className={`text-sm font-semibold px-2 py-1 rounded-full ${trend.startsWith('+') ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
          {trend}
        </span>
      )}
    </div>
    <div className={`h-1 w-full mt-4 rounded-full ${color}`}></div>
  </div>
);

export const Dashboard: React.FC<DashboardProps> = ({ products, sales }) => {
  
  const stats = useMemo(() => {
    const totalInventoryValue = products.reduce((acc, p) => acc + (p.price * p.stock), 0);
    const lowStockCount = products.filter(p => p.stock < 10).length;
    const totalRevenue = sales.reduce((acc, s) => acc + s.total, 0);
    const totalSalesCount = sales.length;

    return { totalInventoryValue, lowStockCount, totalRevenue, totalSalesCount };
  }, [products, sales]);

  // Prepare data for charts
  const salesByProduct = useMemo(() => {
    const map = new Map<string, number>();
    sales.forEach(s => {
      map.set(s.productName, (map.get(s.productName) || 0) + s.total);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value })).slice(0, 10);
  }, [sales]);

  const inventoryLevels = useMemo(() => {
    return products.slice(0, 10).map(p => ({ name: p.name, stock: p.stock }));
  }, [products]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard 
          title="Total Revenue" 
          value={`$${stats.totalRevenue.toLocaleString()}`} 
          trend="+12.5%" 
          color="bg-indigo-500" 
        />
        <StatCard 
          title="Inventory Value" 
          value={`$${stats.totalInventoryValue.toLocaleString()}`} 
          color="bg-blue-500" 
        />
        <StatCard 
          title="Total Orders" 
          value={stats.totalSalesCount.toString()} 
          trend="+5.2%" 
          color="bg-emerald-500" 
        />
        <StatCard 
          title="Low Stock Items" 
          value={stats.lowStockCount.toString()} 
          trend={stats.lowStockCount > 5 ? "Critical" : "Stable"}
          color={stats.lowStockCount > 5 ? "bg-red-500" : "bg-slate-300"}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Top Revenue by Product</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={salesByProduct}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} tickFormatter={(value) => `$${value}`} />
                <RechartsTooltip 
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey="value" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-100">
          <h3 className="text-lg font-bold text-slate-800 mb-4">Inventory Levels (Top 10)</h3>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={inventoryLevels}>
                <defs>
                  <linearGradient id="colorStock" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8}/>
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <RechartsTooltip 
                  contentStyle={{ backgroundColor: '#fff', borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Area type="monotone" dataKey="stock" stroke="#3b82f6" fillOpacity={1} fill="url(#colorStock)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
};
