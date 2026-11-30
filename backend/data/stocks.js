export const STOCKS = [
  { symbol: 'VNM', name: 'Vinamilk', sector: 'Consumer Staples', exchange: 'HOSE', basePrice: 65800, avgVolume: 2100000, volatility: 0.012, drift: 0.0001 },
  { symbol: 'VCB', name: 'Vietcombank', sector: 'Banking', exchange: 'HOSE', basePrice: 92400, avgVolume: 1900000, volatility: 0.013, drift: 0.0003 },
  { symbol: 'HPG', name: 'Hoa Phat Group', sector: 'Materials', exchange: 'HOSE', basePrice: 27400, avgVolume: 21000000, volatility: 0.019, drift: 0.0003 },
  { symbol: 'FPT', name: 'FPT Corporation', sector: 'Technology', exchange: 'HOSE', basePrice: 125800, avgVolume: 2600000, volatility: 0.015, drift: 0.0006 },
  { symbol: 'SSI', name: 'SSI Securities', sector: 'Financial Services', exchange: 'HOSE', basePrice: 30200, avgVolume: 12000000, volatility: 0.022, drift: 0.0002 }
];

// Ticker-tape indices. `tick` is the rounding step and `decimals` the display precision,
// so each index keeps a sensible number of decimals.
export const INDICES = [
  { symbol: 'VNINDEX', name: 'VN-Index', base: 1285.4, volatility: 0.009, drift: 0.0002, tick: 0.01, decimals: 2 },
  { symbol: 'VN30', name: 'VN30', base: 1342.7, volatility: 0.01, drift: 0.0002, tick: 0.01, decimals: 2 },
  { symbol: 'HNX', name: 'HNX-Index', base: 236.8, volatility: 0.011, drift: 0.0001, tick: 0.01, decimals: 2 },
];
