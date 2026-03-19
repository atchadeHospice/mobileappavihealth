import { useConvexAuth, useQuery } from "convex/react";
import { api } from "../convex/_generated/api";

export const useAuth = () => {
    const { isAuthenticated, isLoading: isAuthLoading } = useConvexAuth();
    const user = useQuery(api.auth.loggedInUser);

    const isLoading = isAuthLoading || (isAuthenticated && user === undefined);

    return {
        isAuthenticated,
        isLoading,
        user,
        userId: user?._id, // This is the convex_id
    };
};
