import { v } from "convex/values";
import { internalMutation } from "./_generated/server";

export const handleChariowPulse = internalMutation({
    args: {
        payload: v.any(),
    },
    handler: async (ctx, args) => {
        const { payload } = args;
        const { event, customer, sale, product } = payload;

        if (event === "successful.sale" && customer && sale && product) {
            const email = customer.email;

            // Trouver l'utilisateur par email
            const user = await ctx.db
                .query("users")
                .withIndex("email", (q) => q.eq("email", email))
                .unique();

            if (user) {
                // Calcul de la date d'expiration
                let expirationDate: number | null = null;
                const now = Date.now();
                const planName = product.name.toLowerCase();

                if (planName.includes("mensuel") || planName.includes("monthly") || planName.includes("mois")) {
                    // + 1 mois (environ 30 jours)
                    expirationDate = now + 30 * 24 * 60 * 60 * 1000;
                } else if (planName.includes("expert") || planName.includes("semestriel") || planName.includes("6 mois")) {
                    // + 6 mois
                    expirationDate = now + 6 * 30 * 24 * 60 * 60 * 1000;
                } else if (planName.includes("annuel") || planName.includes("premium") || planName.includes("yearly") || planName.includes(" 1 an")) {
                    // + 1 an
                    expirationDate = now + 365 * 24 * 60 * 60 * 1000;
                } else if (planName.includes("vie") || planName.includes("lifetime")) {
                    // "À vie" -> Une date très lointaine
                    expirationDate = now + 100 * 365 * 24 * 60 * 60 * 1000;
                } else {
                    // Défaut par sécurité : 1 mois
                    expirationDate = now + 30 * 24 * 60 * 60 * 1000;
                }

                // Enregistrer l'abonnement
                await ctx.db.insert("subscriptions", {
                    userId: user._id,
                    status: sale.status || "completed",
                    plan: product.name,
                    amount: sale.amount.value,
                    currency: sale.amount.currency,
                    pulseId: sale.id,
                    rawData: payload,
                    createdAt: now,
                    dateTimeExpiration: expirationDate,
                });

                // Mettre à jour le statut de l'utilisateur
                await ctx.db.patch(user._id, {
                    name: user.name || customer.name,
                });

                console.log(`[Pulse] Abonnement activé pour ${email} (User: ${user._id})`);
            } else {
                console.warn(`[Pulse] Utilisateur non trouvé pour l'email: ${email}`);
            }
        }

        return { success: true };
    },
});
