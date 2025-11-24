import { GoogleGenAI, Type } from "@google/genai";
import { Product, Sale } from "../types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

export const analyzeData = async (
  dataType: 'inventory' | 'sales',
  data: Product[] | Sale[]
): Promise<string> => {
  if (!apiKey) {
    return "API Key is missing. Please check your configuration.";
  }

  // Smart Sampling: If data is large (>100), don't just take the first 50.
  // Take Top 30 (Highest Value), Bottom 30 (Lowest Value), and 30 Random for distribution.
  let dataSlice: any[] = data;
  let sampleNote = "";

  if (data.length > 100) {
    sampleNote = `(Analysis based on a statistical sample of ${Math.min(data.length, 90)} records from a total of ${data.length})`;
    
    // Helper to get value for sorting
    const getValue = (item: any) => dataType === 'inventory' ? item.price * item.stock : item.total;
    
    const sorted = [...data].sort((a, b) => getValue(b) - getValue(a));
    
    const top = sorted.slice(0, 30);
    const bottom = sorted.slice(-30);
    // Random sample from the middle
    const middle = sorted.slice(30, -30);
    const random = middle.sort(() => 0.5 - Math.random()).slice(0, 30);
    
    dataSlice = [...top, ...random, ...bottom];
  } else {
    dataSlice = data; // Use all data if small
  }

  const jsonString = JSON.stringify(dataSlice);

  const prompt = `
    You are an expert ERP Data Analyst. 
    Analyze the following ${dataType} data (JSON format).
    
    Context: ${sampleNote}
    Total Records: ${data.length}
    
    Sample Data:
    ${jsonString}

    Provide a professional executive summary in Markdown format.
    
    Required Structure:
    ### Executive Summary
    (2-3 sentences on the overall health)
    
    ### Key Metrics
    (Bullet points with calculated totals like Revenue, Total Stock Value, etc. based on the sample)
    
    ### Trend Analysis
    - Identify top performers.
    - Identify underperforming items or dead stock.
    - Spot outliers (e.g., unusually high prices or zero stock).
    
    ### Data Quality Check
    - Mention if there are any potential duplicates, missing fields, or inconsistent data detected in the sample.
    
    ### Strategic Recommendations
    (3 actionable steps for the business owner)
    
    Do not use code blocks. Use **bold** for values.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        thinkingConfig: { thinkingBudget: 0 } 
      }
    });
    return response.text || "No analysis could be generated.";
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "Failed to generate analysis. Please check your network or API key.";
  }
};

export const parseCSV = (content: string): any[] => {
  const lines = content.split(/\r?\n/).filter(line => line.trim() !== '');
  if (lines.length < 2) return [];

  // Robust line parser handling quotes
  const parseLine = (line: string) => {
      const parts: string[] = [];
      let current = '';
      let inQuote = false;
      
      for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"') {
              if (inQuote && line[i + 1] === '"') {
                  current += '"'; // Handle escaped quotes
                  i++;
              } else {
                  inQuote = !inQuote;
              }
          } else if (char === ',' && !inQuote) {
              parts.push(current.trim());
              current = '';
          } else {
              current += char;
          }
      }
      parts.push(current.trim());
      return parts;
  };

  // Clean headers: remove quotes, lowercase, remove non-alphanumeric for safe matching
  const headers = parseLine(lines[0]).map(h => h.replace(/^"|"$/g, '').toLowerCase().replace(/[^a-z0-9]/g, ''));
  
  const result = [];

  for (let i = 1; i < lines.length; i++) {
    const currentLineRaw = lines[i];
    if (!currentLineRaw.trim()) continue;

    const values = parseLine(currentLineRaw).map(v => v.replace(/^"|"$/g, ''));
    
    // Allow loose matching of column count (sometimes trailing empty cols)
    const obj: any = {};
    headers.forEach((header, index) => {
      if (index < values.length) {
          let value: any = values[index];
          // Basic type inference (avoid converting IDs to numbers if possible)
          if (!isNaN(Number(value)) && value !== '' && !header.includes('id') && !header.includes('date')) {
             value = Number(value);
          }
          obj[header] = value;
      }
    });
    // Only add if object has some data
    if (Object.keys(obj).length > 0) {
        result.push(obj);
    }
  }
  return result;
};