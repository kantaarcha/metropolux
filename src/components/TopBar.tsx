import { useEffect, useRef, useState } from 'react';
import {
  ChevronDown,
  Cloud,
  Compass,
  Download,
  FolderDown,
  GitBranch,
  ImageDown,
  Layers,
  Map as MapIcon,
  Maximize2,
  MousePointer2,
  Network,
  Package,
  PanelRight,
  Pause,
  Play,
  PlusCircle,
  Redo2,
  Search,
  Settings,
  Undo2,
  Upload,
} from 'lucide-react';
import { useTransitStore } from '../store/useTransitStore';
import { TRANSLATIONS } from '../i18n/translations';
import { APP_VERSION, CURRENT_PATCH } from '../constants/changelog';
import { exportMapToPng } from '../utils/exportPng';
import { getMapInstance } from '../utils/mapBridge';
import { MetropoluxLogo } from './MetropoluxLogo';
import { ClockPopoverButton } from './ClockPopoverButton';
import { QuestPanel } from './QuestPanel';
import { DlcModal } from './DlcModal';
import type { CloudSyncState } from './CloudSyncModal';
import type { MapStyle, ToolMode, TransitProjectData } from '../types/transit';

export function TopBar({
  onEnterFullscreen,
  onOpenSearch,
  onOpenCloudSync,
  onOpenLanding,
  cloudSyncStatus = 'idle',
  schematicView = false,
  onToggleSchematic,
}: {
  onEnterFullscreen?: () => void;
  onOpenSearch?: () => void;
  onOpenCloudSync?: () => void;
  onOpenLanding?: () => void;
  cloudSyncStatus?: CloudSyncState;
  schematicView?: boolean;
  onToggleSchematic?: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [questOpen, setQuestOpen] = useState(false);
  const [dlcOpen, setDlcOpen] = useState(false);

  const language = useTransitStore((s) => s.language);
  const mapStyle = useTransitStore((s) => s.mapStyle);
  const toolMode = useTransitStore((s) => s.toolMode);
  const rightPanelOpen = useTransitStore((s) => s.rightPanelOpen);
  const isPlaying = useTransitStore((s) => s.isPlaying);
  const activeQuest = useTransitStore((s) => s.activeQuest);
  const canUndo = useTransitStore((s) => s.past.length > 0);
  const canRedo = useTransitStore((s) => s.future.length > 0);

  const setMapStyle = useTransitStore((s) => s.setMapStyle);
  const setToolMode = useTransitStore((s) => s.setToolMode);
  const toggleRightPanel = useTransitStore((s) => s.toggleRightPanel);
  const togglePlaying = useTransitStore((s) => s.togglePlaying);
  const setSettingsOpen = useTransitStore((s) => s.setSettingsOpen);
  const setChangelogOpen = useTransitStore((s) => s.setChangelogOpen);
  const importProjectData = useTransitStore((s) => s.importProjectData);
  const undo = useTransitStore((s) => s.undo);
  const redo = useTransitStore((s) => s.redo);

  const t = TRANSLATIONS[language];

  useEffect(() => {
    if (!menuOpen) return;
    const handleOutside = (ev: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(ev.target as Node)) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handleOutside);
    return () => window.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const tools: { id: ToolMode; label: string; icon: React.ReactNode }[] = [
    { id: 'select', label: t.tools.select, icon: <MousePointer2 size={14} /> },
    { id: 'draw', label: t.tools.draw, icon: <PlusCircle size={14} /> },
    { id: 'waypoint', label: t.tools.waypoint, icon: <GitBranch size={14} /> },
  ];

  const handleExportPng = () => {
    setMenuOpen(false);
    const map = getMapInstance();
    if (!map) return;
    const state = useTransitStore.getState();
    exportMapToPng({
      map,
      lines: state.lines,
      stations: state.stations,
      modeFilters: state.modeFilters,
      theme: state.theme,
    });
  };

  const handleExportJson = () => {
    setMenuOpen(false);
    const state = useTransitStore.getState();
    const payload: TransitProjectData = {
      schemaVersion: 1,
      stations: state.stations,
      lines: state.lines,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'metroprologue-network.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setMenuOpen(false);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const ok = importProjectData(parsed);
      if (!ok) window.alert(t.tools.importError);
    } catch {
      window.alert(t.tools.importError);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <>
    <header className="mp-topbar">
      {/* Left: Brand + Version pill */}
      <div className="mp-brand">
        <button
          type="button"
          className="mp-brand-home-btn"
          onClick={onOpenLanding}
          title={language === 'th' ? 'กลับไปหน้าแรก' : 'Back to home'}
          aria-label={language === 'th' ? 'กลับไปหน้าแรก' : 'Back to home'}
        >
          <MetropoluxLogo size={28} className="mp-brand-logo" />
          <span className="mp-brand-title">{t.appName}</span>
        </button>
        <div className="mp-brand-row">
          <button
            type="button"
            className="mp-ver-pill"
            onClick={() => setChangelogOpen(true)}
            title={CURRENT_PATCH}
          >
            {APP_VERSION}
          </button>
        </div>
      </div>

      {/* Center: Compact Tool Switcher */}
      <div className="mp-tool-group" role="group" aria-label="Map tools">
        {tools.map((tool) => (
          <button
            key={tool.id}
            type="button"
            className={`mp-tool-btn ${toolMode === tool.id ? 'is-active' : ''}`}
            onClick={() => setToolMode(tool.id)}
            title={tool.label}
          >
            {tool.icon}
            <span>{tool.label}</span>
          </button>
        ))}
      </div>

      {/* Right: Streamlined Uniform Controls */}
      <div className="mp-topbar-actions">
        <div className="mp-city-select-wrap" title={t.tools.mapStyleLabel}>
          <Layers size={13} />
          <select
            className="mp-city-select"
            value={mapStyle}
            onChange={(e) => setMapStyle(e.target.value as MapStyle)}
            aria-label={t.tools.mapStyleLabel}
          >
            <option value="light">{t.tools.lightMode}</option>
            <option value="dark">{t.tools.darkMode}</option>
            <option value="satellite">{t.tools.satelliteMode}</option>
          </select>
        </div>

        {onToggleSchematic && (
          <button
            type="button"
            className={`mp-icon-btn ${schematicView ? 'is-on' : ''}`}
            onClick={onToggleSchematic}
            title={
              language === 'th'
                ? schematicView
                  ? 'สลับกลับเป็นแผนที่จริง'
                  : 'สลับเป็นแผนผังรถไฟฟ้า (Schematic)'
                : schematicView
                  ? 'Switch to real map'
                  : 'Switch to schematic metro map'
            }
            style={{
              width: 'auto',
              paddingInline: 8,
              gap: 5,
              fontSize: 12,
              fontWeight: 600,
            }}
          >
            {schematicView ? <MapIcon size={13} /> : <Network size={13} />}
            <span className="mp-hide-md">
              {language === 'th'
                ? schematicView
                  ? 'แผนที่จริง'
                  : 'แผนผัง'
                : schematicView
                  ? 'Map'
                  : 'Diagram'}
            </span>
          </button>
        )}

        <div className="mp-tb-divider mp-hide-sm" />

        <button
          type="button"
          className={`mp-icon-btn ${isPlaying ? 'is-on' : ''}`}
          onClick={togglePlaying}
          title={isPlaying ? t.tools.pause : t.tools.play}
        >
          {isPlaying ? <Pause size={14} /> : <Play size={14} />}
        </button>

        <ClockPopoverButton />

        <button
          type="button"
          className={`mp-icon-btn ${activeQuest ? 'is-on' : ''}`}
          onClick={() => setQuestOpen(true)}
          title={language === 'th' ? 'ภารกิจรับ–ส่งประชาชน' : 'Passenger Quests'}
          style={{ position: 'relative' }}
        >
          <Compass size={14} />
          {activeQuest && (
            <span
              style={{
                position: 'absolute',
                top: 4,
                right: 4,
                width: 6,
                height: 6,
                borderRadius: 999,
                background: '#f59e0b',
              }}
            />
          )}
        </button>

        <button
          type="button"
          className={`mp-icon-btn ${dlcOpen ? 'is-on' : ''}`}
          onClick={() => setDlcOpen(true)}
          title={
            language === 'th'
              ? 'คลัง DLC (เลือกแพ็กประเภทขนส่ง)'
              : 'DLC Store (Transit expansions)'
          }
        >
          <Package size={14} />
        </button>

        <div className="mp-tb-divider mp-hide-sm" />

        {onOpenCloudSync && (
          <button
            type="button"
            className={`mp-topbar-sync-btn ${
              cloudSyncStatus === 'synced'
                ? 'is-synced'
                : cloudSyncStatus === 'syncing'
                  ? 'is-syncing'
                  : cloudSyncStatus === 'error'
                    ? 'is-error'
                    : ''
            }`}
            onClick={onOpenCloudSync}
            title={
              language === 'th'
                ? 'ซิงก์โครงข่ายขึ้น Cloud (PC/Mac ↔ iPad)'
                : 'Cloud Sync (PC/Mac ↔ iPad)'
            }
          >
            <Cloud size={13} />
            <span className="mp-topbar-sync-label">
              {cloudSyncStatus === 'synced'
                ? language === 'th'
                  ? 'ซิงก์แล้ว'
                  : 'Synced'
                : cloudSyncStatus === 'syncing'
                  ? language === 'th'
                    ? 'กำลังซิงก์'
                    : 'Syncing'
                  : 'Cloud'}
            </span>
          </button>
        )}

        {onOpenSearch && (
          <button
            type="button"
            className="mp-icon-btn"
            onClick={onOpenSearch}
            title={
              language === 'th'
                ? 'ค้นหาสถานีหรือสาย (Ctrl+K)'
                : 'Quick search stations or lines (Ctrl+K)'
            }
          >
            <Search size={14} />
          </button>
        )}

        <button
          type="button"
          className="mp-icon-btn"
          onClick={undo}
          disabled={!canUndo}
          title={t.tools.undo}
        >
          <Undo2 size={14} />
        </button>

        <button
          type="button"
          className="mp-icon-btn"
          onClick={redo}
          disabled={!canRedo}
          title={t.tools.redo}
        >
          <Redo2 size={14} />
        </button>

        <div className="mp-dropdown-wrap" ref={menuRef}>
          <button
            type="button"
            className={`mp-icon-btn ${menuOpen ? 'is-on' : ''}`}
            onClick={() => setMenuOpen((v) => !v)}
            title={t.tools.fileMenu}
          >
            <FolderDown size={14} />
            <ChevronDown size={12} />
          </button>
          {menuOpen && (
            <div className="mp-dropdown-menu">
              <button type="button" onClick={handleExportPng}>
                <ImageDown size={14} />
                <span>{t.tools.exportPng}</span>
              </button>
              <button type="button" onClick={handleExportJson}>
                <Download size={14} />
                <span>{t.tools.exportJson}</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload size={14} />
                <span>{t.tools.importJson}</span>
              </button>
            </div>
          )}
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          style={{ display: 'none' }}
          onChange={handleImportJson}
        />

        <button
          type="button"
          className={`mp-icon-btn mp-panel-toggle-btn ${rightPanelOpen ? 'is-on' : ''}`}
          onClick={toggleRightPanel}
          title={t.tools.inspector}
        >
          <PanelRight size={14} />
        </button>

        {onEnterFullscreen && (
          <button
            type="button"
            className="mp-icon-btn"
            onClick={onEnterFullscreen}
            title={t.tools.enterFullscreen}
          >
            <Maximize2 size={14} />
          </button>
        )}

        <button
          type="button"
          className="mp-icon-btn"
          onClick={() => setSettingsOpen(true)}
          title={t.tools.settings}
        >
          <Settings size={14} />
        </button>
      </div>
    </header>
    <QuestPanel open={questOpen} onClose={() => setQuestOpen(false)} />
    <DlcModal open={dlcOpen} onClose={() => setDlcOpen(false)} />
    </>
  );
}
