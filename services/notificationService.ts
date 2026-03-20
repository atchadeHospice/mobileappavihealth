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
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();

        const dailyTriggers: any[] = [
            // { id: 'daily-7h', hour: 7, minute: 0, title: "🐔 Rappel Alimentation", body: "C'est l'heure de donner à manger à vos sujets (7h) !", priority: Notifications.AndroidNotificationPriority.HIGH },
            // { id: 'daily-15h', hour: 15, minute: 0, title: "🐔 Rappel Alimentation", body: "C'est l'heure de donner à manger à vos sujets (15h) !", priority: Notifications.AndroidNotificationPriority.HIGH },
            // { id: 'daily-20h', hour: 20, minute: 0, title: "📝 Suivi du jour", body: "Avez-vous enregistré vos données aujourd'hui (Ventes, mortalité, œufs) ?", priority: Notifications.AndroidNotificationPriority.DEFAULT }
        ];

        // Vérifier si elles sont déjà planifiées pour éviter de les rescheduler inutilement
        // ce qui peut perturber le système de notifications d'Android
        const scheduledTitles = scheduled.map(n => n.content.title);

        for (const config of dailyTriggers) {
            const isAlreadyScheduled = scheduledTitles.includes(config.title);

            if (!isAlreadyScheduled) {
                try {
                    await Notifications.scheduleNotificationAsync({
                        content: {
                            title: config.title,
                            body: config.body,
                            sound: true,
                            priority: config.priority,
                            android: {
                                channelId: 'default',
                            },
                        } as any,
                        trigger: {
                            hour: config.hour,
                            minute: config.minute,
                            repeats: true,
                            channelId: 'default',
                        } as any,
                    });
                } catch (e) {
                    console.error(`Failed to schedule reminder at ${config.hour}h:`, e);
                }
            }
        }
    } catch (e) {
        console.error("General error in scheduleDailyReminders:", e);
    }
}

export async function scheduleProphylaxisReminders(db: any) {
    if (Platform.OS === 'web') return;

    try {
        // Pour la prophylaxie, on ne veut pas tout annuler car il y a aussi les rappels quotidiens
        // Mais on devrait peut-être identifier les notifications de prophylaxie pour les rafraîchir
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();
        for (const notif of scheduled) {
            if (notif.content.title?.includes('💉 Prophylaxie')) {
                await Notifications.cancelScheduledNotificationAsync(notif.identifier);
            }
        }

        const activeBatches = await db.getAllAsync(
            "SELECT * FROM batches WHERE status = 'active'"
        );

        const schedule: any[] = await db.getAllAsync("SELECT * FROM prophylaxis_schedule");

        // Planifier uniquement pour aujourd'hui
        for (let dayOffset = 0; dayOffset < 1; dayOffset++) {
            const targetDate = new Date();
            targetDate.setDate(targetDate.getDate() + dayOffset);
            targetDate.setHours(7, 5, 0, 0); // Légère marge (7h05) pour éviter les conflits à pile 7h

            // Amélioration : Si 7h05 est déjà passé AUJOURD'HUI, on planifie pour 1 minute plus tard 
            // pour que l'éleveur reçoive quand même son rappel de prophylaxie à l'ouverture de l'app.
            let finalTrigger: any = targetDate;
            if (targetDate.getTime() <= Date.now() && dayOffset === 0) {
                const immediateTrigger = new Date();
                immediateTrigger.setSeconds(immediateTrigger.getSeconds() + 10); // Dans 10 secondes
                finalTrigger = immediateTrigger;
            }

            const startOfTargetDay = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime();

            for (const batch of activeBatches) {
                const batchStartDate = new Date(batch.startDate);
                const startOfBatch = new Date(batchStartDate.getFullYear(), batchStartDate.getMonth(), batchStartDate.getDate()).getTime();

                const daysPassed = Math.floor((startOfTargetDay - startOfBatch) / (1000 * 60 * 60 * 24));
                const ageAtTargetDate = (batch.initialAge || 0) + daysPassed;

                if (ageAtTargetDate < 0) continue;

                const dayLabel = `J${ageAtTargetDate}`;

                const matchingPlans = schedule.filter(plan => {
                    const label = plan.dayLabel;
                    if (label === dayLabel) return true;

                    const range = label.match(/J(\d+)\s+à\s+J(\d+)/i);
                    if (range) {
                        const start = parseInt(range[1]);
                        const end = parseInt(range[2]);
                        return ageAtTargetDate >= start && ageAtTargetDate <= end;
                    }

                    const listMatch = new RegExp(`\\b${dayLabel}\\b`);
                    if (listMatch.test(label)) return true;

                    if (label === "Chaque mois" && ageAtTargetDate > 0 && ageAtTargetDate % 30 === 0) return true;

                    return false;
                });

                if (matchingPlans.length > 0) {
                    for (const plan of matchingPlans) {
                        await Notifications.scheduleNotificationAsync({
                            content: {
                                title: `💉 Prophylaxie (J${ageAtTargetDate}) - ${batch.title}`,
                                body: `Action : ${plan.operation}. Mode: ${plan.mode || 'N/A'}`,
                                sound: true,
                                priority: Notifications.AndroidNotificationPriority.MAX,
                                android: {
                                    channelId: 'default',
                                },
                            } as any,
                            trigger: {
                                date: finalTrigger,
                                channelId: 'default',
                            } as any,
                        });
                    }
                }
            }
        }
    } catch (error) {
        console.error("Error scheduling prophylaxis:", error);
    }
}
export async function scheduleTaskReminders(db: any, userId: string) {
    if (Platform.OS === 'web') return;

    try {
        // 1. Nettoyer les notifications de tâches existantes
        const scheduled = await Notifications.getAllScheduledNotificationsAsync();
        for (const notif of scheduled) {
            if (notif.content.title?.startsWith('📋 Tâche :')) {
                await Notifications.cancelScheduledNotificationAsync(notif.identifier);
            }
        }

        // 2. Récupérer les tâches à venir pour cet utilisateur
        // On prend les tâches du jour même ou du futur, en statut 'pending'
        const today = new Date().toISOString().split('T')[0];
        const tasks = await db.getAllAsync(
            "SELECT * FROM tasks WHERE assigneeId = ? AND status = 'pending' AND date >= ?",
            [userId, today]
        );

        for (const task of tasks) {
            try {
                // Créer l'objet Date pour le déclencheur
                // format date: YYYY-MM-DD, time: HH:mm
                const [year, month, day] = task.date.split('-').map(Number);
                const [hour, minute] = task.time.split(':').map(Number);

                const triggerDate = new Date(year, month - 1, day, hour, minute, 0);

                // Si la date est déjà passée, on ne planifie pas
                if (triggerDate.getTime() <= Date.now()) continue;

                await Notifications.scheduleNotificationAsync({
                    content: {
                        title: `📋 Tâche : ${task.title}`,
                        body: task.description,
                        data: { type: 'task', id: task.id, url: `/tasks/${task.id}` },
                        sound: true,
                        priority: Notifications.AndroidNotificationPriority.HIGH,
                        android: {
                            channelId: 'default',
                        },
                    } as any,
                    trigger: {
                        date: triggerDate,
                        channelId: 'default',
                    } as any,
                });
            } catch (e) {
                console.error(`Failed to schedule task ${task.id}:`, e);
            }
        }
    } catch (error) {
        console.error("Error scheduling task reminders:", error);
    }
}
