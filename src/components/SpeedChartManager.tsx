import React, { useState, useRef } from 'react';
import { useRallyStore } from '../store/rallyStore';
import { SpeedChartItem } from '../types';
import { Plus, Trash2, Play, Download, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { exportCSV, exportExcel } from '../utils/fileExport';
import * as XLSX from 'xlsx';

export const SpeedChartManager: React.FC = () => {
    // Initialize local state from store if available
    const { speedChart, setSpeedChart, setStartTime, startTime } = useRallyStore();
    const navigate = useNavigate();

    // Helper to format date to HH:MM:SS
    const formatTimeStr = (ts: number | null) => {
        if (!ts) return "08:00:00";
        const d = new Date(ts);
        return d.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
    };

    const [localChart, setLocalChart] = useState<SpeedChartItem[]>(
        speedChart.length > 0 ? speedChart : [{
            id: 'init', startOdo: 0, endOdo: 0, value: 0, type: 'SPEED'
        }]
    );
    const [legStartTimeStr, setLegStartTimeStr] = useState(formatTimeStr(startTime));

    // Track which cell is being edited to avoid live-formatting corruption
    const [editingCell, setEditingCell] = useState<{ index: number; field: 'speed' | 'time' | 'start' | 'end'; value: string } | null>(null);

    // For focus management
    const rowRefs = useRef<(HTMLTableRowElement | null)[]>([]);

    const handleAdd = (afterIndex: number) => {
        const currentItem = localChart[afterIndex];
        const nextStart = currentItem ? currentItem.endOdo : 0;

        const newItem: SpeedChartItem = {
            id: Math.random().toString(36).substr(2, 9),
            startOdo: nextStart,
            endOdo: 0, // Default to 0 as requested
            value: 0,  // Default to 0 as requested
            type: 'SPEED'
        };

        const newChart = [...localChart];
        newChart.splice(afterIndex + 1, 0, newItem);
        setLocalChart(newChart);

        // Focus hack: wait for render then focus 'EndOdo' of new row
        setTimeout(() => {
            const row = rowRefs.current[afterIndex + 1];
            if (row) {
                const endInput = row.querySelector('input[name="endOdo"]') as HTMLInputElement;
                endInput?.focus();
                endInput?.select();
            }
        }, 50);
    };

    const handleDelete = (id: string) => {
        if (localChart.length <= 1) return;
        setLocalChart(localChart.filter(i => i.id !== id));
    };

    const updateItem = (index: number, field: keyof SpeedChartItem, val: any) => {
        const item = localChart[index];
        const newItem = { ...item, [field]: val };

        // Bi-directional Calculation Logic
        const dist = newItem.endOdo - newItem.startOdo;

        if (dist > 0) {
            if (field === 'value' && item.type === 'SPEED') {
                // User changed SPEED. Value is Speed.
                // We don't change type automatically unless explicit?
                // Actually, if we have separate inputs, we know what they typed.
            }
        }

        // Update array
        const newChart = [...localChart];
        newChart[index] = newItem;

        // Auto-update startOdo of next row to match this endOdo
        if (field === 'endOdo' && index < newChart.length - 1) {
            newChart[index + 1].startOdo = val;
        }

        setLocalChart(newChart);
    };

    // Specialized handlers for the two columns
    const handleSpeedChange = (index: number, speed: number) => {
        const newChart = [...localChart];
        newChart[index] = { ...newChart[index], value: speed, type: 'SPEED' };
        setLocalChart(newChart);
    };

    const handleTimeChange = (index: number, timeStr: string) => {
        const clean = timeStr.replace(/[^\d]/g, '');
        setEditingCell({ index, field: 'time', value: clean });

        // Still update the store so the deviation updates, 
        // but we interpret the clean string strictly as hhmmss
        let seconds = 0;
        if (clean.length > 0) {
            const s = parseInt(clean.slice(-2)) || 0;
            const m = clean.length > 2 ? parseInt(clean.slice(-4, -2)) || 0 : 0;
            const h = clean.length > 4 ? parseInt(clean.slice(0, -4)) || 0 : 0;
            seconds = h * 3600 + m * 60 + s;
        }

        const newChart = [...localChart];
        newChart[index] = { ...newChart[index], value: seconds, type: 'TIME' };
        setLocalChart(newChart);
    };

    const handleInputFocus = (e: React.FocusEvent<HTMLInputElement>, index: number, field: 'start' | 'end' | 'speed' | 'time') => {
        e.target.select();
        const value = field === 'time' ? getTimeDisplay(localChart[index]).replace(/:/g, '') : e.target.value;
        setEditingCell({ index, field, value });
    };

    const handleInputBlur = () => {
        setEditingCell(null);
    };

    const handleKeyDown = (e: React.KeyboardEvent, index: number, field: 'start' | 'end' | 'speed' | 'time') => {
        if (e.key === 'Enter') {
            e.preventDefault();
            const row = rowRefs.current[index];
            if (!row) return;

            if (field === 'start') {
                const endInput = row.querySelector('input[name="endOdo"]') as HTMLInputElement;
                endInput?.focus();
                endInput?.select();
            } else if (field === 'end') {
                const speedInput = row.querySelector('input[name="speed"]') as HTMLInputElement;
                speedInput?.focus();
                speedInput?.select();
            } else {
                // Speed or Time -> Add Row
                handleAdd(index);
            }
        }
    };

    const handleClear = () => {
        if (confirm("Are you sure you want to clear the entire chart?")) {
            setLocalChart([{
                id: Math.random().toString(36).substr(2, 9),
                startOdo: 0,
                endOdo: 1,
                value: 40,
                type: 'SPEED'
            }]);
        }
    };

    const handleExport = () => {
        const headers = ['StartOdo', 'EndOdo', 'Value', 'Type'].join(',');
        const rows = localChart.map(item =>
            [item.startOdo, item.endOdo, item.value, item.type].join(',')
        );
        const csvContent = [headers, ...rows].join('\n');

        exportCSV(`speed_chart_${new Date().toISOString().split('T')[0]}.csv`, csvContent);
    };

    const handleExportExcel = async () => {
        try {
            // Prepare data for Excel
            const data = localChart.map(item => {
                const zoneName = 'ZR1';

                // Always export as speed, even if entry is in TIME
                let speed = item.value;
                if (item.type === 'TIME') {
                    const dist = item.endOdo - item.startOdo;
                    if (dist > 0 && item.value > 0) {
                        speed = dist / (item.value / 3600);
                    } else {
                        speed = 0;
                    }
                }

                return {
                    'ZR NAME*': zoneName,
                    'FROM*': parseFloat(item.startOdo.toFixed(3)),
                    'TO*': parseFloat(item.endOdo.toFixed(3)),
                    'SPEED 1*': parseFloat(speed.toFixed(1))
                };
            });

            // Create worksheet from data
            const ws = XLSX.utils.json_to_sheet(data);

            // Create workbook
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Speed Chart');

            // Use exportExcel utility for mobile compatibility
            await exportExcel(`speed_chart_${new Date().toISOString().split('T')[0]}.xlsx`, wb);
        } catch (err) {
            console.error('Failed to export Excel file:', err);
            alert('Failed to export Excel file. Please try again.');
        }
    };

    const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
            try {
                const text = event.target?.result as string;
                const [_, ...lines] = text.trim().split('\n');

                const newChart: SpeedChartItem[] = lines.map((line) => {
                    const [start, end, val, type] = line.split(',');
                    return {
                        id: Math.random().toString(36).substr(2, 9),
                        startOdo: parseFloat(start),
                        endOdo: parseFloat(end),
                        value: parseFloat(val),
                        type: (type.trim() as 'SPEED' | 'TIME')
                    };
                });

                if (newChart.length > 0) {
                    setLocalChart(newChart);
                }
            } catch (err) {
                alert("Error parsing CSV. Please ensure it follows the format: StartOdo,EndOdo,Value,Type");
                console.error(err);
            }
        };
        reader.readAsText(file);
    };

    const handleActivate = () => {
        const [h, m, s] = legStartTimeStr.split(':').map(Number);
        const now = new Date();
        now.setHours(h || 0, m || 0, s || 0, 0);
        setStartTime(now.getTime());
        setSpeedChart(localChart);
        navigate('/');
    };

    // Helpers for display
    const getSpeedDisplay = (item: SpeedChartItem) => {
        if (item.type === 'SPEED') return item.value;
        // Calc speed from time
        const dist = item.endOdo - item.startOdo;
        if (dist <= 0 || item.value <= 0) return 0;
        // Speed = Dist / (Time/3600)
        return (dist / (item.value / 3600)).toFixed(2);
    };

    const getTimeDisplay = (item: SpeedChartItem) => {
        // Value is ALWAYS in seconds
        let seconds = 0;

        if (item.type === 'TIME') {
            seconds = item.value;
        } else {
            // Calc time from speed
            const dist = item.endOdo - item.startOdo;
            if (dist <= 0 || item.value <= 0) seconds = 0;
            else seconds = (dist / item.value) * 3600;
        }

        const h = Math.floor(seconds / 3600);
        const m = Math.floor((seconds % 3600) / 60);
        const s = Math.floor(seconds % 60);

        if (h > 0) {
            return `${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        }
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    return (
        <div className="h-full w-full flex flex-col bg-black text-white p-2 overflow-hidden">
            <div className="flex flex-col gap-4">
                <div className="flex justify-between items-center px-2">
                    <h2 className="text-2xl font-bold text-blue-400">Speed Chart</h2>
                    <button onClick={handleActivate} className="bg-green-600 px-6 py-2 rounded-xl font-bold flex items-center gap-2 shadow-lg shadow-green-900/20 active:scale-95 transition-transform">
                        <Play size={18} fill="currentColor" /> START RALLY
                    </button>
                </div>

                <div className="grid grid-cols-4 gap-2 px-2">
                    <button onClick={handleExport} className="bg-gray-900 text-blue-400 p-3 rounded-lg text-[10px] font-bold border border-blue-900/30 flex flex-col items-center justify-center gap-1">
                        <Download size={16} /> EXPORT CSV
                    </button>
                    <button onClick={handleExportExcel} className="bg-gray-900 text-green-400 p-3 rounded-lg text-[10px] font-bold border border-green-900/30 flex flex-col items-center justify-center gap-1">
                        <Download size={16} /> EXPORT EXCEL
                    </button>
                    <label className="bg-gray-900 text-blue-400 p-3 rounded-lg text-[10px] font-bold border border-blue-900/30 flex flex-col items-center justify-center gap-1 cursor-pointer">
                        <Upload size={16} /> IMPORT CSV
                        <input type="file" accept=".csv" className="hidden" onChange={handleImport} />
                    </label>
                    <button onClick={handleClear} className="bg-gray-900 text-red-400 p-3 rounded-lg text-[10px] font-bold border border-red-900/30 flex flex-col items-center justify-center gap-1">
                        <Trash2 size={16} /> CLEAR ALL
                    </button>
                </div>
            </div>

            <div className="bg-gray-900 p-4 rounded gap-4 flex flex-col">
                <label className="text-sm text-gray-400">Leg Start Time (HHMMSS)</label>
                <input
                    type="text"
                    inputMode="numeric"
                    className="bg-gray-800 text-white p-2 rounded text-xl font-mono"
                    value={legStartTimeStr}
                    onChange={e => {
                        // Logic: 
                        // User types 123456 -> 12:34:56
                        // Allow colons or just digits.
                        const val = e.target.value.replace(/[^\d:]/g, '');
                        // We don't necessarily need to force colon insertion WHILE typing (can be annoying), 
                        // but let's do a simple mask if length matches?
                        // Actually, for "Start Time" usually it's fixed.
                        // Let's just allow free typing and auto-format on blur? 
                        // Or just simple raw input like the grid?
                        // User asked for "use 24h format".

                        // Let's try to mimic the grid logic:
                        setLegStartTimeStr(val);
                    }}
                    onBlur={() => {
                        // Format on blur
                        const clean = legStartTimeStr.replace(/[^\d]/g, '');
                        if (clean.length > 0) {
                            const s = parseInt(clean.slice(-2));
                            const m = clean.length > 2 ? parseInt(clean.slice(-4, -2)) : 0;
                            const h = clean.length > 4 ? parseInt(clean.slice(0, -4)) : 0;

                            setLegStartTimeStr(
                                `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
                            );
                        }
                    }}
                    placeholder="HH:MM:SS"
                />
            </div>

            <div className="flex-1 overflow-hidden flex flex-col mt-4">
                <div className="overflow-y-auto flex-1">
                    <table className="w-full text-xs text-left border-collapse">
                        <thead className="text-[10px] uppercase bg-gray-900 text-gray-500 sticky top-0 z-10">
                            <tr>
                                <th className="px-2 py-3 border-b border-gray-800">Start</th>
                                <th className="px-2 py-3 border-b border-gray-800">End</th>
                                <th className="px-2 py-3 border-b border-gray-800">Speed</th>
                                <th className="px-2 py-3 border-b border-gray-800">Time</th>
                                <th className="px-2 py-3 border-b border-gray-800"></th>
                            </tr>
                        </thead>
                        <tbody>
                            {localChart.map((item, index) => (
                                <tr key={item.id} className="border-b border-gray-800/50" ref={el => rowRefs.current[index] = el}>
                                    <td className="px-1 py-1">
                                        <input type="number" step="0.01"
                                            className="w-full bg-transparent outline-none p-2 font-mono text-white text-sm"
                                            value={item.startOdo}
                                            onChange={e => updateItem(index, 'startOdo', parseFloat(e.target.value))}
                                            onFocus={e => handleInputFocus(e, index, 'start')}
                                            onBlur={handleInputBlur}
                                            onKeyDown={e => handleKeyDown(e, index, 'start')}
                                        />
                                    </td>
                                    <td className="px-1 py-1">
                                        <input type="number" step="0.01" name="endOdo"
                                            className="w-full bg-transparent outline-none p-2 font-mono text-white text-sm"
                                            value={item.endOdo}
                                            onChange={e => updateItem(index, 'endOdo', parseFloat(e.target.value))}
                                            onFocus={e => handleInputFocus(e, index, 'end')}
                                            onBlur={handleInputBlur}
                                            onKeyDown={e => handleKeyDown(e, index, 'end')}
                                        />
                                    </td>
                                    <td className="px-1 py-1">
                                        <input type="number" step="0.1" name="speed"
                                            className={`w-full bg-transparent outline-none p-2 font-mono text-sm ${item.type === 'SPEED' ? 'text-blue-400 font-bold' : 'text-gray-600'}`}
                                            value={item.type === 'SPEED' ? item.value : getSpeedDisplay(item)}
                                            onChange={e => handleSpeedChange(index, parseFloat(e.target.value))}
                                            onFocus={e => handleInputFocus(e, index, 'speed')}
                                            onBlur={handleInputBlur}
                                            onKeyDown={e => handleKeyDown(e, index, 'speed')}
                                        />
                                    </td>
                                    <td className="px-1 py-1">
                                        <input type="text"
                                            inputMode="numeric"
                                            className={`w-full bg-transparent outline-none p-2 font-mono text-sm ${item.type === 'TIME' ? 'text-green-400 font-bold' : 'text-gray-600'}`}
                                            value={editingCell?.index === index && editingCell?.field === 'time' ? editingCell.value : getTimeDisplay(item)}
                                            onChange={e => handleTimeChange(index, e.target.value)}
                                            onFocus={e => handleInputFocus(e, index, 'time')}
                                            onBlur={handleInputBlur}
                                            onKeyDown={e => handleKeyDown(e, index, 'time')}
                                            placeholder="hhmmss"
                                        />
                                    </td>
                                    <td className="px-1 py-1 text-center">
                                        <button onClick={() => handleDelete(item.id)} className="text-red-900/50 p-2" tabIndex={-1}><Trash2 size={14} /></button>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <button onClick={() => handleAdd(localChart.length - 1)} className="w-full py-3 my-2 border border-dashed border-gray-800 text-gray-600 text-[10px] rounded-lg flex items-center justify-center gap-2 hover:bg-white/5 active:bg-white/10 transition-colors">
                    <Plus size={14} /> ADD STAGE
                </button>
            </div>
        </div>
    );
};
