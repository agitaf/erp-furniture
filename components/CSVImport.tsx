
import React, { useRef, useState } from 'react';
import { parseCSV } from '../services/geminiService';

interface CSVImportProps {
  onDataLoaded: (data: any[]) => void;
  label: string;
}

export const CSVImport: React.FC<CSVImportProps> = ({ onDataLoaded, label }) => {
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== "text/csv" && !file.name.endsWith('.csv')) {
      setError("Please upload a valid CSV file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsedData = parseCSV(content);
        if (parsedData.length === 0) {
          setError("No valid data found in CSV.");
        } else {
          onDataLoaded(parsedData);
          if (fileInputRef.current) fileInputRef.current.value = ''; // Reset success
        }
      } catch (err) {
        setError("Error parsing CSV file.");
      }
    };
    reader.onerror = () => setError("Failed to read file.");
    reader.readAsText(file);
  };

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative group">
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          onClick={(e) => (e.currentTarget.value = '')} /* Allow re-uploading the same file */
          accept=".csv"
          className="absolute inset-0 w-full h-full opacity-0 cursor-pointer z-10"
        />
        <button className="flex items-center gap-2 bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 hover:text-indigo-600 px-4 py-2 rounded-lg transition-colors shadow-sm font-medium text-sm">
          <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="17 8 12 3 7 8"></polyline>
            <line x1="12" y1="3" x2="12" y2="15"></line>
          </svg>
          Import {label} CSV
        </button>
      </div>
      {error && <span className="text-red-500 text-sm font-medium animate-pulse">{error}</span>}
    </div>
  );
};
