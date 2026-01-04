// convex/contacts.js
import { query, mutation } from "./_generated/server";
import { v } from "convex/values";
import { internal } from "./_generated/api";

/* Helper to format currency to INR */
const formatINR = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
  }).format(amount);
};

/* ──────────────────────────────────────────────────────────────────────────
   1. getAllContacts – 1‑to‑1 expense contacts + groups with INR balances
   ──────────────────────────────────────────────────────────────────────── */
export const getAllContacts = query({
  handler: async (ctx) => {
    const currentUser = await ctx.runQuery(internal.users.getCurrentUser);
    if (!currentUser) return { users: [], groups: [] };

    // 1. Fetch relevant 1-to-1 expenses
    const expensesYouPaid = await ctx.db
      .query("expenses")
      .withIndex("by_user_and_group", (q) =>
        q.eq("paidByUserId", currentUser._id).eq("groupId", undefined)
      )
      .collect();

    const expensesNotPaidByYou = (
      await ctx.db
        .query("expenses")
        .withIndex("by_group", (q) => q.eq("groupId", undefined))
        .collect()
    ).filter(
      (e) =>
        e.paidByUserId !== currentUser._id &&
        e.splits.some((s) => s.userId === currentUser._id)
    );

    const personalExpenses = [...expensesYouPaid, ...expensesNotPaidByYou];

    // 2. Track Balances per User ID
    // Positive = They owe you (INR), Negative = You owe them (INR)
    const balances = {}; 

    personalExpenses.forEach((exp) => {
      if (exp.paidByUserId === currentUser._id) {
        // You paid: find out how much others owe you
        exp.splits.forEach((s) => {
          if (s.userId !== currentUser._id) {
            balances[s.userId] = (balances[s.userId] || 0) + s.amount;
          }
        });
      } else {
        // Someone else paid: find out how much you owe them
        const yourSplit = exp.splits.find((s) => s.userId === currentUser._id);
        if (yourSplit) {
          balances[exp.paidByUserId] = (balances[exp.paidByUserId] || 0) - yourSplit.amount;
        }
      }
    });

    const contactIds = Object.keys(balances);

    /* ── fetch user docs and attach INR balance ────────────────────────── */
    const contactUsers = await Promise.all(
      contactIds.map(async (id) => {
        const u = await ctx.db.get(id);
        const amount = balances[id] || 0;
        return u
          ? {
              id: u._id,
              name: u.name,
              email: u.email,
              imageUrl: u.imageUrl,
              type: "user",
              balance: amount, // Raw number for logic
              formattedBalance: formatINR(amount), // "₹500.00"
            }
          : null;
      })
    );

    /* ── groups where current user is a member ─────────────────────────── */
    const userGroups = (await ctx.db.query("groups").collect())
      .filter((g) => g.members.some((m) => m.userId === currentUser._id))
      .map((g) => ({
        id: g._id,
        name: g.name,
        description: g.description,
        memberCount: g.members.length,
        type: "group",
      }));

    /* sort alphabetically */
    const filteredUsers = contactUsers.filter(Boolean);
    filteredUsers.sort((a, b) => a.name.localeCompare(b.name));
    userGroups.sort((a, b) => a.name.localeCompare(b.name));

    return { users: filteredUsers, groups: userGroups };
  },
});

/* ──────────────────────────────────────────────────────────────────────────
   2. createGroup – remains the same
   ──────────────────────────────────────────────────────────────────────── */
export const createGroup = mutation({
  args: {
    name: v.string(),
    description: v.optional(v.string()),
    members: v.array(v.id("users")),
  },
  handler: async (ctx, args) => {
    const currentUser = await ctx.runQuery(internal.users.getCurrentUser);
    if (!args.name.trim()) throw new Error("Group name cannot be empty");

    const uniqueMembers = new Set(args.members);
    uniqueMembers.add(currentUser._id);

    for (const id of uniqueMembers) {
      if (!(await ctx.db.get(id))) throw new Error(`User with ID ${id} not found`);
    }

    return await ctx.db.insert("groups", {
      name: args.name.trim(),
      description: args.description?.trim() ?? "",
      createdBy: currentUser._id,
      members: [...uniqueMembers].map((id) => ({
        userId: id,
        role: id === currentUser._id ? "admin" : "member",
        joinedAt: Date.now(),
      })),
    });
  },
});