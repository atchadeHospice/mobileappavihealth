import { v } from 'convex/values';
import { mutation, query } from './_generated/server';

// --- QUERIES (Cloud -> Local) ---

export const getBreeds = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        // Retourne les races de l'utilisateur ET les races globales (userId non défini)
        const allBreeds = await ctx.db.query('breeds').collect();
        return allBreeds.filter(b => !b.userId || b.userId === args.userId);
    },
});

export const getBatches = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        return await ctx.db
            .query('batches')
            .withIndex('by_user', (q) => q.eq('userId', args.userId))
            .collect();
    },
});

export const getSales = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const batches = await ctx.db
            .query('batches')
            .withIndex('by_user', (q) => q.eq('userId', args.userId))
            .collect();
        const batchIds = batches.map(b => b._id);

        const allSales = [];
        for (const batchId of batchIds) {
            const sales = await ctx.db
                .query('sales')
                .withIndex('by_batch', (q) => q.eq('batchId', batchId))
                .collect();
            allSales.push(...sales);
        }
        return allSales;
    },
});

export const getExpenses = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        return await ctx.db
            .query('expenses')
            .withIndex('by_user', (q) => q.eq('userId', args.userId))
            .collect();
    },
});

// --- MUTATIONS (Local -> Cloud) ---

export const syncTable = mutation({
    args: {
        tableName: v.string(),
        userId: v.id('users'),
        rows: v.array(v.any()),
    },
    handler: async (ctx, args) => {
        const { tableName, userId, rows } = args;
        const results = [];

        for (const row of rows) {
            const { localId, convex_id, ...data } = row;
            let finalConvexId = convex_id;

            // Uniquement ajouter userId si la table l'attend dans le schéma
            const tablesWithUserId = [
                'users', 'sync_metadata', 'breeds', 'settings', 'batches',
                'incubations', 'notifications', 'expenses', 'medications', 'feed_formulas'
            ];

            const convexData: any = { ...data };
            if (tablesWithUserId.includes(tableName)) {
                convexData.userId = userId;
            }

            if (convex_id && convex_id !== "") {
                try {
                    await ctx.db.patch(convex_id as any, convexData);
                } catch (e) {
                    finalConvexId = await ctx.db.insert(tableName as any, convexData);
                }
            } else {
                finalConvexId = await ctx.db.insert(tableName as any, convexData);
            }

            if (localId) {
                results.push({ localId, convexId: finalConvexId });
            }
        }
        return results;
    },
});
