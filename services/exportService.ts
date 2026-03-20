import { documentDirectory, writeAsStringAsync, EncodingType } from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';

/**
 * Exporte des données vers un fichier Excel (.xlsx) avec plusieurs feuilles.
 * Les en-têtes sont renommés en français lisible.
 */
export async function exportToExcel(filename: string, sheetsData: Record<string, any[]>) {
    try {
        const wb = XLSX.utils.book_new();

        let hasData = false;
        for (const [sheetName, data] of Object.entries(sheetsData)) {
            if (data && data.length > 0) {
                const safeName = sheetName.substring(0, 31);
                const ws = XLSX.utils.json_to_sheet(data);

                // Auto-largeur des colonnes
                const colWidths = Object.keys(data[0]).map(key => {
                    const maxLen = Math.max(
                        key.length,
                        ...data.map(row => String(row[key] ?? '').length)
                    );
                    return { wch: Math.min(maxLen + 2, 45) };
                });
                ws['!cols'] = colWidths;

                XLSX.utils.book_append_sheet(wb, ws, safeName);
                hasData = true;
            }
        }

        if (!hasData) return;

        const wbout = XLSX.write(wb, { type: 'base64', bookType: 'xlsx' });
        const fileUri = `${documentDirectory}${filename}.xlsx`;

        await writeAsStringAsync(fileUri, wbout, { encoding: EncodingType.Base64 });

        if (await Sharing.isAvailableAsync()) {
            await Sharing.shareAsync(fileUri, {
                mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                dialogTitle: `Exporter ${filename}`,
                UTI: 'com.microsoft.excel.xlsx',
            });
        }
    } catch (error) {
        console.error('Error exporting Excel:', error);
        throw error;
    }
}
