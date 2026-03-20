import { v } from 'convex/values';
import { mutation, query } from './_generated/server';

// --- HELPER TEAM ---
async function getTeamUserIds(ctx: any, userId: any) {
    const user = await ctx.db.get(userId);
    const ids = [userId];
    if (user?.ownerId) {
        ids.push(user.ownerId);
        // On pourrait aussi vouloir les autres membres de la même équipe
        const coMembers = await ctx.db
            .query('users')
            .withIndex('ownerId', (q: any) => q.eq('ownerId', user.ownerId))
            .collect();
        coMembers.forEach((m: any) => { if (m._id !== userId) ids.push(m._id); });
    } else {
        // Si je suis proprio, je veux voir les données de mes membres
        const members = await ctx.db
            .query('users')
            .withIndex('ownerId', (q: any) => q.eq('ownerId', userId))
            .collect();
        members.forEach((m: any) => ids.push(m._id));
    }
    return ids;
}

async function collectTeamData(ctx: any, tableName: string, userIds: any[]) {
    const results = [];
    for (const uid of userIds) {
        const data = await ctx.db
            .query(tableName as any)
            .withIndex('by_user', (q: any) => q.eq('userId', uid))
            .collect();
        results.push(...data);
    }
    return results;
}

// --- QUERIES (Cloud -> Local) ---

export const getBreeds = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const teamIds = await getTeamUserIds(ctx, args.userId);
        const allBreeds = await ctx.db.query('breeds').collect();
        return allBreeds.filter(b => !b.userId || teamIds.includes(b.userId));
    },
});

export const getBatches = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const teamIds = await getTeamUserIds(ctx, args.userId);
        return await collectTeamData(ctx, 'batches', teamIds);
    },
});

export const getSales = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const teamIds = await getTeamUserIds(ctx, args.userId);
        return await collectTeamData(ctx, 'sales', teamIds);
    },
});

export const getMortalities = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const teamIds = await getTeamUserIds(ctx, args.userId);
        return await collectTeamData(ctx, 'mortality', teamIds);
    },
});

export const getEggProductions = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const teamIds = await getTeamUserIds(ctx, args.userId);
        return await collectTeamData(ctx, 'egg_production', teamIds);
    },
});

export const getIncubations = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const teamIds = await getTeamUserIds(ctx, args.userId);
        return await collectTeamData(ctx, 'incubations', teamIds);
    },
});

export const getAiScans = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const teamIds = await getTeamUserIds(ctx, args.userId);
        return await collectTeamData(ctx, 'ai_scans', teamIds);
    },
});

export const getSubscriptions = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const teamIds = await getTeamUserIds(ctx, args.userId);
        return await collectTeamData(ctx, 'subscriptions', teamIds);
    },
});

export const getLatestSubscription = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const teamIds = await getTeamUserIds(ctx, args.userId);
        const subs = await collectTeamData(ctx, 'subscriptions', teamIds);
        return subs.sort((a: any, b: any) => (b.dateTimeExpiration || 0) - (a.dateTimeExpiration || 0))[0] || null;
    },
});

export const getExpenses = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const teamIds = await getTeamUserIds(ctx, args.userId);
        return await collectTeamData(ctx, 'expenses', teamIds);
    },
});

export const getTasks = query({
    args: { userId: v.id('users') },
    handler: async (ctx, args) => {
        const { userId } = args;
        if (!userId) return [];

        try {
            // Utilisation d'une approche de filtrage simple pour plus de robustesse
            const allTasks = await ctx.db.query('tasks').collect();
            return allTasks.filter(t => t.creatorId === userId || t.assigneeId === userId);
        } catch (error) {
            console.error("[getTasks] Error:", error);
            return [];
        }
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
                'incubations', 'notifications', 'expenses', 'medications', 'feed_formulas',
                'sales', 'mortality', 'egg_production', 'ai_scans', 'subscriptions', 'tasks'
            ];

            const convexData: any = { ...data };
            if (tablesWithUserId.includes(tableName)) {
                convexData.userId = userId;
            }

            try {
                if (convex_id && convex_id !== "") {
                    try {
                        await ctx.db.patch(convex_id as any, convexData);
                    } catch (e) {
                        finalConvexId = await ctx.db.insert(tableName as any, convexData);
                    }
                } else {
                    // Éviter les doublons pour les races si on n'a pas encore de convex_id
                    if (tableName === 'breeds') {
                        const existing = await ctx.db
                            .query('breeds')
                            .filter(q => q.and(
                                q.eq(q.field('name'), (convexData as any).name),
                                q.eq(q.field('type'), (convexData as any).type),
                                q.eq(q.field('userId'), userId)
                            ))
                            .first();
                        if (existing) {
                            finalConvexId = existing._id;
                            await ctx.db.patch(finalConvexId, convexData);
                        } else {
                            finalConvexId = await ctx.db.insert(tableName as any, convexData);
                        }
                    } else if (tableName === 'batches') {
                        const existing = await ctx.db
                            .query('batches')
                            .withIndex('by_user', q => q.eq('userId', userId))
                            .filter(q => q.and(
                                q.eq(q.field('title'), (convexData as any).title),
                                q.eq(q.field('startDate'), (convexData as any).startDate)
                            ))
                            .first();
                        if (existing) {
                            finalConvexId = existing._id;
                            await ctx.db.patch(finalConvexId, convexData);
                        } else {
                            finalConvexId = await ctx.db.insert(tableName as any, convexData);
                        }
                    } else {
                        finalConvexId = await ctx.db.insert(tableName as any, convexData);
                    }
                }
            } catch (error: any) {
                console.error(`[SyncTable] Error syncing row in ${tableName}:`, error.message);
                console.error("Data involved:", JSON.stringify(convexData));
                throw new Error(`Sync failed for ${tableName}: ${error.message}`);
            }

            if (localId) {
                results.push({ localId, convexId: finalConvexId });
            }
        }
        return results;
    },
});

export const deleteRow = mutation({
    args: {
        tableName: v.string(),
        convexId: v.string(),
    },
    handler: async (ctx, args) => {
        const { convexId } = args;
        try {
            await ctx.db.delete(convexId as any);
            return { success: true };
        } catch (e) {
            console.error(`Error deleting row ${convexId}:`, e);
            return { success: false, error: (e as Error).message };
        }
    },
});
