import { useState, useEffect } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import { useAuth } from './useAuth';

export interface LocalUser {
    id: number;
    userId: string;
    ownerId?: string;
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
                // 1. Vérifier si l'utilisateur existe localement (via userId OU email)
                let existing: any = await db.getFirstAsync(
                    'SELECT * FROM users WHERE userId = ?',
                    [convexUser._id]
                );

                // Mise à jour de l'ownerId si présent sur Convex mais pas en local ou différent
                if (existing && existing.ownerId !== (convexUser as any).ownerId) {
                    await db.runAsync('UPDATE users SET ownerId = ? WHERE userId = ?', [(convexUser as any).ownerId, convexUser._id]);
                    existing.ownerId = (convexUser as any).ownerId;
                }

                // Fallback : chercher par email si pas trouvé par userId
                if (!existing && convexUser.email) {
                    existing = await db.getFirstAsync(
                        'SELECT * FROM users WHERE email = ?',
                        [convexUser.email]
                    );
                    // Mettre à jour le userId dans TOUTES les tables liées (cascade)
                    if (existing && existing.userId !== convexUser._id) {
                        const oldUserId = existing.userId;
                        const newUserId = convexUser._id;

                        await db.withExclusiveTransactionAsync(async (txn: any) => {
                            // Mettre à jour la table principale
                            await txn.runAsync('UPDATE users SET userId = ?, name = ?, ownerId = ? WHERE email = ?',
                                [newUserId, convexUser.name || existing.name, (convexUser as any).ownerId || null, convexUser.email]);
                            // Cascader vers toutes les tables liées
                            await txn.runAsync('UPDATE batches SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE sales SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE mortality SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE expenses SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE egg_production SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE incubations SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE ai_scans SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE settings SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE subscriptions SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE notifications SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE breeds SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                            await txn.runAsync('UPDATE sync_metadata SET userId = ? WHERE userId = ?', [newUserId, oldUserId]);
                        });

                        existing.userId = newUserId;
                        existing.ownerId = (convexUser as any).ownerId;
                        console.log(`[useLocalUser] userId migré de ${oldUserId} vers ${newUserId} pour ${convexUser.email}`);
                    }
                }

                if (existing) {
                    if (isMounted) {
                        setLocalUser({
                            id: existing.id,
                            userId: existing.userId,
                            ownerId: existing.ownerId,
                            name: existing.name,
                            email: existing.email
                        });
                    }
                } else {
                    // 2. Si absent, on le crée (OR IGNORE protège contre les race conditions)
                    await db.runAsync(
                        'INSERT OR IGNORE INTO users (userId, name, email, ownerId) VALUES (?, ?, ?, ?)',
                        [convexUser._id, convexUser.name || 'Éleveur', convexUser.email || '', (convexUser as any).ownerId || null]
                    );

                    const newUser: any = await db.getFirstAsync(
                        'SELECT * FROM users WHERE userId = ?',
                        [convexUser._id]
                    );

                    if (isMounted && newUser) {
                        setLocalUser({
                            id: newUser.id,
                            userId: newUser.userId,
                            ownerId: newUser.ownerId,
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
