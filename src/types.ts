export type SpeedChartItem = {
    id: string;
    startOdo: number; // in km
    endOdo: number; // in km
    value: number; // speed in kmph OR time in seconds (if type is TIME)
    type: 'SPEED' | 'TIME'; // SPEED section or TIME allowed section
};

export type RallyStatus = {
    currentOdo: number; // in km
    startTime: number | null; // Timestamp (Date.now())
    deadTime: number; // in minutes
    manualCorrection: number; // in km
    baseOdo: number; // The odo reading at the start of the current leg (usually 0 for non-cumulative)
    totalGpsDistance: number; // Raw accumulated GPS distance
    legStartTime: number | null; // Timestamp for when the current leg supposedly started
    currentSpeed: number; // in km/h
    odoPrecision: '1m' | '10m'; // Precision for Odo display
};

export type TCLogEntry = {
    id: string;
    legNumber: number;
    tcOdo: number;
    hitTime: number; // timestamp
    officialTime: number; // The official start time derived (HitTime + DeadTime or HitTime if Io)
    penalty?: string; // Optional diff string
    points?: number;
};
