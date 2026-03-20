import { httpRouter } from 'convex/server';
import { auth } from './auth';
import { internal } from "./_generated/api";
import { httpAction } from "./_generated/server";

const http = httpRouter();

auth.addHttpRoutes(http);

http.route({
    path: "/webhooks/chariow",
    method: "POST",
    handler: httpAction(async (ctx, request) => {
        const payload = await request.json();
        await ctx.runMutation(internal.pulses.handleChariowPulse, { payload });
        return new Response(null, { status: 200 });
    }),
});

export default http;
