"use client";

import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import { api } from "@/convex/_generated/api";
import { useConvexMutation, useConvexQuery } from "@/hooks/use-convex-query";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ParticipantSelector } from "./participant-selector";
import { GroupSelector } from "./group-selector";
import { CategorySelector } from "./category-selector";
import { SplitSelector } from "./split-selector";
import { Calendar } from "@/components/ui/calendar";
import { format } from "date-fns";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { CalendarIcon, IndianRupee, Info, Equal, Percent, Landmark } from "lucide-react";
import { getAllCategories } from "@/lib/expense-categories";

// Helper for local INR display
const formatINR = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
  }).format(amount);
};

const expenseSchema = z.object({
  description: z.string().min(1, "Description is required"),
  amount: z
    .string()
    .min(1, "Amount is required")
    .refine((val) => !isNaN(parseFloat(val)) && parseFloat(val) > 0, {
      message: "Amount must be a positive number",
    }),
  category: z.string().optional(),
  date: z.date(),
  paidByUserId: z.string().min(1, "Please select who paid"),
  splitType: z.enum(["equal", "percentage", "exact"]),
  groupId: z.string().optional(),
});

export function ExpenseForm({ type = "individual", onSuccess }) {
  const [participants, setParticipants] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [splits, setSplits] = useState([]);

  const { data: currentUser } = useConvexQuery(api.users.getCurrentUser);
  const createExpense = useConvexMutation(api.expenses.createExpense);
  const categories = getAllCategories();

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(expenseSchema),
    defaultValues: {
      description: "",
      amount: "",
      category: "",
      date: new Date(),
      paidByUserId: currentUser?._id || "",
      splitType: "equal",
      groupId: undefined,
    },
  });

  const amountValue = watch("amount");
  const paidByUserId = watch("paidByUserId");

  useEffect(() => {
    if (participants.length === 0 && currentUser) {
      setParticipants([{
        id: currentUser._id,
        name: currentUser.name,
        email: currentUser.email,
        imageUrl: currentUser.imageUrl,
      }]);
    }
  }, [currentUser, participants]);

  const onSubmit = async (data) => {
    try {
      const amount = parseFloat(data.amount);
      const formattedSplits = splits.map((split) => ({
        userId: split.userId,
        amount: split.amount,
        paid: split.userId === data.paidByUserId,
      }));

      const totalSplitAmount = formattedSplits.reduce((sum, split) => sum + split.amount, 0);
      if (Math.abs(totalSplitAmount - amount) > 0.01) {
        toast.error(`Total splits (${formatINR(totalSplitAmount)}) don't match the expense amount (${formatINR(amount)}).`);
        return;
      }

      const groupId = type === "individual" ? undefined : data.groupId;

      await createExpense.mutate({
        description: data.description.trim(),
        amount: amount,
        category: data.category || "Other",
        date: data.date.getTime(),
        paidByUserId: data.paidByUserId,
        splitType: data.splitType,
        splits: formattedSplits,
        groupId,
      });

      toast.success("Expense recorded successfully!");
      reset();
      if (onSuccess) onSuccess(type === "individual" ? participants.find(p => p.id !== currentUser?._id)?.id : groupId);
    } catch (error) {
      toast.error("Failed to save: " + error.message);
    }
  };

  if (!currentUser) return null;

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500">
      <div className="space-y-6">
        
        {/* Header Logic: Description & Amount */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-2">
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Description</Label>
            <Input
              placeholder="What was this for?"
              className="h-12 text-lg focus-visible:ring-primary/20"
              {...register("description")}
            />
            {errors.description && <p className="text-xs font-medium text-red-500">{errors.description.message}</p>}
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Amount (INR)</Label>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="0.00"
                type="number"
                step="0.01"
                className="h-12 pl-10 text-xl font-bold focus-visible:ring-primary/20"
                {...register("amount")}
              />
            </div>
            {errors.amount && <p className="text-xs font-medium text-red-500">{errors.amount.message}</p>}
          </div>
        </div>

        {/* Category & Date */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Category</Label>
            <CategorySelector
              categories={categories || []}
              onChange={(categoryId) => setValue("category", categoryId)}
            />
          </div>

          <div className="space-y-2">
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Expense Date</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className={cn("w-full h-10 justify-start text-left font-normal", !selectedDate && "text-muted-foreground")}
                >
                  <CalendarIcon className="mr-2 h-4 w-4 opacity-50" />
                  {selectedDate ? format(selectedDate, "PPP") : <span>Pick a date</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-auto p-0" align="start">
                <Calendar
                  mode="single"
                  selected={selectedDate}
                  onSelect={(date) => {
                    setSelectedDate(date);
                    setValue("date", date);
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* Group / Participant Context */}
        <div className="p-4 bg-muted/30 rounded-xl border border-dashed space-y-4">
          {type === "group" ? (
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-widest">Select Group</Label>
              <GroupSelector
                onChange={(group) => {
                  if (!selectedGroup || selectedGroup.id !== group.id) {
                    setSelectedGroup(group);
                    setValue("groupId", group.id);
                    setParticipants(group.members);
                  }
                }}
              />
            </div>
          ) : (
            <div className="space-y-2">
              <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Split with Contacts</Label>
              <ParticipantSelector
                participants={participants}
                onParticipantsChange={setParticipants}
              />
            </div>
          )}
        </div>

        {/* Payment & Splitting Logic */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
          <div className="space-y-3">
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
              Paid By
            </Label>
            <select
              className="w-full h-10 rounded-md border border-input bg-background px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/20"
              {...register("paidByUserId")}
            >
              <option value="">Choose Payer</option>
              {participants.map((p) => (
                <option key={p.id} value={p.id}>{p.id === currentUser._id ? "You" : p.name}</option>
              ))}
            </select>
            {errors.paidByUserId && <p className="text-xs text-red-500">{errors.paidByUserId.message}</p>}
          </div>

          <div className="space-y-3">
            <Label className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Splitting Rules</Label>
            <Tabs defaultValue="equal" className="w-full" onValueChange={(v) => setValue("splitType", v)}>
              <TabsList className="grid w-full grid-cols-3 h-10">
                <TabsTrigger value="equal" className="gap-2"><Equal className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Equal</span></TabsTrigger>
                <TabsTrigger value="percentage" className="gap-2"><Percent className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Percent</span></TabsTrigger>
                <TabsTrigger value="exact" className="gap-2"><Landmark className="h-3.5 w-3.5" /> <span className="hidden sm:inline">Exact</span></TabsTrigger>
              </TabsList>
              
              <div className="mt-4 p-4 border rounded-xl bg-background shadow-sm">
                <TabsContent value="equal" className="mt-0">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                    <Info className="h-3 w-3" /> Each person pays an equal share.
                  </div>
                </TabsContent>
                <TabsContent value="percentage" className="mt-0">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                    <Info className="h-3 w-3" /> Enter the percentage share for each person.
                  </div>
                </TabsContent>
                <TabsContent value="exact" className="mt-0">
                  <div className="flex items-center gap-2 text-xs text-muted-foreground mb-4">
                    <Info className="h-3 w-3" /> Specify the exact rupee amount for each person.
                  </div>
                </TabsContent>

                <SplitSelector
                  type={watch("splitType")}
                  amount={parseFloat(amountValue) || 0}
                  participants={participants}
                  paidByUserId={paidByUserId}
                  onSplitsChange={setSplits}
                />
              </div>
            </Tabs>
          </div>
        </div>
      </div>

      <div className="pt-6 border-t flex items-center justify-between">
        <p className="text-xs text-muted-foreground italic">
          Total: <span className="font-bold text-foreground">{formatINR(parseFloat(amountValue) || 0)}</span>
        </p>
        <Button
          type="submit"
          size="lg"
          className="px-10 font-bold shadow-lg shadow-primary/20"
          disabled={isSubmitting || participants.length <= 1}
        >
          {isSubmitting ? "Saving..." : "Record Expense"}
        </Button>
      </div>
    </form>
  );
}