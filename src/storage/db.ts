import { CalculationEntry, VariableItem, UserConstant, FormulaDefinition, UserSettings } from '../types/calculator';
import { BUILTIN_FORMULA_LIBRARY } from '../engine/formulaLibrary';

const DB_KEYS = {
  HISTORY: 'gscalc_history_v1',
  VARIABLES: 'gscalc_variables_v1',
  CONSTANTS: 'gscalc_constants_v1',
  FORMULAS: 'gscalc_formulas_v1',
  SETTINGS: 'gscalc_settings_v1',
};

export const DEFAULT_SETTINGS: UserSettings = {
  angleMode: 'rad',
  decimalPlaces: 6,
  engineeringNotation: false,
  autoAnsOnAssignment: true,
  clearVarsOnExit: false,
  theme: 'matrix',
  soundEffects: false,
};

export class LocalDatabase {
  // --- HISTORY ---
  public getHistory(): CalculationEntry[] {
    try {
      const data = localStorage.getItem(DB_KEYS.HISTORY);
      if (!data) return [];
      return JSON.parse(data);
    } catch {
      return [];
    }
  }

  public saveHistory(history: CalculationEntry[]): void {
    try {
      localStorage.setItem(DB_KEYS.HISTORY, JSON.stringify(history));
    } catch (e) {
      console.warn('Failed to save calculation history to localStorage', e);
    }
  }

  public addCalculation(entry: CalculationEntry): CalculationEntry[] {
    const list = this.getHistory();
    list.push(entry);
    this.saveHistory(list);
    return list;
  }

  public updateCalculation(id: string, patch: Partial<CalculationEntry>): CalculationEntry[] {
    const list = this.getHistory().map((item) => (item.id === id ? { ...item, ...patch } : item));
    this.saveHistory(list);
    return list;
  }

  public deleteCalculation(id: string): CalculationEntry[] {
    const list = this.getHistory().filter((item) => item.id !== id);
    this.saveHistory(list);
    return list;
  }

  public clearHistory(): void {
    try {
      localStorage.removeItem(DB_KEYS.HISTORY);
    } catch {
      // ignore
    }
  }

  // --- VARIABLES ---
  public getVariables(): Map<string, VariableItem> {
    try {
      const data = localStorage.getItem(DB_KEYS.VARIABLES);
      if (!data) return new Map();
      const obj = JSON.parse(data);
      const map = new Map<string, VariableItem>();
      for (const [k, v] of Object.entries(obj)) {
        map.set(k.toLowerCase(), v as VariableItem);
      }
      return map;
    } catch {
      return new Map();
    }
  }

  public saveVariables(vars: Map<string, VariableItem>): void {
    try {
      const obj: Record<string, VariableItem> = {};
      for (const [k, v] of vars.entries()) {
        obj[k] = v;
      }
      localStorage.setItem(DB_KEYS.VARIABLES, JSON.stringify(obj));
    } catch (e) {
      console.warn('Failed to save variables to localStorage', e);
    }
  }

  public clearVariables(): void {
    try {
      localStorage.removeItem(DB_KEYS.VARIABLES);
    } catch {
      // ignore
    }
  }

  // --- CONSTANTS (Permanent - not purged when variables are cleared) ---
  public getConstants(): Map<string, UserConstant> {
    try {
      const data = localStorage.getItem(DB_KEYS.CONSTANTS);
      if (!data) return new Map();
      const obj = JSON.parse(data);
      const map = new Map<string, UserConstant>();
      for (const [k, v] of Object.entries(obj)) {
        map.set(k.toLowerCase(), v as UserConstant);
      }
      return map;
    } catch {
      return new Map();
    }
  }

  public saveConstants(consts: Map<string, UserConstant>): void {
    try {
      const obj: Record<string, UserConstant> = {};
      for (const [k, v] of consts.entries()) {
        obj[k] = v;
      }
      localStorage.setItem(DB_KEYS.CONSTANTS, JSON.stringify(obj));
    } catch (e) {
      console.warn('Failed to save constants to localStorage', e);
    }
  }

