"use client";

import { useConvexQuery } from "@/hooks/use-convex-query";
import { api } from "@/convex/_generated/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { ArrowUpCircle, ArrowDownCircle } from "lucide-react";

/**
 * Expected `balances` shape (updated for INR):
 * {
 *   id: string;
 *   name: string;
 *   imageUrl?: string;
 *   totalBalance: number;
 *   formattedTotalBalance: string; // e.g. "₹500.00"
 *   owes: { to: string; amount: number; formattedAmount: string }[];
 *   owedBy: { from: string; amount: number; formattedAmount: string }[];
 * }
 */
export function GroupBalances({ balances }) {
  const { data: currentUser } = useConvexQuery(api.users.getCurrentUser);

  /* ───── guards ────────────────────────────────────────────────────────── */
  if (!balances?.length || !currentUser) {
    return (
      <div className="text-center py-4 text-muted-foreground">
        No balance information available
      </div>
    );
  }

  /* ───── helpers ───────────────────────────────────────────────────────── */
  const me = balances.find((b) => b.id === currentUser._id);
  
  if (!me) {
    return (
      <div className="text-center py-4 text-muted-foreground">
        You’re not part of this group
      </div>
    );
  }

  const userMap = Object.fromEntries(balances.map((b) => [b.id, b]));

  // Who owes me? (Map includes the pre-formatted INR string)
  const owedByMembers = me.owedBy
    .map(({ from, amount, formattedAmount }) => ({ 
      ...userMap[from], 
      amount, 
      formattedAmount 
    }))
    .sort((a, b) => b.amount - a.amount);

  // Whom do I owe? (Map includes the pre-formatted INR string)
  const owingToMembers = me.owes
    .map(({ to, amount, formattedAmount }) => ({ 
      ...userMap[to], 
      amount, 
      formattedAmount 
    }))
    .sort((a, b) => b.amount - a.amount);

  const isAllSettledUp =
    Math.abs(me.totalBalance) < 0.01 &&
    owedByMembers.length === 0 &&
    owingToMembers.length === 0;

  /* ───── UI ────────────────────────────────────────────────────────────── */
  return (
    <div className="space-y-4">
      {/* Current user's total balance in INR */}
      <div className="text-center pb-4 border-b">
        <p className="text-sm text-muted-foreground mb-1">Your total balance</p>
        <p
          className={`text-2xl font-bold ${
            me.totalBalance > 0.01
              ? "text-green-600"
              : me.totalBalance < -0.01
                ? "text-red-600"
                : "text-muted-foreground"
          }`}
        >
          {/* Prioritize the formatted string from backend */}
          {me.formattedTotalBalance || `₹${Math.abs(me.totalBalance).toFixed(2)}`}
        </p>
        <p className="text-sm text-muted-foreground mt-1">
          {me.totalBalance > 0.01
            ? "You are owed in this group"
            : me.totalBalance < -0.01
              ? "You owe in this group"
              : "You are all settled up"}
        </p>
      </div>

      {isAllSettledUp ? (
        <div className="text-center py-4">
          <p className="text-muted-foreground text-sm">Everyone is settled up!</p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* People who owe the current user */}
          {owedByMembers.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center mb-3">
                <ArrowUpCircle className="h-4 w-4 text-green-500 mr-2" />
                Owed to you
              </h3>
              <div className="space-y-3">
                {owedByMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between bg-muted/30 p-2 rounded-lg"
                  >
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8 border">
                        <AvatarImage src={member.imageUrl} />
                        <AvatarFallback className="text-xs">
                          {member.name?.charAt(0) ?? "?"}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-medium">{member.name}</span>
                    </div>
                    <span className="text-sm font-bold text-green-600">
                      {member.formattedAmount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* People the current user owes */}
          {owingToMembers.length > 0 && (
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center mb-3">
                <ArrowDownCircle className="h-4 w-4 text-red-500 mr-2" />
                You owe
              </h3>
              <div className="space-y-3">
                {owingToMembers.map((member) => (
                  <div
                    key={member.id}
                    className="flex items-center justify-between bg-muted/30 p-2 rounded-lg"
                  >
                    <div className="flex items-center gap-2">
                      <Avatar className="h-8 w-8 border">
                        <AvatarImage src={member.imageUrl} />
                        <AvatarFallback className="text-xs">
                          {member.name?.charAt(0) ?? "?"}
                        </AvatarFallback>
                      </Avatar>
                      <span className="text-sm font-medium">{member.name}</span>
                    </div>
                    <span className="text-sm font-bold text-red-600">
                      {member.formattedAmount}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}