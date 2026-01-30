import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useRallyStore } from '../store/rallyStore';
import { calculateIdealTime, formatTime } from '../utils/rallyMath';
import { Settings as SettingsIcon, Flag, X } from 'lucide-react';

export const Dashboard: React.FC = () => {
    const {
        currentOdo, startTime, speedChart, baseOdo,
        nudgeOdo, setManualCorrection, resetLeg, deadTime, currentSpeed, odoPrecision,
        lastGpsSpeed, lastGpsTimestamp, clockAdjustment
    } = useRallyStore();

    const navigate = useNavigate();

    // Local state for high-frequency updates (clock)
    const [now, setNow] = useState(Date.now());

    // Modal States
    const [showTC, setShowTC] = useState(false);
    const [showSetOdo, setShowSetOdo] = useState(false);
    const [showIdealTime, setShowIdealTime] = useState(false);
    const [odoInput, setOdoInput] = useState("");
    const [isNewInput, setIsNewInput] = useState(true);

    // TC Form State
    const [tcOdoInput, setTcOdoInput] = useState("");
    const [tcHitTime, setTcHitTime] = useState("");

    useEffect(() => {
        const interval = setInterval(() => setNow(Date.now()), 100);
        return () => clearInterval(interval);
    }, []);

    // Zero-Latency Odometer Calculation
    // We take the last confirmed Odo and add the distance traveled since the last GPS ping
    // Cap extrapolation to 5 seconds to avoid runaway if signal lost
    const timeSinceGps = Math.min(5, (now - lastGpsTimestamp) / 1000);
    const extrapolationDelta = (lastGpsSpeed / 3600) * timeSinceGps;
    const displayOdo = currentOdo + extrapolationDelta;

    // Safety: Reset speed to 0 if no GPS update for 5 seconds
    useEffect(() => {
        if (Date.now() - lastGpsTimestamp > 5000 && currentSpeed > 0) {
            useRallyStore.getState().setCurrentSpeed(0);
        }
    }, [now, lastGpsTimestamp]);

    // Ideal Time Calculation (apply clock adjustment)
    const adjustedNow = now + clockAdjustment;
    const idealTime = startTime ? calculateIdealTime(displayOdo, speedChart, startTime, baseOdo) : null;
    const diffSeconds = idealTime ? (adjustedNow - idealTime) / 1000 : 0;

    // Status Logic
    let statusColor = "text-yellow-500";
    let statusText = "ON TIME";

    const deviationSign = diffSeconds > 0 ? "+" : diffSeconds < 0 ? "-" : "";

    if (Math.abs(diffSeconds) > 1) {
        if (diffSeconds > 0) { // LATE
            statusColor = "text-red-500";
            statusText = "LATE";
        } else { // EARLY (AHEAD)
            statusColor = "text-green-500";
            statusText = "AHEAD";
        }
    }

    // Stage Info Logic
    const currentStageItem = speedChart.find(item => currentOdo >= item.startOdo && currentOdo < item.endOdo) || speedChart[speedChart.length - 1];
    const currentIndex = speedChart.indexOf(currentStageItem);
    const nextStageItem = speedChart[currentIndex + 1];

    const getStageSpeedDisplay = (item: any) => {
        if (!item) return "0";
        if (item.type === 'SPEED') return item.value.toString();
        const dist = item.endOdo - item.startOdo;
        if (dist <= 0 || item.value <= 0) return "0";
        return (dist / (item.value / 3600)).toFixed(1);
    };

    const handleTimeInput = (val: string) => {
        // Auto-colon logic: 12 -> 12: , 1234 -> 12:34 , 123456 -> 12:34:56
        const clean = val.replace(/\D/g, '');
        let formatted = clean;
        if (clean.length >= 3) {
            formatted = formatted.substring(0, 2) + ':' + formatted.substring(2);
        }
        if (clean.length >= 5) {
            formatted = formatted.substring(0, 5) + ':' + formatted.substring(5, 7);
        }
        setTcHitTime(formatted);
    };

    const confirmTC = (skipDeadTime = false) => {
        // Parse inputs
        const odo = parseFloat(tcOdoInput);
        const [h, m, s] = tcHitTime.split(':').map(Number);

        const hitDate = new Date();
        hitDate.setHours(h || 0, m || 0, s || 0, 0);
        const hitTimestamp = hitDate.getTime();

        // Next Start Time Logic
        // If In=Out, NextStart is exactly HitTime.
        // Else, NextStart is HitTime + DeadTime.
        const nextStart = skipDeadTime ? hitTimestamp : (hitTimestamp + (deadTime * 1000));

        if (confirm(`Reset Leg?\nHit Time: ${tcHitTime}\nNext Start: ${formatTime(new Date(nextStart))}\nMode: ${skipDeadTime ? 'IN=OUT' : 'Standard (+DeadTime)'}`)) {
            resetLeg(hitTimestamp, odo, nextStart);
            setShowTC(false);
        }
    };

    const openTC = () => {
        // Use the extrapolated odo for the TC entry default
        setTcOdoInput(displayOdo.toFixed(odoPrecision === '1m' ? 3 : 2));
        setTcHitTime(formatTime(new Date())); // Pre-fill current time
        setShowTC(true);
    };

    const handleKeypad = (val: string) => {
        if (isNewInput && val !== 'BS') {
            setOdoInput(val === '.' ? '0.' : val);
            setIsNewInput(false);
            return;
        }

        if (val === 'BS') {
            setOdoInput(prev => prev.slice(0, -1));
        } else if (val === '.') {
            if (!odoInput.includes('.')) setOdoInput(prev => prev + '.');
        } else {
            setOdoInput(prev => prev + val);
        }
        setIsNewInput(false);
    };

    const confirmSetOdo = () => {
        const val = parseFloat(odoInput);
        if (!isNaN(val)) {
            setManualCorrection(val);
        }
        setShowSetOdo(false);
    };

    return (
        <div className="flex flex-col h-full bg-black text-white p-2 relative">
            {/* Top Bar: Clock & Settings */}
            <div className="flex justify-between items-center mb-4">
                <div className="text-4xl font-mono font-bold text-blue-400">
                    {formatTime(new Date(now + clockAdjustment))}
                </div>
                <button onClick={() => navigate('/settings')} className="p-2 text-gray-400">
                    <SettingsIcon />
                </button>
            </div>

            {/* Main Stats Grid */}
            <div className="flex flex-col gap-4 mb-4 flex-1">
                {/* Row 1: Deviation (Top Row Big Size) */}
                <div className={`bg-gray-900/40 p-3 rounded-lg border border-gray-700 text-center ${statusColor}`}>
                    <div className="text-8xl font-mono font-bold leading-none mb-1">
                        {deviationSign}{Math.abs(diffSeconds) <= 5 ? Math.abs(diffSeconds).toFixed(1) : Math.round(Math.abs(diffSeconds))}
                    </div>
                    <div className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{statusText} (Time to Ideal)</div>
                </div>

                {/* Row 2: Speed (Left) and Odometer (Right) */}
                <div className="grid grid-cols-2 gap-4">
                    <div className="bg-gray-900 p-4 rounded-lg border border-gray-700 text-center">
                        <div className="text-5xl font-mono font-bold text-white leading-none mb-1">
                            {currentSpeed.toFixed(1)}
                        </div>
                        <div className="text-[10px] text-gray-500 uppercase font-bold">Speed</div>
                    </div>
                    <div className="bg-gray-900 p-4 rounded-lg border border-gray-700 text-center">
                        <div className="text-5xl font-mono font-bold text-white leading-none mb-1">
                            {displayOdo.toFixed(odoPrecision === '1m' ? 3 : 2)}
                        </div>
                        <div className="text-[10px] text-gray-500 uppercase font-bold">Odometer</div>
                    </div>
                </div>

                {/* Row 3: Substage (Left) and Regressive (Right) */}
                <div className="grid grid-cols-2 gap-4">
                    <div className="bg-gray-900 p-4 rounded-lg border border-gray-700 flex flex-col justify-center items-center">
                        <div className="text-3xl font-mono font-bold text-white mb-1">
                            S{getStageSpeedDisplay(currentStageItem)}
                        </div>
                        {nextStageItem && (
                            <div className="text-sm font-mono text-gray-400 mb-1">
                                &rArr; S{getStageSpeedDisplay(nextStageItem)}
                            </div>
                        )}
                        <div className="text-[10px] text-gray-500 uppercase font-bold">SubStage</div>
                    </div>
                    <div className="bg-gray-900 p-4 rounded-lg border border-gray-700 text-center flex flex-col justify-center items-center">
                        <div className="text-5xl font-mono font-bold text-white leading-none mb-1">
                            {Math.max(0, currentStageItem ? currentStageItem.endOdo - displayOdo : 0).toFixed(3)}
                        </div>
                        <div className="text-[10px] text-gray-500 uppercase font-bold">Regressive SubStage</div>
                    </div>
                </div>

                {/* Row 4: Ideal Time (Clickable) */}
                <button
                    onClick={() => setShowIdealTime(true)}
                    className="bg-gray-900/50 p-4 rounded-lg border border-gray-800/50 flex flex-col justify-center items-center gap-2 active:bg-gray-800/50 transition-colors"
                >
                    <span className="text-5xl font-mono font-bold text-gray-300">
                        {idealTime ? formatTime(new Date(idealTime)) : "--:--:--"}
                    </span>
                    <span className="text-[10px] text-gray-500 uppercase font-bold">Ideal Time (Tap to Enlarge)</span>
                </button>
            </div>

            {/* Controls */}
            <div className="grid grid-cols-2 gap-4 mt-auto mb-14">
                <button onClick={() => nudgeOdo(-0.01)} className="bg-gray-800 p-6 rounded-lg text-xl font-bold active:bg-gray-700">- 10m</button>
                <button onClick={() => nudgeOdo(0.01)} className="bg-gray-800 p-6 rounded-lg text-xl font-bold active:bg-gray-700">+ 10m</button>

                <button
                    onClick={() => {
                        setOdoInput(displayOdo.toFixed(odoPrecision === '1m' ? 3 : 2));
                        setShowSetOdo(true);
                        setIsNewInput(true);
                    }}
                    className="col-span-1 bg-blue-900 p-4 rounded-lg font-bold"
                >
                    SET ODO
                </button>

                <button
                    onClick={openTC}
                    className="col-span-1 bg-yellow-600 p-4 rounded-lg flex items-center justify-center gap-2 text-black font-bold"
                >
                    <Flag size={24} /> TC REACHED
                </button>
            </div>

            {/* TC Modal */}
            {showTC && (
                <div className="absolute inset-0 bg-black/90 z-50 flex items-center justify-center p-4">
                    <div className="bg-gray-800 p-6 rounded-lg w-full max-w-sm space-y-4 border border-gray-600">
                        <h2 className="text-2xl font-bold text-yellow-500">TC Entry</h2>

                        <div>
                            <label className="text-xs uppercase text-gray-400">TC Odometer</label>
                            <input
                                type="number"
                                className="w-full bg-gray-900 text-3xl font-mono p-2 rounded text-white border border-gray-600"
                                value={tcOdoInput}
                                onChange={e => setTcOdoInput(e.target.value)}
                            />
                        </div>

                        <div>
                            <label className="text-xs uppercase text-gray-400">Hit Time (HH:MM:SS)</label>
                            <input
                                type="text"
                                className="w-full bg-gray-900 text-3xl font-mono p-2 rounded text-white border border-gray-600"
                                value={tcHitTime}
                                onChange={e => handleTimeInput(e.target.value)}
                                placeholder="HH:MM:SS"
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-4">
                            <button onClick={() => confirmTC(true)} className="bg-blue-600 p-3 rounded font-bold">IN = OUT</button>
                            <button onClick={() => confirmTC(false)} className="bg-green-600 p-3 rounded font-bold">DEAD TIME</button>
                        </div>
                        <button onClick={() => setShowTC(false)} className="w-full bg-gray-700 p-3 rounded mt-2">Cancel</button>
                    </div>
                </div>
            )}

            {/* Set Odo Modal */}
            {showSetOdo && (
                <div className="absolute inset-0 bg-black/95 z-50 flex items-center justify-center p-4">
                    <div className="bg-gray-900 p-6 rounded-2xl w-full max-w-sm space-y-6 border border-gray-800 shadow-2xl">
                        <div className="flex justify-between items-center">
                            <h2 className="text-xl font-bold text-blue-400">Set Odometer</h2>
                            <button onClick={() => setShowSetOdo(false)} className="text-gray-500"><X /></button>
                        </div>

                        <div className="bg-black p-4 rounded-xl border border-gray-800 text-center">
                            <div className="text-4xl font-mono font-bold text-white mb-2">{odoInput || "0"}</div>
                            <div className="text-xs text-gray-500 uppercase">New Odometer (km)</div>
                        </div>

                        <div className="grid grid-cols-3 gap-2">
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, '.', 0, 'BS'].map((val) => (
                                <button
                                    key={val}
                                    onClick={() => handleKeypad(val.toString())}
                                    className="bg-gray-800 p-4 rounded-lg text-2xl font-bold active:bg-gray-700 transition-colors"
                                >
                                    {val === 'BS' ? '←' : val}
                                </button>
                            ))}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                            <button
                                onClick={() => {
                                    setOdoInput("0.000");
                                    setIsNewInput(true);
                                }}
                                className="bg-red-900/40 text-red-400 border border-red-900/50 p-4 rounded-xl font-bold active:bg-red-900/60"
                            >
                                SET TO 0
                            </button>
                            <button
                                onClick={confirmSetOdo}
                                className="bg-blue-600 text-white p-4 rounded-xl font-bold active:bg-blue-700"
                            >
                                CONFIRM
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Ideal Time Modal */}
            {showIdealTime && (
                <div
                    className="absolute inset-0 bg-black/95 z-50 flex items-center justify-center p-4"
                    onClick={() => setShowIdealTime(false)}
                >
                    <div className="text-center">
                        <div className="text-xs text-gray-500 uppercase font-bold mb-4">Ideal Time</div>
                        <div className="text-7xl font-mono font-bold text-blue-400">
                            {idealTime ? formatTime(new Date(idealTime)) : "--:--:--"}
                        </div>
                        <div className="text-sm text-gray-500 mt-8">Tap anywhere to close</div>
                    </div>
                </div>
            )}
        </div>
    );
};
