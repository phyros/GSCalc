export type AngleMode = 'deg' | 'rad';

export type CalculationType = 'math' | 'assignment' | 'unit_conversion' | 'currency_conversion' | 'command' | 'error';

export interface CalculationEntry {
  id: string;
  calcNumber: number;
  rawInput: string;
  resolvedInput: string;
  result: string;
  displayResult: string;
  numericResult?: number;
  type: CalculationType;
  unit?: string;
  targetUnit?: string;
  conversionInfo?: string;
  timestamp: number;
  isFavorite?: boolean;
  recalculatedFromId?: string;
  error?: string;
  rawFormula?: string;
  calculationLog?: string[];
}

export interface VariableItem {
  name: string;
  value: string;
  numericValue: number;
  unit?: string;
  updatedAt: number;
  description?: string;
}

export interface UserConstant {
  name: string;
  value: string;
  numericValue: number;
  unit?: string;
  updatedAt: number;
  description?: string;
}

export interface FormulaVariableContext {
  symbol: string;
  label: string;
}

export interface FormulaDefinition {
  id: string;
  name: string;
  category: string; // Folder/Category (Electronics, Finance, Geometry, Automotive, Custom, etc.)
  rawFormula: string; // e.g. "D=(H*2)+CL"
  leftSide: string;
  rightSide: string;
  variables: FormulaVariableContext[];
  createdAt: number;
  description?: string;
  isBuiltin?: boolean;
}

export type InteractivePromptState =
  | {
      type: 'formula_create_var';
      rawFormula: string;
      leftSide: string;
      rightSide: string;
      varSymbols: string[];
      currentIndex: number;
      labels: Record<string, string>;
    }
  | {
      type: 'formula_create_name';
      rawFormula: string;
      leftSide: string;
      rightSide: string;
      varSymbols: string[];
      labels: Record<string, string>;
    }
  | {
      type: 'formula_create_category';
      rawFormula: string;
      leftSide: string;
      rightSide: string;
      varSymbols: string[];
      labels: Record<string, string>;
      formulaName: string;
    }
  | {
      type: 'formula_run';
      formula: FormulaDefinition;
      allVarSymbols: string[];
      currentIndex: number;
      values: Record<string, string>;
      targetCalcVar?: string;
    };

export interface CurrencyRateMap {
  [currencyCode: string]: number; // Rate relative to USD (1 USD = X target)
}

export interface FxRateState {
  base: string;
  rates: CurrencyRateMap;
  lastUpdated: number;
  status: 'current' | 'cached' | 'offline';
  source: string;
}

export type ThemeName = 'matrix' | 'cyber-amber' | 'slate' | 'tokyo-night' | 'dracula';

export interface UserSettings {
  angleMode: AngleMode;
  decimalPlaces: number;
  engineeringNotation: boolean;
  autoAnsOnAssignment: boolean;
  clearVarsOnExit: boolean;
  theme: ThemeName;
  soundEffects: boolean;
}
