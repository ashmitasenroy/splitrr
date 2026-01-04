import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { internal } from "./_generated/api";

/**
 * 1. store – Stores or updates the user identity from Clerk/Auth
 */
export const store = mutation({
  args: {},
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) {
      throw new Error("Called storeUser without authentication present");
    }

    // Check if we've already stored this identity before
    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (user !== null) {
      // If name or image changed in Clerk, sync it here
      const changes = {};
      if (user.name !== identity.name) changes.name = identity.name;
      if (user.imageUrl !== identity.pictureUrl) changes.imageUrl = identity.pictureUrl;
      
      if (Object.keys(changes).length > 0) {
        await ctx.db.patch(user._id, changes);
      }
      return user._id;
    }

    // If it's a new identity, create a new User document
    // We default the currency to INR for the project transition
    return await ctx.db.insert("users", {
      name: identity.name ?? "Anonymous",
      tokenIdentifier: identity.tokenIdentifier,
      email: identity.email,
      imageUrl: identity.pictureUrl,
      currency: "INR", 
    });
  },
});

/**
 * 2. getCurrentUser – Helper for internal calls and frontend
 */
export const getCurrentUser = query({
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_token", (q) =>
        q.eq("tokenIdentifier", identity.tokenIdentifier)
      )
      .unique();

    if (!user) return null;

    return user;
  },
});

/**
 * 3. searchUsers – For adding participants to INR expenses/groups
 */
export const searchUsers = query({
  args: {
    query: v.string(),
  },
  handler: async (ctx, args) => {
    const currentUser = await ctx.runQuery(internal.users.getCurrentUser);
    if (!currentUser) return [];

    // Don't search for very short queries to save resources
    if (args.query.trim().length < 2) return [];

    // Search by name
    const nameResults = await ctx.db
      .query("users")
      .withSearchIndex("search_name", (q) => q.search("name", args.query))
      .collect();

    // Search by email
    const emailResults = await ctx.db
      .query("users")
      .withSearchIndex("search_email", (q) => q.search("email", args.query))
      .collect();

    // Combine results and remove duplicates
    const combined = [...nameResults, ...emailResults];
    const uniqueMap = new Map();
    
    combined.forEach((u) => {
      if (u._id !== currentUser._id) {
        uniqueMap.set(u._id.toString(), u);
      }
    });

    return Array.from(uniqueMap.values()).map((user) => ({
      id: user._id,
      name: user.name,
      email: user.email,
      imageUrl: user.imageUrl,
    }));
  },
});