  public clearConstants(): void {
    try {
      localStorage.removeItem(DB_KEYS.CONSTANTS);
    } catch {
      // ignore
    }
  }

  // --- FORMULAS ---
  public getFormulas(): FormulaDefinition[] {
    try {
      const data = localStorage.getItem(DB_KEYS.FORMULAS);
      if (!data) {
        this.saveFormulas(BUILTIN_FORMULA_LIBRARY);
        return BUILTIN_FORMULA_LIBRARY;
      }
      const list = JSON.parse(data) as FormulaDefinition[];
      if (!list || list.length === 0 || list.length < 5) {
        // Upgrade existing with built-in library
        const merged = [...BUILTIN_FORMULA_LIBRARY];
        for (const item of list) {
          if (!merged.some((b) => b.name.toLowerCase() === item.name.toLowerCase())) {
            merged.push(item);
          }
        }
        this.saveFormulas(merged);
        return merged;
      }
      return list;
    } catch {
      return BUILTIN_FORMULA_LIBRARY;
    }
  }

  public saveFormulas(formulas: FormulaDefinition[]): void {
    try {
      localStorage.setItem(DB_KEYS.FORMULAS, JSON.stringify(formulas));
    } catch (e) {
      console.warn('Failed to save formulas to localStorage', e);
    }
  }

  public addFormula(formula: FormulaDefinition): FormulaDefinition[] {
    const list = this.getFormulas().filter((f) => f.id !== formula.id && f.name.toLowerCase() !== formula.name.toLowerCase());
    list.push(formula);
    this.saveFormulas(list);
    return list;
  }

  public deleteFormula(nameOrId: string): FormulaDefinition[] {
    const target = nameOrId.toLowerCase();
    const list = this.getFormulas().filter((f) => f.id.toLowerCase() !== target && f.name.toLowerCase() !== target);
    this.saveFormulas(list);
    return list;
  }

  // --- SETTINGS ---
  public getSettings(): UserSettings {
    try {
      const data = localStorage.getItem(DB_KEYS.SETTINGS);
      if (!data) return DEFAULT_SETTINGS;
      return { ...DEFAULT_SETTINGS, ...JSON.parse(data) };
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  public saveSettings(settings: UserSettings): void {
    try {
      localStorage.setItem(DB_KEYS.SETTINGS, JSON.stringify(settings));
    } catch (e) {
      console.warn('Failed to save settings', e);
    }
  }

  // --- EXPORT & IMPORT ---
  public exportData(): string {
    const history = this.getHistory();
    const variablesObj: Record<string, VariableItem> = {};
    for (const [k, v] of this.getVariables().entries()) {
      variablesObj[k] = v;
    }
    const constantsObj: Record<string, UserConstant> = {};
    for (const [k, v] of this.getConstants().entries()) {
      constantsObj[k] = v;
    }
    const formulas = this.getFormulas();
    const settings = this.getSettings();
    const payload = {
      app: 'GSCalc',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      history,
      variables: variablesObj,
      constants: constantsObj,
      formulas,
      settings,
    };
    return JSON.stringify(payload, null, 2);
  }

  public importData(jsonString: string): boolean {
    try {
      const parsed = JSON.parse(jsonString);
      if (parsed.history && Array.isArray(parsed.history)) {
        this.saveHistory(parsed.history);
      }
      if (parsed.variables && typeof parsed.variables === 'object') {
        const map = new Map<string, VariableItem>();
        for (const [k, v] of Object.entries(parsed.variables)) {
          map.set(k.toLowerCase(), v as VariableItem);
        }
        this.saveVariables(map);
      }
      if (parsed.constants && typeof parsed.constants === 'object') {
        const map = new Map<string, UserConstant>();
        for (const [k, v] of Object.entries(parsed.constants)) {
          map.set(k.toLowerCase(), v as UserConstant);
        }
        this.saveConstants(map);
      }
      if (parsed.formulas && Array.isArray(parsed.formulas)) {
        this.saveFormulas(parsed.formulas);
      }
      if (parsed.settings && typeof parsed.settings === 'object') {
        this.saveSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
      }
      return true;
    } catch {
      return false;
    }
  }
}

export const db = new LocalDatabase();
