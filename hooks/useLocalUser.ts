import { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useAuth } from './useAuth';

export interface LocalUser {
    id: number;
    userId: string;
    name: string;
    email: string;
}

/**
 * Hook pour récupérer et synchroniser l'utilisateur local avec Convex.
 * Utilise la colonne 'userId' qui correspond à l'ID Convex.
 */
export const useLocalUser = () => {
    const { user: convexUser, isAuthenticated } = useAuth();
    const db = useSQLiteContext();
    const [localUser, setLocalUser] = useState<LocalUser | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let isMounted = true;

        const syncUser = async () => {
            if (!isAuthenticated || !convexUser) {
                if (isMounted) {
                    setLocalUser(null);
                    setLoading(false);
                }
                return;
            }

            try {
                // 1. Vérifier si l'utilisateur existe localement (via son ID Convex)
                const existing: any = await db.getFirstAsync(
                    'SELECT * FROM users WHERE userId = ?',
                    [convexUser._id]
                );

                if (existing) {
                    if (isMounted) {
                        setLocalUser({
                            id: existing.id,
                            userId: existing.userId,
                            name: existing.name,
                            email: existing.email
                        });
                    }
                } else {
                    // 2. Si absent, on le crée à partir des données Convex
                    await db.runAsync(
                        'INSERT INTO users (userId, name, email) VALUES (?, ?, ?)',
                        [convexUser._id, convexUser.name || 'Éleveur', convexUser.email || '']
                    );

                    const newUser: any = await db.getFirstAsync(
                        'SELECT * FROM users WHERE userId = ?',
                        [convexUser._id]
                    );

                    if (isMounted && newUser) {
                        setLocalUser({
                            id: newUser.id,
                            userId: newUser.userId,
                            name: newUser.name,
                            email: newUser.email
                        });
                    }
                }
            } catch (error) {
                console.error('[useLocalUser] Erreur de synchro utilisateur:', error);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        syncUser();

        return () => {
            isMounted = false;
        };
    }, [convexUser, isAuthenticated, db]);

    return { localUser, loading };
};
