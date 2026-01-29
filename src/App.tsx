import { Geolocation as NativeGeolocation } from '@capacitor/geolocation';
import { registerPlugin } from '@capacitor/core';
import type { BackgroundGeolocationPlugin } from '@capacitor-community/background-geolocation';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { useEffect, useState } from 'react';
import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { Dashboard } from './components/Dashboard';
import { RallyLog } from './components/RallyLog';
import { SpeedChartManager } from './components/SpeedChartManager';
import { Settings } from './components/Settings';
import { useRallyStore } from './store/rallyStore';
import { Map, List, History, Settings as SettingsIcon } from 'lucide-react';

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>("BackgroundGeolocation");

function App() {
    // GPS Status State
    const [gpsStatus, setGpsStatus] = useState<'searching' | 'connected' | 'error'>('searching');
    const [accuracy, setAccuracy] = useState<number>(0);

    useEffect(() => {
        const initMobile = async () => {
            try {
                // Prevent Screen Sleep
                await KeepAwake.keepAwake();

                // Request GPS Permissions
                const perm = await NativeGeolocation.checkPermissions();
                if (perm.location !== 'granted') {
                    const result = await NativeGeolocation.requestPermissions({ permissions: ['location', 'coarseLocation'] });
                    if (result.location !== 'granted') {
                        alert("ERROR: Location permission denied. The odometer WILL NOT WORK. Please go to Settings and set Location to 'Always Allow'.");
                    }
                }
            } catch (e) {
                console.error("Mobile Init Error (may be on web):", e);
            }
        };
        initMobile();

        // GPS Tracker Setup
        let watchId: string | null = null;
        let lastPos: { latitude: number; longitude: number; timestamp: number } | null = null;
        let smoothedSpeed = 0;
        const speedAlpha = 0.5; // EMA for speed smoothing

        const startTracking = async () => {
            try {
                watchId = await BackgroundGeolocation.addWatcher(
                    {
                        backgroundMessage: "Odometer is active in the background.",
                        backgroundTitle: "TsdRallyApp Tracking",
                        requestPermissions: true,
                        stale: false,
                        distanceFilter: 0
                    },
                    (pos, err) => {
                        if (err) {
                            console.error("Background GPS Error:", err);
                            setGpsStatus('error');
                            return;
                        }
                        if (pos) {
                            setGpsStatus('connected');
                            const currentAccuracy = pos.accuracy || 0;
                            setAccuracy(Math.round(currentAccuracy));

                            const rawSpeed = (pos.speed || 0) * 3.6;
                            smoothedSpeed = speedAlpha * rawSpeed + (1 - speedAlpha) * smoothedSpeed;
                            const finalSpeed = (smoothedSpeed < 0.3 && currentAccuracy > 30) ? 0 : smoothedSpeed;
                            useRallyStore.getState().setCurrentSpeed(finalSpeed);

                            if (lastPos) {
                                if (currentAccuracy < 50) {
                                    const d = getDistanceFromLatLonInKm(lastPos.latitude, lastPos.longitude, pos.latitude, pos.longitude);
                                    const timeDeltaHrs = (pos.time! - lastPos.timestamp) / 3600000;
                                    const impliedSpeed = (timeDeltaHrs > 0 && timeDeltaHrs < 0.1) ? d / timeDeltaHrs : 0;
                                    if (d > 0.00005 && impliedSpeed < 200) {
                                        useRallyStore.getState().updateOdo(d);
                                    }
                                }
                            }

                            lastPos = { latitude: pos.latitude, longitude: pos.longitude, timestamp: pos.time || Date.now() };
                        }
                    }
                );
            } catch (e) {
                console.error("Background Watcher Error:", e);
                // Fallback to standard geolocation if plugin fails (e.g. on web)
                const fallbackWatchId = await NativeGeolocation.watchPosition(
                    { enableHighAccuracy: true, timeout: 2000, maximumAge: 0 },
                    (pos, err) => {
                        if (err) {
                            console.error("Fallback GPS Error:", err);
                            setGpsStatus('error');
                            return;
                        }
                        if (pos && pos.coords) {
                            setGpsStatus('connected');
                            const currentAccuracy = pos.coords.accuracy || 0;
                            setAccuracy(Math.round(currentAccuracy));
                            const rawSpeed = (pos.coords.speed || 0) * 3.6;
                            smoothedSpeed = speedAlpha * rawSpeed + (1 - speedAlpha) * smoothedSpeed;
                            const finalSpeed = (smoothedSpeed < 0.3 && currentAccuracy > 30) ? 0 : smoothedSpeed;
                            useRallyStore.getState().setCurrentSpeed(finalSpeed);
                            if (lastPos) {
                                if (currentAccuracy < 50) {
                                    const d = getDistanceFromLatLonInKm(lastPos.latitude, lastPos.longitude, pos.coords.latitude, pos.coords.longitude);
                                    const timeDeltaHrs = (pos.timestamp - lastPos.timestamp) / 3600000;
                                    const impliedSpeed = (timeDeltaHrs > 0 && timeDeltaHrs < 0.1) ? d / timeDeltaHrs : 0;
                                    if (d > 0.00005 && impliedSpeed < 200) useRallyStore.getState().updateOdo(d);
                                }
                            }
                            lastPos = { latitude: pos.coords.latitude, longitude: pos.coords.longitude, timestamp: pos.timestamp };
                        }
                    }
                );
                watchId = fallbackWatchId;
            }
        };

        startTracking();

        // Listen for QUIT signal
        const handleQuit = async () => {
            console.log("Quitting App...");
            if (watchId) {
                try {
                    await BackgroundGeolocation.removeWatcher({ id: watchId });
                } catch (e) {
                    await NativeGeolocation.clearWatch({ id: watchId });
                }
            }
            await KeepAwake.allowSleep().catch(() => { });

            try {
                // @ts-ignore
                const { App } = await import(/* @vite-ignore */ '@capacitor/app');
                await App.exitApp();
            } catch (e) {
                console.warn("App exit failed (likely on web):", e);
                window.location.href = "about:blank"; // Fallback for web
            }
        };

        window.addEventListener('rally:quit', handleQuit);

        return () => {
            if (watchId) {
                BackgroundGeolocation.removeWatcher({ id: watchId }).catch(() => {
                    if (watchId) NativeGeolocation.clearWatch({ id: watchId });
                });
            }
            window.removeEventListener('rally:quit', handleQuit);
            KeepAwake.allowSleep().catch(() => { });
        };
    }, []);

    return (
        <Router>
            <div className="h-screen w-screen bg-black flex flex-col overflow-hidden pt-10">
                {/* GPS Status Indicator */}
                <div className="absolute top-2 right-2 z-50 pointer-events-none flex items-center gap-2">
                    {/* Accuracy Text */}
                    {gpsStatus === 'connected' && (
                        <div className="bg-black/50 px-2 py-1 rounded text-[10px] text-gray-300 backdrop-blur-sm border border-white/10">
                            ±{accuracy}m
                        </div>
                    )}
                    <div className={`w-3 h-3 rounded-full shadow-lg border border-white/20 ${gpsStatus === 'connected' ? 'bg-green-500 animate-pulse' : gpsStatus === 'error' ? 'bg-red-500' : 'bg-yellow-500 animate-bounce'}`} />
                </div>

                <div className="flex-1 overflow-auto">
                    <Routes>
                        <Route path="/" element={<Dashboard />} />
                        <Route path="/chart" element={<SpeedChartManager />} />
                        <Route path="/log" element={<RallyLog />} />
                        <Route path="/settings" element={<Settings />} />
                    </Routes>
                </div>

                {/* Bottom Nav */}
                <nav className="h-16 bg-gray-900 border-t border-gray-800 flex justify-around items-center shrink-0">
                    <Link to="/" className="flex flex-col items-center text-gray-400 hover:text-white">
                        <Map size={24} />
                        <span className="text-xs">Rally</span>
                    </Link>
                    <Link to="/chart" className="flex flex-col items-center text-gray-400 hover:text-white">
                        <List size={24} />
                        <span className="text-xs">Chart</span>
                    </Link>
                    <Link to="/log" className="flex flex-col items-center text-gray-400 hover:text-white">
                        <History size={24} />
                        <span className="text-xs">Log</span>
                    </Link>
                    <Link to="/settings" className="flex flex-col items-center text-gray-400 hover:text-white">
                        <SettingsIcon size={24} />
                        <span className="text-xs">Settings</span>
                    </Link>
                </nav>
            </div>
        </Router>
    );
}

// Haversine formula
function getDistanceFromLatLonInKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    var R = 6371; // Radius of the earth in km
    var dLat = deg2rad(lat2 - lat1);  // deg2rad below
    var dLon = deg2rad(lon2 - lon1);
    var a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(deg2rad(lat1)) * Math.cos(deg2rad(lat2)) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2)
        ;
    var c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c; // Distance in km
}

function deg2rad(deg: number) {
    return deg * (Math.PI / 180)
}

export default App;
