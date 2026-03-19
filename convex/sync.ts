import { v } from 'convex/values';
import { mutation, query } from './_generated/server';
import { getAuthUserId } from '@convex-dev/auth/server';

export const getLastSyncAt = query({
    handler: async (ctx) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) return null;

        const meta = await ctx.db
            .query('sync_metadata')
            .withIndex('by_user', (q) => q.eq('userId', userId))
            .unique();

        return meta?.lastSyncedAt ?? 0;
    },
});

export const updateLastSyncAt = mutation({
    args: {
        timestamp: v.number(),
    },
    handler: async (ctx, args) => {
        const userId = await getAuthUserId(ctx);
        if (!userId) throw new Error('Not authenticated');

        const meta = await ctx.db
            .query('sync_metadata')
            .withIndex('by_user', (q) => q.eq('userId', userId))
            .unique();

        if (meta) {
            await ctx.db.patch(meta._id, { lastSyncedAt: args.timestamp });
        } else {
            await ctx.db.insert('sync_metadata', {
                userId,
                lastSyncedAt: args.timestamp,
            });
        }
    },
});
