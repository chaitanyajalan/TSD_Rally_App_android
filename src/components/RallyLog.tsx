import React from 'react';
import { useRallyStore } from '../store/rallyStore';
import { formatTime } from '../utils/rallyMath';
import { ArrowLeft, Trash2, Download } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { exportCSV } from '../utils/fileExport';

export const RallyLog: React.FC = () => {
    const { tcLog, clearLog } = useRallyStore();
    const navigate = useNavigate();

    const handleClear = () => {
        if (confirm("Clear all logs?")) {
            clearLog();
        }
    };

    const handleExportLogs = () => {
        const headers = ['Leg', 'TC Odo', 'Hit Time', 'Official Time', 'Penalty', 'Points'].join(',');
        const rows = tcLog.map(entry =>
            [
                entry.legNumber,
                entry.tcOdo.toFixed(3),
                formatTime(new Date(entry.hitTime)),
                formatTime(new Date(entry.officialTime)),
                `"${entry.penalty}"`,
                entry.points
            ].join(',')
        );
        const csvContent = [headers, ...rows].join('\n');

        exportCSV(`rally_logs_${new Date().toISOString().split('T')[0]}.csv`, csvContent);
    };

    return (
        <div className="flex flex-col h-full bg-black text-white p-4">
            <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-4">
                    <button onClick={() => navigate('/')} className="p-2 bg-gray-800 rounded">
                        <ArrowLeft />
                    </button>
                    <h1 className="text-2xl font-bold text-yellow-500">Rally Log</h1>
                </div>
                <div className="flex gap-2">
                    <button onClick={handleExportLogs} className="bg-blue-900/50 text-blue-400 p-2 rounded border border-blue-900">
                        <Download />
                    </button>
                    <button onClick={handleClear} className="bg-red-900/50 text-red-500 p-2 rounded border border-red-900">
                        <Trash2 />
                    </button>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto">
                {tcLog.length === 0 ? (
                    <div className="text-gray-500 text-center mt-10">No TCs recorded yet.</div>
                ) : (
                    <div className="space-y-4 pb-20">
                        {tcLog.slice().reverse().map((entry) => (
                            <div key={entry.id} className="bg-gray-900 border border-gray-700 p-4 rounded-lg">
                                <div className="flex justify-between items-start mb-2">
                                    <div className="text-sm text-gray-400">LEG {entry.legNumber}</div>
                                    <div className="text-xl font-bold font-mono">{formatTime(new Date(entry.hitTime))}</div>
                                </div>
                                <div className="grid grid-cols-2 gap-4 text-sm mb-2">
                                    <div>
                                        <div className="text-gray-500">TC Odo</div>
                                        <div className="font-mono text-lg">{entry.tcOdo.toFixed(3)}</div>
                                    </div>
                                    <div>
                                        <div className="text-gray-500">Next Start</div>
                                        <div className="font-mono text-lg">{formatTime(new Date(entry.officialTime))}</div>
                                    </div>
                                </div>
                                <div className="border-t border-gray-800 pt-2 mt-2">
                                    <div className={`text-lg font-bold ${entry.points === 0 ? 'text-green-500' : 'text-red-500'}`}>
                                        {entry.penalty}
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};
