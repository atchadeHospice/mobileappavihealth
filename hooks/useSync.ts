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
                    const processedItem = { ...item };
                    // Pour les membres d'équipe, on s'assure que les données récupérées du cloud
                    // sont marquées avec leur propre ID localement pour qu'elles apparaissent dans l'app.
                    if (processedItem.userId) {
                        processedItem.userId = userId;
                    }

                    // Résolution du batchId (Convex ID -> Local ID)
                    if (processedItem.batchId && typeof processedItem.batchId === 'string' && processedItem.batchId.length > 10) {
                        const localBatch = await db.getFirstAsync<{ id: number }>('SELECT id FROM batches WHERE convexId = ?', [processedItem.batchId]);
                        if (localBatch) {
                            processedItem.batchId = localBatch.id.toString();
                        }
                    }

                    // Résolution du breedId (Convex ID -> Local ID)
                    if (processedItem.breedId && typeof processedItem.breedId === 'string' && processedItem.breedId.length > 10) {
                        const localBreed = await db.getFirstAsync<{ id: number }>('SELECT id FROM breeds WHERE convexId = ?', [processedItem.breedId]);
                        if (localBreed) {
                            processedItem.breedId = localBreed.id.toString();
                        }
                    }

                    // Filtrage des champs système Convex (_id, _creationTime)
                    const systemFields = ['_id', '_creationTime'];
                    const dataFields = Object.keys(processedItem).filter(k => !systemFields.includes(k));

                    // Vérifier si la ligne existe déjà via son ID cloud
                    const idColumn = tableName === 'users' ? 'userId' : 'convexId';
                    let existingRow: any = await db.getFirstAsync(
                        `SELECT id FROM ${tableName} WHERE ${idColumn} = ?`,
                        [item._id]
                    );

                    // fallback pour 'breeds' : matcher par nom pour éviter les doublons avec les valeurs par défaut
                    if (!existingRow && tableName === 'breeds') {
                        existingRow = await db.getFirstAsync(
                            `SELECT id FROM breeds WHERE TRIM(name) = TRIM(?) COLLATE NOCASE AND TRIM(type) = TRIM(?) COLLATE NOCASE`,
                            [processedItem.name, processedItem.type]
                        );
                    }

                    if (existingRow) {
                        // UPDATE de la ligne existante pour préserver l'ID local
                        const setClause = dataFields.map(f => `${f} = ?`).join(', ');
                        const updateValues = dataFields.map(f => {
                            const val = processedItem[f];
                            return (val !== null && typeof val === 'object') ? JSON.stringify(val) : val;
                        });

                        await db.runAsync(
                            `UPDATE ${tableName} SET ${setClause} WHERE id = ?`,
                            [...updateValues, existingRow.id]
                        );
                    } else {
                        // INSERT simple pour une nouvelle ligne
                        const idColumn = tableName === 'users' ? 'userId' : 'convexId';
                        const columns = [idColumn, ...dataFields].join(', ');
                        const placeholders = ['?', ...dataFields.map(() => '?')].join(', ');
                        const values = [item._id, ...dataFields.map(f => {
                            const val = processedItem[f];
                            return (val !== null && typeof val === 'object') ? JSON.stringify(val) : val;
                        })];

                        await db.runAsync(
                            `INSERT INTO ${tableName} (${columns}) VALUES (${placeholders})`,
                            values
                        );
                    }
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
                        WHERE b.userId = ? OR b.userId IS NULL
                    `;
                } else if (['sales', 'mortality', 'expenses', 'egg_production', 'ai_scans', 'incubations', 'tasks'].includes(tableName)) {
                    query = `
                        SELECT t.*, bt.convexId as batchConvexId 
                        FROM ${tableName} t 
                        LEFT JOIN batches bt ON CAST(t.batchId AS TEXT) = CAST(bt.id AS TEXT)
                        WHERE t.userId = ? OR t.userId IS NULL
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
                const isChildTable = ['sales', 'mortality', 'expenses', 'egg_production', 'ai_scans', 'incubations', 'tasks'].includes(tableName);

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
                if (tableName !== 'tasks') {
                    delete (data as any).userId;
                }
                delete (data as any).breedConvexId;
                delete (data as any).batchConvexId;

                // On garde createdAt pour les tables qui l'utilisent dans le schéma Convex
                if (!['tasks', 'subscriptions'].includes(tableName)) {
                    delete (data as any).createdAt;
                }

                // 5. Normalisation des types numériques pour Convex
                const sanitizeNum = (v: any) => {
                    const n = Number(v);
                    return isNaN(n) ? undefined : n;
                };

                if (data.confidence !== undefined) data.confidence = sanitizeNum(data.confidence);
                if (data.amount !== undefined) data.amount = sanitizeNum(data.amount);
                if (data.price !== undefined) data.price = sanitizeNum(data.price);
                if (data.quantity !== undefined) data.quantity = sanitizeNum(data.quantity);
                if (data.rejectedQuantity !== undefined) data.rejectedQuantity = sanitizeNum(data.rejectedQuantity);
                if (data.feedConsumption !== undefined) data.feedConsumption = sanitizeNum(data.feedConsumption);
                if (data.hatchedQuantity !== undefined) data.hatchedQuantity = sanitizeNum(data.hatchedQuantity);
                if (data.targetTemp !== undefined) data.targetTemp = sanitizeNum(data.targetTemp);
                if (data.targetHumidity !== undefined) data.targetHumidity = sanitizeNum(data.targetHumidity);

                // 6. Nettoyage des IDs vides ou invalides
                const isInvalidId = (v: any) => !v || typeof v !== 'string' || v.trim() === '' || /^\d+$/.test(v);

                if (isInvalidId(data.batchId)) delete data.batchId;
                if (isInvalidId(data.breedId)) delete data.breedId;
                if (isInvalidId(data.creatorId)) delete data.creatorId;
                if (isInvalidId(data.assigneeId)) delete data.assigneeId;

                // 7. Conversion de lastUpdated (string -> number ms)
                if ((data as any).lastUpdated) {
                    const ts = new Date((data as any).lastUpdated).getTime();
                    (data as any).lastUpdated = isNaN(ts) ? Date.now() : ts;
                }

                // IDs de contrôle pour la mutation
                (data as any).convex_id = convexId;
                (data as any).localId = id;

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
