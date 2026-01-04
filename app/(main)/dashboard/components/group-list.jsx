"use client";

import Link from "next/link";
import { Users, ChevronRight } from "lucide-react";

// Helper for INR formatting
const formatINR = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amount);
};

export function GroupList({ groups }) {
  if (!groups || groups.length === 0) {
    return (
      <div className="text-center py-10 bg-muted/20 rounded-xl border border-dashed">
        <div className="bg-muted/50 w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-3">
          <Users className="h-6 w-6 opacity-20" />
        </div>
        <p className="text-sm font-medium text-muted-foreground">No groups yet</p>
        <p className="text-xs text-muted-foreground mt-1">
          Create a group to start tracking shared expenses
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {groups.map((group) => {
        // Use 0.01 tolerance for floating point math
        const balance = group.balance || 0;
        const isSettled = Math.abs(balance) < 0.01;

        return (
          <Link
            href={`/groups/${group.id}`}
            key={group.id}
            className="flex items-center justify-between hover:bg-muted/50 p-3 rounded-xl border border-transparent hover:border-border transition-all group"
          >
            <div className="flex items-center gap-4">
              <div className="bg-primary/10 p-2.5 rounded-lg group-hover:bg-primary/20 transition-colors">
                <Users className="h-5 w-5 text-primary" />
              </div>
              <div>
                <p className="font-bold text-sm">{group.name}</p>
                <p className="text-[11px] text-muted-foreground font-medium uppercase tracking-tight">
                  {group.members?.length || group.memberCount || 0} Members
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {!isSettled && (
                <div className="text-right">
                  <span
                    className={`text-sm font-bold ${
                      balance > 0.01 ? "text-green-600" : "text-red-600"
                    }`}
                  >
                    {/* Prioritize formatted string from backend */}
                    {group.formattedBalance || formatINR(balance)}
                  </span>
                  <p className="text-[10px] text-muted-foreground text-right font-bold uppercase tracking-tighter">
                    {balance > 0.01 ? "Owed to you" : "You owe"}
                  </p>
                </div>
              )}
              
              {isSettled && (
                <span className="text-[10px] font-bold text-muted-foreground/50 uppercase tracking-widest">
                  Settled
                </span>
              )}
              
              <ChevronRight className="h-4 w-4 text-muted-foreground/30 group-hover:text-primary transition-colors" />
            </div>
          </Link>
        );
      })}
    </div>
  );
}