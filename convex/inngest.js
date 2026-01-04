import { query } from "./_generated/server";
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

// 1. 1‑to‑1 debts netted against cases where the user 
// was the payer and against settlements already made.
export const getUsersWithOutstandingDebts = query({
  handler: async (ctx) => {
    const users = await ctx.db.query("users").collect();
    const result = [];

    const expenses = await ctx.db
      .query("expenses")
      .filter((q) => q.eq(q.field("groupId"), undefined))
      .collect();

    const settlements = await ctx.db
      .query("settlements")
      .filter((q) => q.eq(q.field("groupId"), undefined))
      .collect();

    const userCache = new Map();
    const getUser = async (id) => {
      if (!userCache.has(id)) userCache.set(id, await ctx.db.get(id));
      return userCache.get(id);
    };

    for (const user of users) {
      const ledger = new Map();

      for (const exp of expenses) {
        if (exp.paidByUserId !== user._id) {
          const split = exp.splits.find((s) => s.userId === user._id && !s.paid);
          if (!split) continue;

          const entry = ledger.get(exp.paidByUserId) ?? { amount: 0, since: exp.date };
          entry.amount += split.amount;
          entry.since = Math.min(entry.since, exp.date);
          ledger.set(exp.paidByUserId, entry);
        } else {
          for (const s of exp.splits) {
            if (s.userId === user._id || s.paid) continue;
            const entry = ledger.get(s.userId) ?? { amount: 0, since: exp.date };
            entry.amount -= s.amount;
            ledger.set(s.userId, entry);
          }
        }
      }

      for (const st of settlements) {
        if (st.paidByUserId === user._id) {
          const entry = ledger.get(st.receivedByUserId);
          if (entry) {
            entry.amount -= st.amount;
            if (Math.abs(entry.amount) < 0.01) ledger.delete(st.receivedByUserId);
            else ledger.set(st.receivedByUserId, entry);
          }
        } else if (st.receivedByUserId === user._id) {
          const entry = ledger.get(st.paidByUserId);
          if (entry) {
            entry.amount += st.amount;
            if (Math.abs(entry.amount) < 0.01) ledger.delete(st.paidByUserId);
            else ledger.set(st.paidByUserId, entry);
          }
        }
      }

      const debts = [];
      for (const [counterId, { amount, since }] of ledger) {
        if (amount > 0.01) { // Positive means user owes someone
          const counter = await getUser(counterId);
          debts.push({
            userId: counterId,
            name: counter?.name ?? "Unknown",
            amount, // raw number for logic
            formattedAmount: formatINR(amount), // "₹500.00"
            since,
          });
        }
      }

      if (debts.length) {
        result.push({
          _id: user._id,
          name: user.name,
          email: user.email,
          debts,
        });
      }
    }
    return result;
  },
});

// 2. Get users with expenses (List for selection)
export const getUsersWithExpenses = query({
  handler: async (ctx) => {
    const users = await ctx.db.query("users").collect();
    const result = [];

    const now = new Date();
    const oneMonthAgo = new Date(now);
    oneMonthAgo.setMonth(now.getMonth() - 1);
    const monthStart = oneMonthAgo.getTime();

    for (const user of users) {
      const paidExpenses = await ctx.db
        .query("expenses")
        .withIndex("by_date", (q) => q.gte("date", monthStart))
        .filter((q) => q.eq(q.field("paidByUserId"), user._id))
        .collect();

      const allRecentExpenses = await ctx.db
        .query("expenses")
        .withIndex("by_date", (q) => q.gte("date", monthStart))
        .collect();

      const splitExpenses = allRecentExpenses.filter((expense) =>
        expense.splits.some((split) => split.userId === user._id)
      );

      if (paidExpenses.length > 0 || splitExpenses.length > 0) {
        result.push({
          _id: user._id,
          name: user.name,
          email: user.email,
        });
      }
    }
    return result;
  },
});

// 3. Get a specific user's monthly expenses (Formatted for AI and UI)
export const getUserMonthlyExpenses = query({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const now = new Date();
    const oneMonthAgo = new Date(now);
    oneMonthAgo.setMonth(now.getMonth() - 1);
    const monthStart = oneMonthAgo.getTime();

    const allExpenses = await ctx.db
      .query("expenses")
      .withIndex("by_date", (q) => q.gte("date", monthStart))
      .collect();

    const userExpenses = allExpenses.filter((expense) => {
      return (
        expense.paidByUserId === args.userId ||
        expense.splits.some((split) => split.userId === args.userId)
      );
    });

    return userExpenses.map((expense) => {
      const userSplit = expense.splits.find((split) => split.userId === args.userId);
      const amount = userSplit ? userSplit.amount : 0;

      return {
        description: expense.description,
        category: expense.category,
        date: expense.date,
        amount: amount, // numeric for AI analysis
        formattedAmount: formatINR(amount), // readable for UI
        isPayer: expense.paidByUserId === args.userId,
        isGroup: expense.groupId !== undefined,
      };
    });
  },
});