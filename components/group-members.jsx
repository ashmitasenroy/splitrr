"use client";

import { useConvexQuery } from "@/hooks/use-convex-query";
import { api } from "@/convex/_generated/api";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

export function GroupMembers({ members }) {
  const { data: currentUser } = useConvexQuery(api.users.getCurrentUser);

  if (!members || members.length === 0) {
    return (
      <div className="text-center py-8 text-muted-foreground bg-muted/20 rounded-lg border border-dashed">
        No members in this group
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {members.map((member) => {
        const isCurrentUser = member.id === currentUser?._id;
        const isAdmin = member.role === "admin";

        return (
          <div key={member.id} className="flex items-center justify-between group">
            <div className="flex items-center gap-3">
              <Avatar className="h-9 w-9 border shadow-sm">
                <AvatarImage src={member.imageUrl} />
                <AvatarFallback className="text-xs font-semibold bg-primary/5">
                  {member.name?.charAt(0) ?? "?"}
                </AvatarFallback>
              </Avatar>
              
              <div className="flex flex-col">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {isCurrentUser ? "You" : member.name}
                  </span>
                  {isAdmin && (
                    <Badge className="text-[10px] uppercase tracking-wider px-1.5 h-4 font-bold bg-amber-100 text-amber-700 hover:bg-amber-100 border-amber-200">
                      Admin
                    </Badge>
                  )}
                </div>
                <span className="text-xs text-muted-foreground truncate max-w-[150px]">
                  {member.email}
                </span>
              </div>
            </div>

            {isCurrentUser && (
              <Badge variant="secondary" className="text-[10px] font-medium h-5">
                Current User
              </Badge>
            )}
          </div>
        );
      })}
    </div>
  );
}