import { useSQLiteContext } from 'expo-sqlite';
import { useConvex, useMutation } from 'convex/react';
import { api } from '../convex/_generated/api';
import { useCallback } from 'react';

/**
 * Hook de synchronisation optimisé.
 * Les colonnes SQLite correspondent désormais exactement aux noms Convex (camelCase).
 */
export function useSync() {
    const db = useSQLiteContext();
    const convex = useConvex();
    const updateSyncMeta = useMutation(api.sync.updateLastSyncAt);

    /**
     * ⬇️ Cloud -> Local
     */
    const convextosqlite = useCallback(async (
        tableName: string,
        convexQueryName: any,
        userId: string
    ) => {
        try {
            console.log(`[SYNC] ⬇️ Récupération de ${tableName}...`);
            const remoteData = await convex.query(convexQueryName, { userId });

            if (!remoteData || !Array.isArray(remoteData)) return;

            await db.withTransactionAsync(async () => {
                for (const item of remoteData) {
                    // Filtrage des champs système Convex (_id, _creationTime)
                    // On garde _id pour le mettre dans convexId local
                    const systemFields = ['_id', '_creationTime'];
                    const dataFields = Object.keys(item).filter(k => !systemFields.includes(k));

                    const columns = ['convexId', ...dataFields].join(', ');
                    const placeholders = ['?', ...dataFields.map(() => '?')].join(', ');
                    const values = [item._id, ...dataFields.map(f => item[f])];

                    await db.runAsync(
                        `INSERT OR REPLACE INTO ${tableName} (${columns}) VALUES (${placeholders})`,
                        values
                    );
                }

                const now = Date.now();
                await db.runAsync(
                    `INSERT OR REPLACE INTO sync_metadata (userId, lastSyncedAt) VALUES (?, ?)`,
                    [userId, now]
                );
                await updateSyncMeta({ timestamp: now });
            });

            console.log(`[SYNC] ✅ ${tableName} importé.`);
        } catch (error) {
            console.error(`[SYNC] ❌ Erreur convextosqlite [${tableName}]:`, error);
        }
    }, [convex, db, updateSyncMeta]);

    /**
     * ⬆️ Local -> Cloud
     */
    const sqlitetoconvex = useCallback(async (
        tableName: string,
        convexMutationName: any,
        userId: string // Convex ID
    ) => {
        try {
            console.log(`[SYNC] ⬆️ Envoi de ${tableName}...`);

            // Récupération intelligente selon la table pour mapper les IDs
            let localRows = [];
            try {
                let query = `SELECT * FROM ${tableName} WHERE userId = ? OR userId IS NULL`;

                if (tableName === 'batches') {
                    query = `
                        SELECT b.*, br.convexId as breedConvexId 
                        FROM batches b 
                        LEFT JOIN breeds br ON CAST(b.breedId AS TEXT) = CAST(br.id AS TEXT)
                        WHERE b.userId = ?
                    `;
                } else if (['sales', 'mortality', 'expenses', 'egg_production', 'ai_scans', 'incubations'].includes(tableName)) {
                    query = `
                        SELECT t.*, bt.convexId as batchConvexId 
                        FROM ${tableName} t 
                        LEFT JOIN batches bt ON CAST(t.batchId AS TEXT) = CAST(bt.id AS TEXT)
                        WHERE t.userId = ?
                    `;
                }
                localRows = await db.getAllAsync<any>(query, [userId]);
            } catch (e) {
                // Fallback si la colonne userId n'existe pas (encore) ou n'est pas applicable
                console.warn(`[SYNC] La table ${tableName} n'a pas de colonne userId, tentative de dump complet.`);
                localRows = await db.getAllAsync<any>(`SELECT * FROM ${tableName}`);
            }

            if (localRows.length === 0) return;

            // On nettoie les objets pour Convex
            const rowsToSync = [];
            for (const row of localRows) {
                const { id, convexId, breedConvexId, batchConvexId, ...rest } = row;

                const data = { ...rest };

                // 1. Nettoyage des valeurs nulles (pas acceptées par Convex pour les v.id)
                Object.keys(data).forEach(key => {
                    if (data[key] === null) delete data[key];
                });

                // 2. Mapping des relations vers les IDs Convex (si trouvés par le join)
                if (breedConvexId) data.breedId = breedConvexId;
                if (batchConvexId) data.batchId = batchConvexId;

                // 3. Validation de type pour les IDs (pas de nombres "123" ou strings numériques "123" envoyés à Convex)
                const isLocalId = (val: any) => {
                    if (typeof val === 'number') return true;
                    if (typeof val === 'string' && /^\d+$/.test(val)) return true;
                    return false;
                };

                const isBatchSync = tableName === 'batches';
                const isChildTable = ['sales', 'mortality', 'expenses', 'egg_production', 'ai_scans', 'incubations'].includes(tableName);

                // Si breedId est encore local (pas de mapping trouvé), on le retire
                if (isBatchSync && isLocalId(data.breedId)) {
                    delete (data as any).breedId;
                }

                // Si batchId est encore local, on ne peut pas synchroniser cette ligne
                if (isChildTable && isLocalId(data.batchId)) {
                    console.warn(`[SYNC] Saut de la ligne ${id} de ${tableName} car le batchId "${data.batchId}" est local.`);
                    continue;
                }

                // 4. Nettoyage final des colonnes SQLite / techniques
                delete (data as any).id;
                delete (data as any).convexId;
                delete (data as any).userId;
                delete (data as any).breedConvexId;
                delete (data as any).batchConvexId;
                delete (data as any).createdAt;

                // IDs de contrôle pour la mutation
                (data as any).convex_id = convexId;
                (data as any).localId = id;

                // 5. Conversion de lastUpdated (string -> number ms)
                if ((data as any).lastUpdated) {
                    const ts = new Date((data as any).lastUpdated).getTime();
                    (data as any).lastUpdated = isNaN(ts) ? Date.now() : ts;
                }

                rowsToSync.push(data);
            }

            if (rowsToSync.length === 0) {
                console.log(`[SYNC] Rien à synchroniser pour ${tableName}.`);
                return;
            }

            const syncedResults: any = await convex.mutation(convexMutationName, {
                tableName,
                rows: rowsToSync,
                userId
            });

            // Mettre à jour les convexId locaux pour les futurs mappings
            if (Array.isArray(syncedResults)) {
                await db.withTransactionAsync(async () => {
                    for (const res of syncedResults) {
                        await db.runAsync(
                            `UPDATE ${tableName} SET convexId = ? WHERE id = ?`,
                            [res.convexId, res.localId]
                        );
                    }
                });
            }

            const now = Date.now();
            await db.runAsync(
                `INSERT OR REPLACE INTO sync_metadata (userId, lastSyncedAt) VALUES (?, ?)`,
                [userId, now]
            );
            await updateSyncMeta({ timestamp: now });

            console.log(`[SYNC] ✅ ${tableName} exporté.`);
        } catch (error) {
            console.error(`[SYNC] ❌ Erreur sqlitetoconvex [${tableName}]:`, error);
        }
    }, [convex, db, updateSyncMeta]);

    return {
        convextosqlite,
        sqlitetoconvex
    };
}
