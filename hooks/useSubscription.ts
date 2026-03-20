import { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useLocalUser } from './useLocalUser';

export interface SubscriptionInfo {
    isSubscribed: boolean;
    plan: string | null;
    status: string | null;
    expiryDate: number | null;
    loading: boolean;
}

/**
 * Hook pour vérifier le statut d'abonnement de l'utilisateur.
 * Vérifie d'abord en local (SQLite) pour une réponse instantanée.
 */
export const useSubscription = () => {
    const { localUser, loading: userLoading } = useLocalUser();
    const db = useSQLiteContext();

    const [subInfo, setSubInfo] = useState<SubscriptionInfo>({
        isSubscribed: false,
        plan: null,
        status: null,
        expiryDate: null,
        loading: true,
    });

    useEffect(() => {
        let isMounted = true;

        const checkSubscription = async () => {
            if (userLoading) return;

            if (!localUser) {
                if (isMounted) {
                    setSubInfo(prev => ({ ...prev, loading: false, isSubscribed: false }));
                }
                return;
            }

            try {
                const now = Date.now();
                // On récupère les abonnements "actifs" ou "completed"
                // On vérifie le userId actuel ET l'ownerId s'il existe (partage d'abonnement)
                let query = 'SELECT * FROM subscriptions WHERE userId = ? AND (status = "active" OR status = "completed")';
                const params = [localUser.userId];

                if (localUser.ownerId) {
                    query = 'SELECT * FROM subscriptions WHERE (userId = ? OR userId = ?) AND (status = "active" OR status = "completed")';
                    params.push(localUser.ownerId);
                }

                query += ' ORDER BY dateTimeExpiration DESC, id DESC';

                const subs: any[] = await db.getAllAsync(query, params);

                // On cherche le premier qui n'est pas expiré
                const activeSub = subs.find(s => {
                    if (!s.dateTimeExpiration) return true; // Considéré permanent si pas de date
                    return s.dateTimeExpiration > now;
                });

                if (isMounted) {
                    if (activeSub) {
                        setSubInfo({
                            isSubscribed: true,
                            plan: activeSub.plan,
                            status: activeSub.status,
                            expiryDate: activeSub.dateTimeExpiration || null,
                            loading: false,
                        });
                    } else {
                        setSubInfo({
                            isSubscribed: false,
                            plan: null,
                            status: null,
                            expiryDate: null,
                            loading: false,
                        });
                    }
                }
            } catch (error) {
                console.error('[useSubscription] Erreur lors de la vérification:', error);
                if (isMounted) setSubInfo(prev => ({ ...prev, loading: false }));
            }
        };

        checkSubscription();

        return () => {
            isMounted = false;
        };
    }, [localUser, userLoading, db]);

    return subInfo;
};
