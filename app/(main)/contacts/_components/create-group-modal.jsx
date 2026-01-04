"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { api } from "@/convex/_generated/api";
import { useConvexMutation, useConvexQuery } from "@/hooks/use-convex-query";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { X, UserPlus, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const groupSchema = z.object({
  name: z.string().min(1, "Group name is required").max(50, "Name too long"),
  description: z.string().max(200, "Description too long").optional(),
});

export function CreateGroupModal({ isOpen, onClose, onSuccess }) {
  const [selectedMembers, setSelectedMembers] = useState([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [commandOpen, setCommandOpen] = useState(false);

  const { data: currentUser } = useConvexQuery(api.users.getCurrentUser);
  const createGroup = useConvexMutation(api.contacts.createGroup);
  const { data: searchResults, isLoading: isSearching } = useConvexQuery(
    api.users.searchUsers,
    { query: searchQuery }
  );

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
    reset,
  } = useForm({
    resolver: zodResolver(groupSchema),
    defaultValues: {
      name: "",
      description: "",
    },
  });

  const addMember = (user) => {
    if (!selectedMembers.some((m) => m.id === user.id)) {
      setSelectedMembers([...selectedMembers, user]);
    }
    setCommandOpen(false);
    setSearchQuery("");
  };

  const removeMember = (userId) => {
    setSelectedMembers(selectedMembers.filter((m) => m.id !== userId));
  };

  const onSubmit = async (data) => {
    try {
      const memberIds = selectedMembers.map((member) => member.id);
      const groupId = await createGroup.mutate({
        name: data.name.trim(),
        description: data.description?.trim(),
        members: memberIds,
      });

      toast.success(`Group "${data.name}" created!`);
      handleClose();
      if (onSuccess) onSuccess(groupId);
    } catch (error) {
      toast.error("Failed to create group: " + error.message);
    }
  };

  const handleClose = () => {
    reset();
    setSelectedMembers([]);
    setSearchQuery("");
    onClose();
  };

  return (
    <Dialog open={isOpen} onOpenChange={handleClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-primary" />
            Create New Group
          </DialogTitle>
          <DialogDescription>
            Organize expenses with friends or roommates.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Group Name
            </Label>
            <Input
              id="name"
              placeholder="e.g. Trip to Goa, Apartment"
              className="focus-visible:ring-primary"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs font-medium text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description" className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Description (Optional)
            </Label>
            <Textarea
              id="description"
              placeholder="What is this group for?"
              className="resize-none focus-visible:ring-primary"
              rows={2}
              {...register("description")}
            />
          </div>

          <div className="space-y-3">
            <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Members ({selectedMembers.length + 1})
            </Label>
            
            <div className="flex flex-wrap gap-2 p-3 border rounded-lg bg-muted/20 min-h-[100px] align-top">
              {/* Current user */}
              {currentUser && (
                <Badge variant="secondary" className="pl-1 pr-3 py-1 bg-background border shadow-sm">
                  <Avatar className="h-6 w-6 mr-2 border">
                    <AvatarImage src={currentUser.imageUrl} />
                    <AvatarFallback className="text-[10px] font-bold">
                      {currentUser.name?.charAt(0) || "?"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-xs font-medium">You</span>
                </Badge>
              )}

              {/* Selected members */}
              {selectedMembers.map((member) => (
                <Badge
                  key={member.id}
                  variant="secondary"
                  className="pl-1 pr-2 py-1 bg-background border shadow-sm animate-in fade-in zoom-in duration-200"
                >
                  <Avatar className="h-6 w-6 mr-2 border">
                    <AvatarImage src={member.imageUrl} />
                    <AvatarFallback className="text-[10px] font-bold">
                      {member.name?.charAt(0) || "?"}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-xs font-medium">{member.name.split(' ')[0]}</span>
                  <button
                    type="button"
                    onClick={() => removeMember(member.id)}
                    className="ml-2 p-0.5 rounded-full hover:bg-destructive hover:text-destructive-foreground transition-colors"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </Badge>
              ))}

              {/* Add member Popover */}
              <Popover open={commandOpen} onOpenChange={setCommandOpen}>
                <PopoverTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 border-dashed gap-1.5 text-xs font-bold hover:bg-primary/5 hover:text-primary hover:border-primary/50"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="p-0 w-[280px]" align="start">
                  <Command className="rounded-lg border shadow-md">
                    <CommandInput
                      placeholder="Search name or email..."
                      value={searchQuery}
                      onValueChange={setSearchQuery}
                      className="h-9"
                    />
                    <CommandList className="max-h-[200px]">
                      <CommandEmpty className="py-4 text-xs text-center text-muted-foreground">
                        {searchQuery.length < 2 
                          ? "Type 2+ characters..." 
                          : isSearching ? "Searching..." : "No users found."}
                      </CommandEmpty>
                      <CommandGroup>
                        {searchResults?.map((user) => (
                          <CommandItem
                            key={user.id}
                            onSelect={() => addMember(user)}
                            className="flex items-center gap-3 p-2 cursor-pointer"
                          >
                            <Avatar className="h-8 w-8 border">
                              <AvatarImage src={user.imageUrl} />
                              <AvatarFallback className="text-xs font-bold">
                                {user.name?.charAt(0) || "?"}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col min-w-0">
                              <span className="text-sm font-semibold truncate">{user.name}</span>
                              <span className="text-[10px] text-muted-foreground truncate italic">
                                {user.email}
                              </span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            
            {selectedMembers.length === 0 && (
              <p className="text-[11px] font-medium text-amber-600 flex items-center gap-1">
                <span className="h-1 w-1 bg-amber-600 rounded-full" />
                Groups usually have at least one other member.
              </p>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button 
              type="button" 
              variant="ghost" 
              onClick={handleClose}
              className="text-muted-foreground"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              className="font-bold px-8 shadow-md"
              disabled={isSubmitting || selectedMembers.length === 0}
            >
              {isSubmitting ? "Creating..." : "Create Group"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}