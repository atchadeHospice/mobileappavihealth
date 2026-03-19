import React, { useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Platform } from 'react-native';
import {
    registerForPushNotificationsAsync,
    scheduleDailyReminders,
    scheduleProphylaxisReminders
} from '../services/notificationService';

export const NotificationManager = () => {
    const db = useSQLiteContext();

    useEffect(() => {
        if (Platform.OS === 'web') return;

        const setup = async () => {
            try {
                const hasPermission = await registerForPushNotificationsAsync();
                if (hasPermission) {
                    // Rappels quotidiens fixes
                    await scheduleDailyReminders();

                    // Rappels dynamiques (prophylaxie)
                    if (db) {
                        await scheduleProphylaxisReminders(db);
                    }
                }
            } catch (error) {
                console.error("Notification setup error:", error);
            }
        };

        setup();
    }, [db]);

    return null; // Composant invisible
};
