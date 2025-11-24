import React, { useState, useMemo } from 'react';

interface Column<T> {
  header: string;
  accessor: keyof T;
  render?: (value: any, item: T) => React.ReactNode;
  sortable?: boolean;
}

interface TableProps<T> {
  data: T[];
  columns: Column<T>[];
  title: string;
  actions?: React.ReactNode;
}

export const Table = <T extends { id: string | number }>({ data, columns, title, actions }: TableProps<T>) => {
  const [sortConfig, setSortConfig] = useState<{ key: keyof T; direction: 'asc' | 'desc' } | null>(null);

  const handleSort = (key: keyof T) => {
    let direction: 'asc' | 'desc' = 'asc';
    if (sortConfig && sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
  };

  const sortedData = useMemo(() => {
    if (!sortConfig) return data;
    
    return [...data].sort((a, b) => {
      const aValue = a[sortConfig.key];
      const bValue = b[sortConfig.key];

      if (aValue < bValue) return sortConfig.direction === 'asc' ? -1 : 1;
      if (aValue > bValue) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });
  }, [data, sortConfig]);

  return (
    <div className="bg-white rounded-xl shadow-sm border border-slate-100 overflow-hidden">
      <div className="p-6 border-b border-slate-100 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <h3 className="text-lg font-bold text-slate-800">{title} <span className="text-slate-400 font-normal text-sm ml-2">({data.length} records)</span></h3>
        <div className="flex items-center gap-3 w-full md:w-auto justify-end">
            {actions}
        </div>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm text-slate-600">
          <thead className="bg-slate-50 text-xs uppercase font-semibold text-slate-500">
            <tr>
              {columns.map((col, idx) => (
                <th 
                  key={idx} 
                  className={`px-6 py-4 ${col.sortable ? 'cursor-pointer hover:bg-slate-100 hover:text-indigo-600 transition-colors select-none' : ''}`}
                  onClick={() => col.sortable && handleSort(col.accessor)}
                >
                  <div className="flex items-center gap-1">
                    {col.header}
                    {col.sortable && (
                      <span className="flex flex-col w-3">
                         <svg className={`w-2 h-2 ${sortConfig?.key === col.accessor && sortConfig.direction === 'asc' ? 'text-indigo-600' : 'text-slate-300'}`} fill="currentColor" viewBox="0 0 24 24"><path d="M12 4l-8 8h16l-8-8z"/></svg>
                         <svg className={`w-2 h-2 ${sortConfig?.key === col.accessor && sortConfig.direction === 'desc' ? 'text-indigo-600' : 'text-slate-300'}`} fill="currentColor" viewBox="0 0 24 24"><path d="M12 20l8-8H4l8 8z"/></svg>
                      </span>
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {sortedData.length === 0 ? (
                <tr>
                    <td colSpan={columns.length} className="px-6 py-8 text-center text-slate-400">
                        No data matches your criteria.
                    </td>
                </tr>
            ) : (
                sortedData.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50 transition-colors">
                    {columns.map((col, idx) => (
                    <td key={idx} className="px-6 py-4">
                        {col.render ? col.render(item[col.accessor], item) : String(item[col.accessor])}
                    </td>
                    ))}
                </tr>
                ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};