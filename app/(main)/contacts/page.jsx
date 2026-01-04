"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

import { api } from "@/convex/_generated/api";
import { useConvexQuery } from "@/hooks/use-convex-query";

import { BarLoader } from "react-spinners";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import { Plus, Users, User, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import { CreateGroupModal } from "./_components/create-group-modal";

export default function ContactsPage() {
  const [isCreateGroupModalOpen, setIsCreateGroupModalOpen] = useState(false);

  const router = useRouter();
  const searchParams = useSearchParams();

  const { data, isLoading } = useConvexQuery(api.contacts.getAllContacts);

  useEffect(() => {
    const createGroupParam = searchParams.get("createGroup");

    if (createGroupParam === "true") {
      setIsCreateGroupModalOpen(true);

      const url = new URL(window.location.href);
      url.searchParams.delete("createGroup");
      router.replace(url.pathname + url.search);
    }
  }, [searchParams, router]);

  if (isLoading) {
    return (
      <div className="container mx-auto py-12">
        <BarLoader width="100%" color="#36d7b7" />
      </div>
    );
  }

  if (!data) return null;

  const users = Array.isArray(data.users) ? data.users : [];
  const groups = Array.isArray(data.groups) ? data.groups : [];

  return (
    <div className="container mx-auto py-6 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 justify-between">
        <h1 className="text-5xl font-bold tracking-tight gradient-title">Contacts</h1>

        <Button 
          onClick={() => setIsCreateGroupModalOpen(true)}
          className="shadow-lg hover:shadow-xl transition-all"
        >
          <Plus className="mr-2 h-4 w-4" />
          Create Group
        </Button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* PEOPLE SECTION */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold flex items-center text-muted-foreground uppercase tracking-widest text-sm">
            <User className="mr-2 h-4 w-4" />
            Individual Debts
          </h2>

          {users.length === 0 ? (
            <Card className="border-dashed bg-muted/20">
              <CardContent className="py-10 text-center text-muted-foreground">
                <p>No 1-to-1 expense history yet.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {users.map((user) => {
                const userId = user._id ?? user.id;
                const balance = user.balance || 0;
                
                return (
                  <Link key={userId} href={`/person/${userId}`}>
                    <Card className="hover:border-primary/50 transition-all cursor-pointer group">
                      <CardContent className="py-4 flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <Avatar className="h-12 w-12 border shadow-sm">
                            <AvatarImage src={user.imageUrl} />
                            <AvatarFallback className="bg-primary/5 font-bold">
                              {user.name?.charAt(0) ?? "?"}
                            </AvatarFallback>
                          </Avatar>

                          <div className="min-w-0">
                            <p className="font-bold text-foreground truncate">{user.name}</p>
                            <p className="text-xs text-muted-foreground truncate">
                              {user.email}
                            </p>
                          </div>
                        </div>

                        <div className="text-right">
                          <p className={`text-sm font-bold flex items-center justify-end gap-1 ${
                            balance > 0.01 ? "text-green-600" : balance < -0.01 ? "text-red-600" : "text-muted-foreground"
                          }`}>
                            {balance > 0.01 && <ArrowUpRight className="h-3 w-3" />}
                            {balance < -0.01 && <ArrowDownLeft className="h-3 w-3" />}
                            {user.formattedBalance}
                          </p>
                          <p className="text-[10px] uppercase font-bold tracking-tighter text-muted-foreground/60">
                            {balance > 0.01 ? "Owes you" : balance < -0.01 ? "You owe" : "Settled"}
                          </p>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        {/* GROUPS SECTION */}
        <div className="space-y-4">
          <h2 className="text-xl font-bold flex items-center text-muted-foreground uppercase tracking-widest text-sm">
            <Users className="mr-2 h-4 w-4" />
            Active Groups
          </h2>

          {groups.length === 0 ? (
            <Card className="border-dashed bg-muted/20">
              <CardContent className="py-10 text-center text-muted-foreground">
                <p>You aren't in any groups yet.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid gap-3">
              {groups.map((group) => {
                const groupId = group._id ?? group.id;

                return (
                  <Link key={groupId} href={`/groups/${groupId}`}>
                    <Card className="hover:border-primary/50 transition-all cursor-pointer">
                      <CardContent className="py-4">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-4">
                            <div className="bg-primary/10 p-3 rounded-xl">
                              <Users className="h-6 w-6 text-primary" />
                            </div>

                            <div>
                              <p className="font-bold text-foreground">{group.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {group.memberCount || 0} Members
                              </p>
                            </div>
                          </div>
                          
                          <Button variant="ghost" size="sm" className="text-xs text-primary font-bold">
                            View Group
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <CreateGroupModal
        isOpen={isCreateGroupModalOpen}
        onClose={() => setIsCreateGroupModalOpen(false)}
        onSuccess={(groupId) => router.push(`/groups/${groupId}`)}
      />
    </div>
  );
}