import React, { useState, useEffect } from 'react';
import { useRallyStore } from '../store/rallyStore';
import { ArrowLeft, Save, Plus, Minus } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { formatTime } from '../utils/rallyMath';

export const Settings: React.FC = () => {
    const { deadTime, setDeadTime, odoPrecision, setOdoPrecision, clockAdjustment, adjustClock } = useRallyStore();
    const navigate = useNavigate();
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 100);
        return () => clearInterval(interval);
    }, []);

    return (
        <div className="flex flex-col h-full bg-black text-white p-4">
            <div className="flex items-center gap-4 mb-8">
                <button onClick={() => navigate('/')} className="p-2 bg-gray-800 rounded-full text-gray-400">
                    <ArrowLeft size={24} />
                </button>
                <h1 className="text-3xl font-bold">Settings</h1>
            </div>

            <div className="space-y-8">
                <section className="bg-gray-900 p-6 rounded-xl border border-gray-800">
                    <h2 className="text-sm font-bold text-blue-400 uppercase tracking-wider mb-4">Rally Timing</h2>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-gray-400 text-sm mb-2">Clock Adjustment</label>
                            <div className="bg-black border border-gray-700 p-4 rounded-lg text-center mb-4">
                                <div className="text-5xl font-mono font-bold text-blue-400">
                                    {formatTime(new Date(now + clockAdjustment))}
                                </div>
                                <div className="text-xs text-gray-500 mt-2">Adjusted Rally Time</div>
                            </div>
                            <div className="flex items-center gap-4">
                                <button
                                    onClick={() => adjustClock(-1)}
                                    className="flex-1 bg-red-600 text-white py-4 rounded-lg font-bold flex items-center justify-center gap-2 active:bg-red-700 transition-colors"
                                >
                                    <Minus size={20} /> 1 SEC
                                </button>
                                <div className="flex-1 bg-black border border-gray-700 p-4 rounded-lg text-center">
                                    <div className="text-2xl font-mono text-white">
                                        {clockAdjustment >= 0 ? '+' : ''}{(clockAdjustment / 1000).toFixed(1)}s
                                    </div>
                                </div>
                                <button
                                    onClick={() => adjustClock(1)}
                                    className="flex-1 bg-green-600 text-white py-4 rounded-lg font-bold flex items-center justify-center gap-2 active:bg-green-700 transition-colors"
                                >
                                    <Plus size={20} /> 1 SEC
                                </button>
                            </div>
                            <p className="text-xs text-gray-500 mt-2">Adjust the device clock to sync with official rally time.</p>
                        </div>
                        <div>
                            <label className="block text-gray-400 text-sm mb-2">Dead Time (Seconds)</label>
                            <input
                                type="number"
                                className="w-full bg-black border border-gray-700 p-4 rounded-lg text-2xl font-mono text-white focus:border-blue-500 outline-none transition-colors"
                                value={deadTime}
                                onChange={e => setDeadTime(parseInt(e.target.value) || 0)}
                            />
                            <p className="text-xs text-gray-500 mt-2">Buffer time at each Time Control before the next leg begins.</p>
                        </div>
                    </div>
                </section>

                <section className="bg-gray-900 p-6 rounded-xl border border-gray-800">
                    <h2 className="text-sm font-bold text-blue-400 uppercase tracking-wider mb-4">Display Units</h2>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-gray-400 text-sm mb-2">Odometer Precision</label>
                            <div className="grid grid-cols-2 gap-4">
                                <button
                                    onClick={() => setOdoPrecision('1m')}
                                    className={`p-4 rounded-lg border font-bold transition-all ${odoPrecision === '1m' ? 'bg-blue-600 border-blue-400 text-white' : 'bg-black border-gray-800 text-gray-500'}`}
                                >
                                    1m (0.000)
                                </button>
                                <button
                                    onClick={() => setOdoPrecision('10m')}
                                    className={`p-4 rounded-lg border font-bold transition-all ${odoPrecision === '10m' ? 'bg-blue-600 border-blue-400 text-white' : 'bg-black border-gray-800 text-gray-500'}`}
                                >
                                    10m (0.00)
                                </button>
                            </div>
                            <p className="text-xs text-gray-500 mt-2">Choose between 1 meter (3 decimals) or 10 meter (2 decimals) precision.</p>
                        </div>
                    </div>
                </section>

                <section className="bg-red-900/20 p-6 rounded-xl border border-red-900/30">
                    <h2 className="text-sm font-bold text-red-400 uppercase tracking-wider mb-4">Danger Zone</h2>
                    <button
                        onClick={() => {
                            if (confirm("Are you sure you want to stop tracking and close the app?")) {
                                useRallyStore.getState().quitApp();
                            }
                        }}
                        className="w-full bg-red-600 text-white py-4 rounded-xl font-bold active:bg-red-700 transition-colors"
                    >
                        QUIT RALLY APP
                    </button>
                    <p className="text-[10px] text-gray-500 mt-2 text-center italic">This will stop all GPS tracking and close the application.</p>
                </section>
            </div>

            <button
                onClick={() => navigate('/')}
                className="mt-auto mb-4 w-full bg-blue-600 text-white py-4 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-700 transition-colors"
            >
                <Save size={20} />
                Save & Return
            </button>
        </div>
    );
};
