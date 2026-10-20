import React, { useRef } from 'react';
import { UserSettings, ThemeName, AngleMode } from '../types/calculator';
import { db } from '../storage/db';
import { X, Sliders, Download, Upload, Palette } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: UserSettings;
  onUpdateSettings: (newSettings: UserSettings) => void;
  onReloadData: () => void;
}

const THEMES: { id: ThemeName; name: string; accentColor: string; bgClass: string }[] = [
  { id: 'matrix', name: 'Matrix Phosphor', accentColor: '#39ff14', bgClass: 'bg-[#080c08]' },
  { id: 'cyber-amber', name: 'Cyber Amber', accentColor: '#ffb400', bgClass: 'bg-[#120e06]' },
  { id: 'slate', name: 'Sleek Slate Cyan', accentColor: '#58a6ff', bgClass: 'bg-[#0b0e14]' },
  { id: 'tokyo-night', name: 'Tokyo Night', accentColor: '#7aa2f7', bgClass: 'bg-[#16161e]' },
  { id: 'dracula', name: 'Dracula Purple', accentColor: '#bd93f9', bgClass: 'bg-[#1e1f29]' },
];

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onUpdateSettings,
  onReloadData,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleExport = () => {
    const jsonStr = db.exportData();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `GSCalc-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      if (text) {
        const ok = db.importData(text);
        if (ok) {
          onReloadData();
          alert('Database and settings imported successfully!');
        } else {
          alert('Failed to parse backup file. Please check format.');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50 font-mono text-xs select-none">
      <div className="bg-terminal-panel border border-terminal rounded-lg max-w-lg w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="h-12 border-b border-terminal flex items-center justify-between px-4 bg-terminal-card/80">
          <div className="flex items-center gap-2 text-terminal-accent font-bold text-sm">
            <Sliders className="w-4 h-4" />
            <span>Settings & Preferences</span>
          </div>
          <button onClick={onClose} className="p-1 hover:text-white rounded hover:bg-terminal-card text-gray-400">
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-4 overflow-y-auto space-y-5 flex-1">
          {/* Theme Selection */}
          <div>
            <div className="flex items-center gap-1.5 text-gray-200 font-semibold mb-2">
              <Palette className="w-4 h-4 text-terminal-accent" />
              <span>Color Theme</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {THEMES.map((t) => (
                <div
                  key={t.id}
                  onClick={() => onUpdateSettings({ ...settings, theme: t.id })}
                  className={`p-2.5 rounded border cursor-pointer flex items-center justify-between transition-all ${
                    settings.theme === t.id
                      ? 'border-terminal-accent bg-terminal-card font-bold'
                      : 'border-terminal bg-terminal-panel/60 hover:border-gray-500'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/40 shadow-sm"
                      style={{ backgroundColor: t.accentColor }}
                    />
                    <span className="text-gray-300">{t.name}</span>
                  </div>
                  {settings.theme === t.id && (
                    <span className="text-terminal-accent text-[10px] font-bold">Active</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Precision Decimals */}
          <div className="border-t border-terminal pt-3">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-gray-200 font-semibold">Decimal Display Precision</span>
              <span className="text-terminal-accent font-bold">{settings.decimalPlaces} places</span>
            </div>
            <input
              type="range"
              min="0"
              max="16"
              value={settings.decimalPlaces}
              onChange={(e) => onUpdateSettings({ ...settings, decimalPlaces: Number(e.target.value) })}
              className="w-full accent-emerald-500 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-gray-500 mt-1">
              <span>0 (integers)</span>
              <span>6 (default)</span>
              <span>16 (scientific)</span>
            </div>
          </div>

          {/* Angle Mode */}
          <div className="border-t border-terminal pt-3 flex items-center justify-between">
            <div>
              <div className="text-gray-200 font-semibold">Default Angle Unit</div>
              <div className="text-[10px] text-gray-400">Affects sin(), cos(), tan(), etc.</div>
            </div>
            <div className="flex rounded border border-terminal p-0.5 bg-terminal-card">
              {(['rad', 'deg'] as AngleMode[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => onUpdateSettings({ ...settings, angleMode: mode })}
                  className={`px-3 py-1 rounded uppercase transition-colors ${
                    settings.angleMode === mode
                      ? 'bg-terminal-panel text-terminal-accent font-bold'
                      : 'text-gray-400 hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {/* Engineering Notation */}
          <div className="border-t border-terminal pt-3 flex items-center justify-between">
            <div>
              <div className="text-gray-200 font-semibold">Engineering Notation</div>
              <div className="text-[10px] text-gray-400">Display numbers as powers of 10 (e.g. 1.25e+3)</div>
            </div>
            <button
              onClick={() => onUpdateSettings({ ...settings, engineeringNotation: !settings.engineeringNotation })}
              className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                settings.engineeringNotation ? 'bg-terminal-accent' : 'bg-terminal-card border border-terminal'
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  settings.engineeringNotation ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Clear variables on exit / close setting */}
          <div className="border-t border-terminal pt-3 flex items-center justify-between">
            <div>
              <div className="text-gray-200 font-semibold">Clear Variables on Close / Exit</div>
              <div className="text-[10px] text-gray-400">
                Automatically purge temporary variables when closing or reloading. (Permanent constants and formulas are always saved).
              </div>
            </div>
            <button
              onClick={() => onUpdateSettings({ ...settings, clearVarsOnExit: !settings.clearVarsOnExit })}
              className={`w-11 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors ${
                settings.clearVarsOnExit ? 'bg-terminal-accent' : 'bg-terminal-card border border-terminal'
              }`}
            >
              <div
                className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform ${
                  settings.clearVarsOnExit ? 'translate-x-5' : 'translate-x-0'
                }`}
              />
            </button>
          </div>

          {/* Data Backup & Restore */}
          <div className="border-t border-terminal pt-3">
            <div className="text-gray-200 font-semibold mb-1">Local Storage & SQLite Export</div>
            <div className="text-[10px] text-gray-400 mb-3">
              Backup your entire calculation history, variables, and preferences to a local JSON file.
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleExport}
                className="flex-1 py-1.5 rounded bg-terminal-card border border-terminal hover:border-terminal-accent text-gray-200 hover:text-white flex items-center justify-center gap-1.5 transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-terminal-accent" />
                <span>Export Backup</span>
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 py-1.5 rounded bg-terminal-card border border-terminal hover:border-terminal-accent text-gray-200 hover:text-white flex items-center justify-center gap-1.5 transition-colors"
              >
                <Upload className="w-3.5 h-3.5 text-cyan-400" />
                <span>Import Backup</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-terminal bg-terminal-card/80 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-terminal-accent text-black font-bold rounded hover:opacity-90 transition-opacity"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
