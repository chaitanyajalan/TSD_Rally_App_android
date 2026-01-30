import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { RallyStatus, SpeedChartItem, TCLogEntry } from '../types';
import { calculateIdealTime } from '../utils/rallyMath';

interface RallyStore extends RallyStatus {
    speedChart: SpeedChartItem[];
    tcLog: TCLogEntry[];
    lastGpsTimestamp: number;
    lastGpsSpeed: number; // raw speed for extrapolation
    clockAdjustment: number; // in milliseconds
    lastGpsFixTime: number | null; // actual timestamp from GPS satellite
    lastAppAtGpsFixTime: number | null; // app clock time when GPS fix was received

    // Actions
    setStartTime: (time: number) => void;
    setDeadTime: (seconds: number) => void;
    setSpeedChart: (chart: SpeedChartItem[]) => void;
    updateOdo: (delta: number) => void; // Update from GPS with delta
    setManualCorrection: (val: number) => void; // Set absolute correction
    nudgeOdo: (amount: number) => void; // Add/Sub small amount
    resetLeg: (hitTime: number, tcOdo: number, nextStartTime: number) => void; // For TC reset
    setCurrentSpeed: (speed: number) => void;
    setOdoPrecision: (precision: '1m' | '10m') => void;
    adjustClock: (seconds: number) => void; // Adjust clock by +/- seconds
    setGpsFixTime: (gpsTime: number, appTime: number) => void;
    resetClockAdjustment: () => void;
    clearLog: () => void;
    quitApp: () => void;
}

export const useRallyStore = create<RallyStore>()(
    persist(
        (set) => ({
            currentOdo: 0,
            startTime: null,
            deadTime: 0,
            manualCorrection: 0,
            baseOdo: 0,
            totalGpsDistance: 0,
            legStartTime: null,
            speedChart: [],
            tcLog: [],
            currentSpeed: 0,
            odoPrecision: '1m',
            lastGpsTimestamp: Date.now(),
            lastGpsSpeed: 0,
            clockAdjustment: 0,
            lastGpsFixTime: null,
            lastAppAtGpsFixTime: null,

            setStartTime: (time) => set({ startTime: time, legStartTime: time, baseOdo: 0 }),
            setDeadTime: (seconds) => set({ deadTime: seconds }),
            setSpeedChart: (chart) => set({ speedChart: chart }),

            updateOdo: (delta) => set((state) => {
                const newGpsTotal = state.totalGpsDistance + delta;
                return {
                    totalGpsDistance: newGpsTotal,
                    currentOdo: Math.max(0, newGpsTotal + state.manualCorrection)
                };
            }),

            setManualCorrection: (targetOdo) => set((state) => {
                const safeTarget = Math.max(0, targetOdo);
                return {
                    manualCorrection: safeTarget - state.totalGpsDistance,
                    currentOdo: safeTarget
                };
            }),

            nudgeOdo: (amount) => set((state) => {
                const newOdo = Math.max(0, state.currentOdo + amount);
                return {
                    manualCorrection: state.manualCorrection + (newOdo - state.currentOdo),
                    currentOdo: newOdo
                };
            }),

            setCurrentSpeed: (speed) => set({ currentSpeed: speed, lastGpsSpeed: speed, lastGpsTimestamp: Date.now() }),

            setOdoPrecision: (precision) => set({ odoPrecision: precision }),

            adjustClock: (seconds) => set((state) => ({
                clockAdjustment: state.clockAdjustment + (seconds * 1000)
            })),

            setGpsFixTime: (gpsTime, appTime) => set({
                lastGpsFixTime: gpsTime,
                lastAppAtGpsFixTime: appTime
            }),

            resetClockAdjustment: () => set({ clockAdjustment: 0 }),

            clearLog: () => set({ tcLog: [] }),

            quitApp: () => {
                // This will be handled in App.tsx via a selector or effect
                window.dispatchEvent(new CustomEvent('rally:quit'));
            },

            resetLeg: (hitTime, tcOdo, nextStartTime) => set((state) => {
                // Calculate Penalty
                // 1. Get Ideal Time for this TC Odo
                // We need to use the CURRENT leg's start time and base odo
                // If startTime is null, we can't calc penalty (shouldn't happen in valid flow)
                let penaltyStr = "-";
                let points = 0;

                if (state.startTime) {
                    const ideal = calculateIdealTime(tcOdo, state.speedChart, state.startTime, state.baseOdo);
                    // Diff in seconds
                    // ideal is ms, hitTime is ms
                    const diffMs = hitTime - ideal;
                    const diffSeconds = Math.round(diffMs / 1000); // Round to nearest second? Or floor? Let's use Round for now.

                    if (diffSeconds > 0) {
                        // Late
                        points = diffSeconds * 1;
                        penaltyStr = `LATE ${diffSeconds}s (${points} pts)`;
                    } else if (diffSeconds < 0) {
                        // Early
                        points = Math.abs(diffSeconds) * 2;
                        penaltyStr = `EARLY ${Math.abs(diffSeconds)}s (${points} pts)`;
                    } else {
                        penaltyStr = "PERFECT (0 pts)";
                    }
                }

                // Log the TC
                const logEntry: TCLogEntry = {
                    id: Math.random().toString(36).substr(2, 9),
                    legNumber: state.tcLog.length + 1,
                    tcOdo: tcOdo,
                    hitTime: hitTime,
                    officialTime: nextStartTime,
                    penalty: penaltyStr,
                    points: points
                };

                return {
                    tcLog: [...state.tcLog, logEntry],
                    baseOdo: tcOdo,
                    startTime: nextStartTime,
                    legStartTime: nextStartTime
                };
            }),
        }),
        {
            name: 'rally-storage',
        }
    )
);
