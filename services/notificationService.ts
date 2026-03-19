import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

export async function registerForPushNotificationsAsync() {
    if (Platform.OS === 'web') return false;

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== 'granted') {
        return false;
    }

    if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
            name: 'default',
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: '#22C55E',
        });
    }

    return true;
}

export async function scheduleDailyReminders() {
    if (Platform.OS === 'web') return;

    try {
        // Annuler tout pour éviter les doublons
        await Notifications.cancelAllScheduledNotificationsAsync();

        const dailyTriggers = [
            { hour: 7, minute: 0, title: "🐔 Rappel Alimentation", body: "C'est l'heure de donner à manger à vos sujets (7h) !", priority: Notifications.AndroidNotificationPriority.HIGH },
            { hour: 15, minute: 0, title: "🐔 Rappel Alimentation", body: "C'est l'heure de donner à manger à vos sujets (15h) !", priority: Notifications.AndroidNotificationPriority.HIGH },
            { hour: 20, minute: 0, title: "📝 Suivi du jour", body: "Avez-vous enregistré vos données aujourd'hui (Ventes, mortalité, œufs) ?", priority: Notifications.AndroidNotificationPriority.DEFAULT }
        ];

        for (const config of dailyTriggers) {
            try {
                await Notifications.scheduleNotificationAsync({
                    content: {
                        title: config.title,
                        body: config.body,
                        sound: true,
                        priority: config.priority,
                    },
                    trigger: {
                        type: 'daily',
                        hour: config.hour,
                        minute: config.minute,
                    } as any,
                });
            } catch (e) {
                console.error(`Failed to schedule reminder at ${config.hour}h:`, e);
            }
        }
    } catch (e) {
        console.error("General error in scheduleDailyReminders:", e);
    }
}

export async function scheduleProphylaxisReminders(db: any) {
    if (Platform.OS === 'web') return;

    try {
        const activeBatches = await db.getAllAsync(
            "SELECT * FROM batches WHERE status = 'active'"
        );

        const now = new Date();
        const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

        for (const batch of activeBatches) {
            const startDate = new Date(batch.start_date);
            const startOfBatch = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()).getTime();

            const daysPassed = Math.floor((startOfToday - startOfBatch) / (1000 * 60 * 60 * 24));
            const currentAge = (batch.initial_age || 0) + daysPassed;

            const dayLabel = `J${currentAge}`;
            const plans = await db.getAllAsync(
                "SELECT * FROM prophylaxis_schedule WHERE day_label = ? OR day_label LIKE ?",
                [dayLabel, `%${dayLabel}%`]
            );

            if (plans.length > 0) {
                for (const plan of plans) {
                    try {
                        const triggerDate = new Date();
                        triggerDate.setHours(7);
                        triggerDate.setMinutes(1);
                        triggerDate.setSeconds(0);

                        await Notifications.scheduleNotificationAsync({
                            content: {
                                title: "💉 Prophylaxie - " + batch.title,
                                body: `Rappel : ${plan.treatment_name} (${plan.method}) prévu aujourd'hui !`,
                                sound: true,
                                priority: Notifications.AndroidNotificationPriority.MAX,
                            },
                            trigger: triggerDate as any,
                        });
                    } catch (e) {
                        console.error(`Failed to schedule prophylaxis for ${batch.title}:`, e);
                    }
                }
            }
        }
    } catch (error) {
        console.error("Error scheduling prophylaxis:", error);
    }
}
