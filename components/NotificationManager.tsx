import React, { useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { Platform } from 'react-native';
import {
    registerForPushNotificationsAsync,
    scheduleDailyReminders,
    scheduleProphylaxisReminders,
    scheduleTaskReminders
} from '../services/notificationService';
import { useLocalUser } from '@/hooks/useLocalUser';

export const NotificationManager = () => {
    const db = useSQLiteContext();
    const { localUser } = useLocalUser();

    useEffect(() => {
        if (Platform.OS === 'web') return;

        const setup = async () => {
            try {
                const hasPermission = await registerForPushNotificationsAsync();
                if (hasPermission) {
                    // 1. Rappels quotidiens fixes (Alimentation, Suivi)
                    await scheduleDailyReminders();

                    // 2. Rappels dynamiques (Prophylaxie & Tâches)
                    if (db && localUser) {
                        await scheduleProphylaxisReminders(db);
                        await scheduleTaskReminders(db, localUser.userId);
                    }
                }
            } catch (error) {
                console.error("Notification setup error:", error);
            }
        };

        setup();
    }, [db, localUser]);

    return null; // Composant invisible
};
