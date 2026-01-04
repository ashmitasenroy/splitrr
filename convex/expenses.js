import { mutation, query } from "./_generated/server";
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

// 1. Create a new expense (Storage remains in raw numbers)
export const createExpense = mutation({
  args: {
    description: v.string(),
    amount: v.number(),
    category: v.optional(v.string()),
    date: v.number(),
    paidByUserId: v.id("users"),
    splitType: v.string(),
    splits: v.array(
      v.object({
        userId: v.id("users"),
        amount: v.number(),
        paid: v.boolean(),
      })
    ),
    groupId: v.optional(v.id("groups")),
  },
  handler: async (ctx, args) => {
    const user = await ctx.runQuery(internal.users.getCurrentUser);

    if (args.groupId) {
      const group = await ctx.db.get(args.groupId);
      if (!group) throw new Error("Group not found");
      const isMember = group.members.some((m) => m.userId === user._id);
      if (!isMember) throw new Error("You are not a member of this group");
    }

    const totalSplitAmount = args.splits.reduce((sum, split) => sum + split.amount, 0);
    const tolerance = 0.01; 
    if (Math.abs(totalSplitAmount - args.amount) > tolerance) {
      throw new Error("Split amounts must add up to the total expense amount");
    }

    return await ctx.db.insert("expenses", {
      description: args.description,
      amount: args.amount,
      category: args.category || "Other",
      date: args.date,
      paidByUserId: args.paidByUserId,
      splitType: args.splitType,
      splits: args.splits,
      groupId: args.groupId,
      createdBy: user._id,
    });
  },
});

// 2. Get expenses between users with INR formatting
export const getExpensesBetweenUsers = query({
  args: { userId: v.id("users") },
  handler: async (ctx, { userId }) => {
    const me = await ctx.runQuery(internal.users.getCurrentUser);
    if (me._id === userId) throw new Error("Cannot query yourself");

    /* ───── Fetch relevant expenses ───── */
    const myPaid = await ctx.db
      .query("expenses")
      .withIndex("by_user_and_group", (q) =>
        q.eq("paidByUserId", me._id).eq("groupId", undefined)
      )
      .collect();

    const theirPaid = await ctx.db
      .query("expenses")
      .withIndex("by_user_and_group", (q) =>
        q.eq("paidByUserId", userId).eq("groupId", undefined)
      )
      .collect();

    const candidateExpenses = [...myPaid, ...theirPaid];

    const expenses = candidateExpenses.filter((e) => {
      const meInvolved = e.paidByUserId === me._id || e.splits.some((s) => s.userId === me._id);
      const themInvolved = e.paidByUserId === userId || e.splits.some((s) => s.userId === userId);
      return meInvolved && themInvolved;
    });

    expenses.sort((a, b) => b.date - a.date);

    /* ───── Fetch settlements ───── */
    const settlements = await ctx.db
      .query("settlements")
      .filter((q) =>
        q.and(
          q.eq(q.field("groupId"), undefined),
          q.or(
            q.and(q.eq(q.field("paidByUserId"), me._id), q.eq(q.field("receivedByUserId"), userId)),
            q.and(q.eq(q.field("paidByUserId"), userId), q.eq(q.field("receivedByUserId"), me._id))
          )
        )
      )
      .collect();

    settlements.sort((a, b) => b.date - a.date);

    /* ───── Calculate Balance & Format Items ───── */
    let balance = 0;

    const formattedExpenses = expenses.map((e) => {
      if (e.paidByUserId === me._id) {
        const split = e.splits.find((s) => s.userId === userId && !s.paid);
        if (split) balance += split.amount;
      } else {
        const split = e.splits.find((s) => s.userId === me._id && !s.paid);
        if (split) balance -= split.amount;
      }
      return { ...e, formattedAmount: formatINR(e.amount) };
    });

    const formattedSettlements = settlements.map((s) => {
      if (s.paidByUserId === me._id) balance += s.amount;
      else balance -= s.amount;
      return { ...s, formattedAmount: formatINR(s.amount) };
    });

    const other = await ctx.db.get(userId);
    if (!other) throw new Error("User not found");

    return {
      expenses: formattedExpenses,
      settlements: formattedSettlements,
      otherUser: {
        id: other._id,
        name: other.name,
        email: other.email,
        imageUrl: other.imageUrl,
      },
      balance, // Raw number
      formattedBalance: formatINR(Math.abs(balance)), // "₹500.00"
      balanceStatus: balance > 0.01 ? "they_owe_you" : balance < -0.01 ? "you_owe_them" : "settled"
    };
  },
});

// 3. Delete an expense
export const deleteExpense = mutation({
  args: { expenseId: v.id("expenses") },
  handler: async (ctx, args) => {
    const user = await ctx.runQuery(internal.users.getCurrentUser);
    const expense = await ctx.db.get(args.expenseId);
    if (!expense) throw new Error("Expense not found");

    if (expense.createdBy !== user._id && expense.paidByUserId !== user._id) {
      throw new Error("You don't have permission to delete this expense");
    }

    const allSettlements = await ctx.db.query("settlements").collect();
    const relatedSettlements = allSettlements.filter((s) =>
      s.relatedExpenseIds?.includes(args.expenseId)
    );

    for (const settlement of relatedSettlements) {
      const updatedRelatedExpenseIds = settlement.relatedExpenseIds.filter((id) => id !== args.expenseId);
      if (updatedRelatedExpenseIds.length === 0) {
        await ctx.db.delete(settlement._id);
      } else {
        await ctx.db.patch(settlement._id, { relatedExpenseIds: updatedRelatedExpenseIds });
      }
    }

    await ctx.db.delete(args.expenseId);
    return { success: true };
  },
});