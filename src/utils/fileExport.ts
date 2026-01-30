import { Capacitor } from '@capacitor/core';

export const exportCSV = async (filename: string, content: string) => {
    let handled = false;

    if (Capacitor.isNativePlatform()) {
        try {
            // Dynamically import to avoid build-time resolution errors if plugins aren't installed
            // @ts-ignore
            const { Filesystem, Directory, Encoding } = await import(/* @vite-ignore */ '@capacitor/filesystem');
            // @ts-ignore
            const { Share } = await import(/* @vite-ignore */ '@capacitor/share');

            // 1. Write file to temporary storage
            const result = await Filesystem.writeFile({
                path: filename,
                data: content,
                directory: Directory.Cache,
                encoding: Encoding.UTF8,
            });

            // 2. Share the file
            await Share.share({
                title: 'Export Rally Data',
                text: 'Sharing rally CSV data',
                url: result.uri,
                dialogTitle: 'Save or Share CSV',
            });
            handled = true;
        } catch (error) {
            console.warn('Native export failed (plugins might be missing):', error);
            // Fall through to web method
        }
    }

    if (!handled) {
        // Web Fallback: Standard Blob + Download Link
        try {
            const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.setAttribute('href', url);
            link.setAttribute('download', filename);
            link.style.visibility = 'hidden';
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            URL.revokeObjectURL(url);
        } catch (e) {
            console.error('Web export failed:', e);
            alert('Export failed. If you are on a phone, make sure to install the required plugins.');
        }
    }
};

export const exportExcel = async (filename: string, workbook: any) => {
    let handled = false;

    if (Capacitor.isNativePlatform()) {
        try {
            // Dynamically import XLSX and Capacitor plugins
            const XLSX = await import('xlsx');
            // @ts-ignore
            const { Filesystem, Directory } = await import(/* @vite-ignore */ '@capacitor/filesystem');
            // @ts-ignore
            const { Share } = await import(/* @vite-ignore */ '@capacitor/share');

            // Generate binary Excel data
            const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });

            // Convert to base64 for Capacitor Filesystem
            const base64Data = arrayBufferToBase64(excelBuffer);

            // Write file to cache directory
            const result = await Filesystem.writeFile({
                path: filename,
                data: base64Data,
                directory: Directory.Cache,
            });

            // Share the file
            await Share.share({
                title: 'Export Speed Chart',
                text: 'Sharing speed chart Excel file',
                url: result.uri,
                dialogTitle: 'Save or Share Excel File',
            });
            handled = true;
        } catch (error) {
            console.error('Native Excel export failed:', error);
            alert('Excel export failed on mobile. Error: ' + error);
        }
    }

    if (!handled) {
        // Web Fallback: Use XLSX.writeFile
        try {
            const XLSX = await import('xlsx');
            XLSX.writeFile(workbook, filename);
        } catch (e) {
            console.error('Web Excel export failed:', e);
            alert('Excel export failed.');
        }
    }
};

// Helper function to convert ArrayBuffer to Base64
function arrayBufferToBase64(buffer: ArrayBuffer): string {
    let binary = '';
    const bytes = new Uint8Array(buffer);
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}
