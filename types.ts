export interface Product {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  lastUpdated: string;
}

export interface Sale {
  id: string;
  productId: string;
  productName: string;
  quantity: number;
  total: number;
  date: string;
}

export enum ViewState {
  DASHBOARD = 'DASHBOARD',
  INVENTORY = 'INVENTORY',
  SALES = 'SALES',
  SETTINGS = 'SETTINGS'
}

export interface AIAnalysisResult {
  summary: string;
  trends: string[];
  anomalies: string[];
  recommendation: string;
}
