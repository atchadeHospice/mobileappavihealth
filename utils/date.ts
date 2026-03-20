
/**
 * Formats a Date object to a local YYYY-MM-DD string.
 * This avoids timezone shifts associated with toISOString().
 */
export const formatLocalISO = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

/**
 * Parses a YYYY-MM-DD string into a local Date object.
 * This avoids the UTC interpretation of "YYYY-MM-DD" in Date constructor.
 */
export const parseLocalISO = (dateStr: string): Date => {
    if (!dateStr) return new Date();
    const [year, month, day] = dateStr.split('-').map(Number);
    // Note: month is 0-indexed in Date constructor
    return new Date(year, month - 1, day);
};

/**
 * Displays a YYYY-MM-DD string in the local date format.
 */
export const formatDisplayDate = (dateStr: string): string => {
    if (!dateStr) return '—';
    try {
        const date = parseLocalISO(dateStr);
        return date.toLocaleDateString();
    } catch (e) {
        return dateStr;
    }
};
