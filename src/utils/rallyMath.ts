import { SpeedChartItem } from "../types";

export const calculateIdealTime = (
    currentOdo: number,
    speedChart: SpeedChartItem[],
    startTime: number,
    baseOdo: number // The odo at which the current leg started (Odo = 0 time error)
): number => {
    // 1. Sort chart by startOdo just in case
    const sortedChart = [...speedChart].sort((a, b) => a.startOdo - b.startOdo);

    let elapsedTimeSeconds = 0;

    // We only care about distance covered AFTER baseOdo.
    // However, the SpeedChart defines speeds for specific Odo RANGES.
    // Example: Dist 0-10 @ 40kmh. Dist 10-20 @ 30kmh.
    // Case 1: baseOdo = 0. currentOdo = 5. We are in first section.
    // Case 2: baseOdo = 10 (TC1). currentOdo = 15.
    // We need to calculate time taken to travel from 10 to 15.
    // So we iterate sections.

    for (const item of sortedChart) {
        // Range of this section: [item.startOdo, item.endOdo]
        // Relevant range for our calculation: [max(baseOdo, item.startOdo), min(currentOdo, item.endOdo)]

        const effectiveStart = Math.max(baseOdo, item.startOdo);
        const effectiveEnd = Math.min(currentOdo, item.endOdo);

        if (effectiveEnd <= effectiveStart) continue; // Section not relevant or fully passed/future

        const distanceInThisSection = effectiveEnd - effectiveStart;

        if (item.type === 'SPEED') {
            const hours = distanceInThisSection / item.value;
            elapsedTimeSeconds += hours * 3600;
        } else {
            // Fixed TIME section. This is tricky with BaseOdo.
            // If the section is from 10-20km and takes 10 mins.
            // If we start at 10 (baseOdo=10), we count from 0.
            // If we are at 15, we need partial time.
            const sectionTotalDist = item.endOdo - item.startOdo;
            const fraction = distanceInThisSection / sectionTotalDist;
            elapsedTimeSeconds += item.value * fraction;
        }
    }

    return startTime + (elapsedTimeSeconds * 1000);
};

export const formatTime = (date: Date): string => {
    return date.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' });
};

export const formatDuration = (seconds: number): string => {
    const absSeconds = Math.abs(seconds);
    const m = Math.floor(absSeconds / 60);
    const s = Math.floor(absSeconds % 60);
    return `${m}:${s.toString().padStart(2, '0')}`;
};
