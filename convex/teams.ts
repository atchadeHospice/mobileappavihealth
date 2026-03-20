import { v } from "convex/values";
import { action, internalMutation, mutation, query } from "./_generated/server";
import { createAccount, getAuthUserId } from "@convex-dev/auth/server";
import { internal } from "./_generated/api";

export const addMember = action({
    args: {
        name: v.string(),
        email: v.string(),
        password: v.string(),
    },
    handler: async (ctx, args) => {
        const ownerId = await getAuthUserId(ctx);
        if (!ownerId) throw new Error("Not authenticated");

        console.log(`[Team] Adding member: ${args.email} for owner: ${ownerId}`);

        let memberId;
        try {
            // Utilisation du helper createAccount qui gère le hashing
            const result = await createAccount(ctx, {
                provider: "password",
                account: { id: args.email, secret: args.password },
                profile: {
                    name: args.name,
                    email: args.email,
                }
            }) as any;

            console.log("[Team] Account creation result:", JSON.stringify(result));

            // Selon l'implémentation, result peut être l'objet {user, account} ou juste le userId
            memberId = result.user?._id || result;

            if (!memberId) throw new Error("Échec de la récupération de l'ID utilisateur après création.");
        } catch (error: any) {
            console.error("[Team] Error in createAccount:", error);
            if (error.message.includes("already exists")) {
                throw new Error("Cet email est déjà utilisé par un autre utilisateur.");
            }
            throw new Error(error.message || "Erreur interne lors de la création du compte.");
        }

        console.log(`[Team] Linking member ${memberId} to owner ${ownerId}`);
        await ctx.runMutation(internal.teams.linkMemberToTeam, {
            memberId,
            ownerId,
        });

        return memberId;
    },
});

export const linkMemberToTeam = internalMutation({
    args: {
        memberId: v.id("users"),
        ownerId: v.id("users"),
    },
    handler: async (ctx, args) => {
        const { memberId, ownerId } = args;

        // Mettre à jour l'utilisateur
        await ctx.db.patch(memberId, {
            ownerId: ownerId,
            subscriptionType: "team",
            provider: "password"
        });

        // Créer l'entrée dans la table team si elle n'existe pas
        const existing = await ctx.db
            .query("team")
            .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
            .filter((q) => q.eq(q.field("memberId"), memberId))
            .first();

        if (!existing) {
            await ctx.db.insert("team", {
                ownerId,
                memberId,
                role: "member",
                createdAt: Date.now(),
            });
        }
    }
});

export const getMyTeam = query({
    handler: async (ctx) => {
        const ownerId = await getAuthUserId(ctx);
        if (!ownerId) return [];

        const teamLinks = await ctx.db
            .query("team")
            .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
            .collect();

        const members = await Promise.all(
            teamLinks.map(async (link) => {
                const user = await ctx.db.get(link.memberId);
                return {
                    ...user,
                    teamRoleId: link._id,
                    role: link.role,
                };
            })
        );

        return members;
    },
});

export const getEntireTeam = query({
    handler: async (ctx) => {
        try {
            const userId = await getAuthUserId(ctx);
            if (!userId) return [];

            const me = await ctx.db.get(userId);
            if (!me) return [];

            const meCast = me as any;
            const ownerId = meCast.ownerId || meCast._id;

            // 1. Récupérer l'owner
            const owner = await ctx.db.get(ownerId);

            // 2. Récupérer les liens de l'équipe
            const teamLinks = await ctx.db
                .query("team")
                .withIndex("by_owner", (q) => q.eq("ownerId", ownerId))
                .collect();

            // 3. Récupérer les détails des membres
            const membersRaw = await Promise.all(
                teamLinks.map(async (link) => {
                    if (!link.memberId) return null;
                    const user = await ctx.db.get(link.memberId);
                    if (!user) return null;
                    return {
                        ...user,
                        teamRoleId: link._id,
                        role: link.role,
                    };
                })
            );

            // Assembler l'équipe finale sans doublons et sans nulls
            const team: any[] = [];

            if (owner) {
                team.push(owner);
            } else {
                team.push(me);
            }

            for (const m of membersRaw) {
                if (m && m._id !== (owner?._id || ownerId)) {
                    if (!team.some(existing => existing._id === m._id)) {
                        team.push(m);
                    }
                }
            }

            return team;
        } catch (error) {
            console.error("[Team] Critical sync error in getEntireTeam:", error);
            // Fallback : renvoyer au moins l'utilisateur courant pour ne pas bloquer le sync
            try {
                const uid = await getAuthUserId(ctx);
                if (uid) {
                    const self = await ctx.db.get(uid);
                    return self ? [self] : [];
                }
            } catch (e) { }
            return [];
        }
    },
});


export const removeMember = mutation({
    args: { teamLinkId: v.id("team") },
    handler: async (ctx, args) => {
        const ownerId = await getAuthUserId(ctx);
        if (!ownerId) throw new Error("Not authenticated");

        const link = await ctx.db.get(args.teamLinkId) as any;
        if (!link || link.ownerId !== ownerId) throw new Error("Unauthorized");

        // Unlink user
        const member = await ctx.db.get(link.memberId) as any;
        if (member && member.ownerId === ownerId) {
            await ctx.db.patch(member._id, { ownerId: undefined });
        }

        await ctx.db.delete(args.teamLinkId);
    },
});
