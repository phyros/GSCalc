import React, { useState } from 'react';
import { VariableItem, UserConstant, FormulaDefinition } from '../types/calculator';
import { 
  X, 
  Plus, 
  Trash2, 
  Copy, 
  CornerDownRight, 
  Layers, 
  Lock, 
  Play, 
  Folder, 
  ChevronDown, 
  ChevronRight, 
  Search,
  Zap,
  DollarSign,
  Compass,
  FileCode
} from 'lucide-react';
import { copyToClipboard } from '../utils/formatter';

interface VariablesPanelProps {
  isOpen: boolean;
  onClose: () => void;
  variables: Map<string, VariableItem>;
  constants: Map<string, UserConstant>;
  formulas: FormulaDefinition[];
  onInsert: (text: string, replace?: boolean) => void;
  onDeleteVariable: (name: string) => void;
  onClearVariables: () => void;
  onSetVariable: (name: string, value: string) => void;
  onDeleteConstant: (name: string) => void;
  onSetConstant: (name: string, value: string) => void;
  onDeleteFormula: (name: string) => void;
  onRunFormula: (formula: FormulaDefinition) => void;
}

export const VariablesPanel: React.FC<VariablesPanelProps> = ({
  isOpen,
  onClose,
  variables,
  constants,
  formulas,
  onInsert,
  onDeleteVariable,
  onClearVariables,
  onSetVariable,
  onDeleteConstant,
  onSetConstant,
  onDeleteFormula,
  onRunFormula,
}) => {
  const [activeTab, setActiveTab] = useState<'variables' | 'constants' | 'formulas'>('formulas');
  const [newName, setNewName] = useState('');
  const [newValue, setNewValue] = useState('');
  const [error, setError] = useState('');

  // Formula library folder states
  const [formulaSearch, setFormulaSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});

  if (!isOpen) return null;

  const toggleFolder = (cat: string) => {
    setCollapsedFolders((prev) => ({
      ...prev,
      [cat]: !prev[cat],
    }));
  };

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = newName.trim();
    const trimmedVal = newValue.trim();

    if (!trimmedName || !trimmedVal) {
      setError('Name and value are required');
      return;
    }

    if (/^[0-9]/.test(trimmedName)) {
      setError('Identifier cannot start with a number');
      return;
    }

    if (activeTab === 'constants') {
      onSetConstant(trimmedName, trimmedVal);
    } else {
      onSetVariable(trimmedName, trimmedVal);
    }

    setNewName('');
    setNewValue('');
    setError('');
  };

  const varList = Array.from(variables.values());
  const constList = Array.from(constants.values());

  // Group formulas by category
  const categoriesList = ['All', 'Electronics', 'Finance', 'Geometry', 'Custom'];

  const filteredFormulas = formulas.filter((f) => {
    const q = formulaSearch.toLowerCase().trim();
    const matchesCategory =
      selectedCategory === 'All' ||
      f.category.toLowerCase() === selectedCategory.toLowerCase() ||
      (selectedCategory === 'Custom' && f.category.toLowerCase() !== 'electronics' && f.category.toLowerCase() !== 'finance' && f.category.toLowerCase() !== 'geometry');

    if (!matchesCategory) return false;
    if (!q) return true;

    return (
      f.name.toLowerCase().includes(q) ||
      f.rawFormula.toLowerCase().includes(q) ||
      f.category.toLowerCase().includes(q) ||
      (f.description && f.description.toLowerCase().includes(q)) ||
      f.variables.some((v) => v.symbol.toLowerCase().includes(q) || v.label.toLowerCase().includes(q))
    );
  });

  const groupedFormulas = filteredFormulas.reduce<Record<string, FormulaDefinition[]>>((acc, f) => {
    const cat = f.category || 'Custom';
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(f);
    return acc;
  }, {});

  const getCategoryIcon = (cat: string) => {
    switch (cat.toLowerCase()) {
      case 'electronics':
        return <Zap className="w-3.5 h-3.5 text-yellow-400" />;
      case 'finance':
        return <DollarSign className="w-3.5 h-3.5 text-emerald-400" />;
      case 'geometry':
        return <Compass className="w-3.5 h-3.5 text-cyan-400" />;
      default:
        return <Folder className="w-3.5 h-3.5 text-purple-400" />;
    }
  };

  return (
    <aside className="w-88 border-l border-terminal bg-terminal-panel flex flex-col font-mono text-xs select-none z-40 flex-shrink-0 animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="h-12 border-b border-terminal flex items-center justify-between px-3">
        <div className="flex items-center gap-2 text-terminal-accent font-bold">
          <Layers className="w-4 h-4" />
          <span>Formula & Memory Library</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 hover:text-white rounded hover:bg-terminal-card text-gray-400"
          title="Close Panel"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-terminal bg-terminal-card/60 p-1 gap-1">
        <button
          onClick={() => setActiveTab('formulas')}
          className={`flex-1 py-1 text-center rounded transition-colors ${
            activeTab === 'formulas'
              ? 'bg-terminal-panel text-cyan-400 font-bold border border-terminal'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          Library ({formulas.length})
        </button>
        <button
          onClick={() => setActiveTab('constants')}
          className={`flex-1 py-1 text-center rounded transition-colors ${
            activeTab === 'constants'
              ? 'bg-terminal-panel text-yellow-400 font-bold border border-terminal'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          Constants ({constList.length})
        </button>
        <button
          onClick={() => setActiveTab('variables')}
          className={`flex-1 py-1 text-center rounded transition-colors ${
            activeTab === 'variables'
              ? 'bg-terminal-panel text-terminal-accent font-bold border border-terminal'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          Vars ({varList.length})
        </button>
      </div>

      {/* Tab: FORMULAS LIBRARY WITH FOLDERS */}
      {activeTab === 'formulas' ? (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Search & Category Pills */}
          <div className="p-2.5 border-b border-terminal bg-terminal-card/40 space-y-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-2 top-2 text-gray-500" />
              <input
                type="text"
                value={formulaSearch}
                onChange={(e) => setFormulaSearch(e.target.value)}
                placeholder="Search formulas, variables..."
                className="w-full bg-[#070a0e] border border-terminal rounded pl-7 pr-2 py-1 text-gray-200 placeholder-gray-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            {/* Folder / Category Filters */}
            <div className="flex gap-1 overflow-x-auto pb-0.5">
              {categoriesList.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2 py-0.5 rounded text-[11px] whitespace-nowrap transition-colors ${
                    selectedCategory === cat
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold'
                      : 'bg-terminal-panel/80 text-gray-400 hover:text-white border border-terminal/60'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Formulas Folders List */}
          <div className="flex-1 overflow-y-auto p-2 space-y-2">
            {Object.keys(groupedFormulas).length === 0 ? (
              <div className="text-center py-8 text-gray-500 text-xs">
                No formulas match "{formulaSearch}".<br />
                Create one: <code className="text-cyan-400 block mt-1">formula-new D=(H*2)+CL</code>
              </div>
            ) : (
              Object.entries(groupedFormulas).map(([cat, fList]) => {
                const isCollapsed = !!collapsedFolders[cat];
                return (
                  <div key={cat} className="border border-terminal rounded-md overflow-hidden bg-terminal-card/30">
                    {/* Folder Header */}
                    <div
                      onClick={() => toggleFolder(cat)}
                      className="px-2.5 py-1.5 bg-terminal-card/80 hover:bg-terminal-card flex items-center justify-between cursor-pointer border-b border-terminal/40"
                    >
                      <div className="flex items-center gap-2">
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5 text-gray-400" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                        )}
                        <span className="flex items-center gap-1.5 font-bold text-gray-200">
                          {getCategoryIcon(cat)}
                          <span>{cat}</span>
                        </span>
                      </div>
                      <span className="text-[10px] bg-terminal-panel px-1.5 py-0.2 rounded text-gray-400 border border-terminal/60">
                        {fList.length}
                      </span>
                    </div>

                    {/* Folder Items */}
                    {!isCollapsed && (
                      <div className="p-1.5 space-y-1.5 bg-terminal-bg/50">
                        {fList.map((f) => (
                          <div
                            key={f.id}
                            className="p-2 rounded bg-terminal-card border border-terminal/70 hover:border-cyan-500/50 transition-colors flex flex-col gap-1 group"
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-cyan-400 flex items-center gap-1">
                                <FileCode className="w-3 h-3 text-cyan-500" />
                                <span>{f.name}</span>
                              </span>
                              <div className="flex items-center gap-1">
                                <button
                                  onClick={() => onRunFormula(f)}
                                  className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 hover:bg-cyan-500/30 flex items-center gap-1 text-[11px] font-bold transition-colors"
                                  title="Run formula & solve for any variable with 'calc'"
                                >
                                  <Play className="w-2.5 h-2.5" fill="currentColor" /> Run
                                </button>
                                <button
                                  onClick={() => copyToClipboard(f.rawFormula)}
                                  className="p-1 hover:text-white rounded hover:bg-terminal-panel text-gray-400"
                                  title="Copy Formula"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                                {!f.isBuiltin && (
                                  <button
                                    onClick={() => onDeleteFormula(f.name)}
                                    className="p-1 hover:text-red-400 rounded hover:bg-red-500/20 text-gray-400"
                                    title="Delete Formula"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            </div>

                            <div 
                              onClick={() => onInsert(f.rawFormula, true)}
                              className="font-mono text-xs text-terminal-accent bg-[#06080c] px-2 py-1 rounded border border-terminal/40 cursor-pointer hover:border-terminal-accent/60 transition-colors"
                              title="Click to paste formula into command input"
                            >
                              {f.rawFormula}
                            </div>

                            {f.description && (
                              <div className="text-[10px] text-gray-400 italic">
                                {f.description}
                              </div>
                            )}

                            <div className="text-[10px] text-gray-400 space-y-0.5 mt-0.5">
                              {f.variables.map((v) => (
                                <div key={v.symbol} className="truncate">
                                  <b className="text-gray-300">{v.symbol}</b>: {v.label}
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer Guide Hint */}
          <div className="p-2 border-t border-terminal bg-terminal-panel text-[11px] text-gray-400">
            Type <code className="text-cyan-400">formula &lt;name&gt;</code> to run or use <code className="text-terminal-accent">'calc'</code> to solve.
          </div>
        </div>
      ) : activeTab === 'constants' ? (
        /* Tab: CONSTANTS */
        <div className="flex-1 flex flex-col min-h-0">
          <form onSubmit={handleAdd} className="p-3 border-b border-terminal bg-terminal-card/40">
            <div className="text-[11px] text-gray-400 mb-2 font-semibold">Define Permanent Constant</div>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="column"
                className="w-1/2 bg-[#070a0e] border border-terminal rounded px-2 py-1 text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-400"
              />
              <input
                type="text"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder="85"
                className="w-1/2 bg-[#070a0e] border border-terminal rounded px-2 py-1 text-gray-200 placeholder-gray-500 focus:outline-none focus:border-yellow-400"
              />
            </div>
            {error && <div className="text-red-400 text-[10px] mb-2">{error}</div>}
            <button
              type="submit"
              className="w-full py-1 rounded bg-terminal-card border border-terminal hover:border-yellow-400 text-yellow-400 font-semibold flex items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save Constant</span>
            </button>
          </form>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {constList.length === 0 ? (
              <div className="text-center py-8 text-gray-500 text-xs">
                No permanent constants defined.<br />
                Save with <code className="text-yellow-400">const column = 85</code>.
              </div>
            ) : (
              constList.map((item) => (
                <div
                  key={item.name.toLowerCase()}
                  className="p-2 rounded bg-terminal-card border border-terminal hover:border-yellow-500/50 transition-colors flex flex-col gap-1 group"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-bold text-yellow-400">
                      <Lock className="w-3 h-3 text-yellow-500" />
                      <span>const {item.name}</span>
                    </div>
                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                      <button
                        onClick={() => onInsert(item.name)}
                        className="p-1 hover:text-white rounded hover:bg-terminal-panel text-gray-400"
                        title="Insert Constant Name"
                      >
                        <CornerDownRight className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => copyToClipboard(item.value)}
                        className="p-1 hover:text-white rounded hover:bg-terminal-panel text-gray-400"
                        title="Copy Value"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => onDeleteConstant(item.name)}
                        className="p-1 hover:text-red-400 rounded hover:bg-red-500/20 text-gray-400"
                        title="Delete Constant"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="text-gray-300 font-mono">
                    = {item.value} {item.unit && <span className="text-cyan-400 text-xs">{item.unit}</span>}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        /* Tab: VARIABLES */
        <div className="flex-1 flex flex-col min-h-0">
          <form onSubmit={handleAdd} className="p-3 border-b border-terminal bg-terminal-card/40">
            <div className="text-[11px] text-gray-400 mb-2 font-semibold">Define Temporary Variable</div>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="price"
                className="w-1/2 bg-[#070a0e] border border-terminal rounded px-2 py-1 text-gray-200 placeholder-gray-500 focus:outline-none focus:border-terminal-accent"
              />
              <input
                type="text"
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                placeholder="1250"
                className="w-1/2 bg-[#070a0e] border border-terminal rounded px-2 py-1 text-gray-200 placeholder-gray-500 focus:outline-none focus:border-terminal-accent"
              />
            </div>
            {error && <div className="text-red-400 text-[10px] mb-2">{error}</div>}
            <button
              type="submit"
              className="w-full py-1 rounded bg-terminal-card border border-terminal hover:border-terminal-accent text-terminal-accent font-semibold flex items-center justify-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Save Variable</span>
            </button>
          </form>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {varList.length === 0 ? (
              <div className="text-center py-8 text-gray-500 text-xs">
                No temporary variables set.<br />
                Assign with <code className="text-terminal-accent">name = value</code>.
              </div>
            ) : (
              varList.map((item) => (
                <div
                  key={item.name.toLowerCase()}
                  className="p-2 rounded bg-terminal-card border border-terminal hover:border-terminal-accent/50 transition-colors flex flex-col gap-1 group"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-terminal-accent">{item.name}</span>
                    <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                      <button
                        onClick={() => onInsert(item.name)}
                        className="p-1 hover:text-white rounded hover:bg-terminal-panel text-gray-400"
                        title="Insert Variable Name"
                      >
                        <CornerDownRight className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => copyToClipboard(item.value)}
                        className="p-1 hover:text-white rounded hover:bg-terminal-panel text-gray-400"
                        title="Copy Value"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      <button
                        onClick={() => onDeleteVariable(item.name)}
                        className="p-1 hover:text-red-400 rounded hover:bg-red-500/20 text-gray-400"
                        title="Delete Variable"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <div className="text-gray-300 font-mono">
                    = {item.value} {item.unit && <span className="text-cyan-400 text-xs">{item.unit}</span>}
                  </div>
                </div>
              ))
            )}
          </div>

          {varList.length > 0 && (
            <div className="p-2 border-t border-terminal bg-terminal-panel flex justify-between items-center text-[11px]">
              <span className="text-gray-500">Temporary values</span>
              <button
                onClick={onClearVariables}
                className="text-red-400 hover:text-red-300 flex items-center gap-1 p-1 hover:bg-red-500/10 rounded"
                title="Purge all temporary variables (constants remain intact)"
              >
                <Trash2 className="w-3 h-3" />
                <span>Purge Variables</span>
              </button>
            </div>
          )}
        </div>
      )}
    </aside>
  );
};
