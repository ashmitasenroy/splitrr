"use client";

import React, { useState, useMemo } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import { useConvexQuery, useConvexMutation } from "@/hooks/use-convex-query";
import { BarLoader } from "react-spinners";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, Check, IndianRupee, Smartphone, Banknote, Info } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

export default function GroupSettlementPage() {
  const params = useParams();
  const router = useRouter();
  
  const [amount, setAmount] = useState("");
  const [receiverId, setReceiverId] = useState("");
  const [manualUpiId, setManualUpiId] = useState(""); // Fallback if user has no UPI ID stored
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 1. Fetch Group Data
  const groupData = useConvexQuery(api.groups.getGroupExpenses, {
    groupId: params?.id,
  });

  const { data: currentUser } = useConvexQuery(api.users.getCurrentUser);
  const createSettlement = useConvexMutation(api.settlements.createSettlement);

  // 2. Identify the selected receiver details
  const selectedReceiver = useMemo(() => {
    return groupData?.members?.find((m) => m.id === receiverId);
  }, [receiverId, groupData]);

  // 3. UPI Link Generator
  const handleUPIDeepLink = () => {
    const vpa = selectedReceiver?.upiId || manualUpiId;
    if (!vpa) {
      toast.error("Please enter a valid UPI ID for the recipient.");
      return;
    }
    
    // Construct UPI URL: upi://pay?pa=<vpa>&pn=<name>&am=<amount>&cu=INR
    const upiUrl = `upi://pay?pa=${vpa}&pn=${encodeURIComponent(selectedReceiver?.name)}&am=${amount}&cu=INR&tn=${encodeURIComponent(`Settling in ${groupData?.group?.name}`)}`;
    
    // Attempt to open the UPI app
    window.location.href = upiUrl;
    
    toast.info("Opening UPI App...");
  };

  if (!params?.id) return <div className="p-20 text-center">Error: No Group ID found</div>;

  if (groupData === undefined || !currentUser) {
    return (
      <div className="container mx-auto py-24 flex flex-col items-center justify-center gap-4">
        <BarLoader width={200} color="#36d7b7" />
        <p className="text-sm text-muted-foreground">Loading balances...</p>
      </div>
    );
  }

  const myBalances = groupData?.balances?.find(b => b.id === currentUser._id);
  const peopleIOwe = myBalances?.owes || [];

  const handleRecordOffline = async (e) => {
    e.preventDefault();
    if (!receiverId || !amount || parseFloat(amount) <= 0) {
      toast.error("Select a person and enter an amount");
      return;
    }

    setIsSubmitting(true);
    try {
      await createSettlement.mutate({
        amount: parseFloat(amount),
        paidByUserId: currentUser._id,
        receivedByUserId: receiverId,
        groupId: params.id,
        date: Date.now(),
        note: `Settled via Splitr in ${groupData?.group?.name}`,
      });

      toast.success("Settlement recorded successfully!");
      router.push(`/groups/${params.id}`);
    } catch (error) {
      toast.error("Error: " + error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="container mx-auto py-10 px-4 max-w-lg">
      <Button variant="ghost" onClick={() => router.back()} className="mb-4">
        <ArrowLeft className="h-4 w-4 mr-2" /> Back
      </Button>

      <Card className="shadow-2xl border-t-4 border-primary">
        <CardHeader>
          <CardTitle className="text-2xl font-black">Settle Up</CardTitle>
          <CardDescription>Pay back your friends in {groupData?.group?.name}</CardDescription>
        </CardHeader>
        
        <CardContent className="space-y-6">
          {/* STEP 1: SELECT PERSON */}
          <div className="space-y-3">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Select who you paid</Label>
            <div className="grid gap-2">
              {peopleIOwe.map((debt) => {
                const person = groupData.members.find(m => m.id === debt.to);
                return (
                  <button
                    key={debt.to}
                    type="button"
                    onClick={() => {
                      setReceiverId(debt.to);
                      setAmount(debt.amount.toFixed(2));
                    }}
                    className={`flex items-center justify-between p-3 rounded-xl border-2 transition-all ${
                      receiverId === debt.to ? "border-primary bg-primary/5" : "border-muted"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <Avatar className="h-10 w-10">
                        <AvatarImage src={person?.imageUrl} />
                        <AvatarFallback>{person?.name?.charAt(0)}</AvatarFallback>
                      </Avatar>
                      <div className="text-left">
                        <p className="font-bold text-sm">{person?.name}</p>
                        <p className="text-xs text-green-600 font-medium">Owed: {debt.formattedAmount}</p>
                      </div>
                    </div>
                    {receiverId === debt.to && <Check className="h-5 w-5 text-primary" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* STEP 2: AMOUNT */}
          <div className="space-y-3">
            <Label className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Amount to Settle (INR)</Label>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-primary" />
              <Input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-10 h-14 text-2xl font-black focus-visible:ring-primary/20"
              />
            </div>
          </div>

          {/* STEP 3: UPI FALLBACK (If recipient has no UPI ID) */}
          {receiverId && !selectedReceiver?.upiId && (
            <div className="space-y-3 p-4 bg-amber-50 rounded-xl border border-amber-200">
              <Label className="text-[10px] font-bold text-amber-800">Recipient UPI ID (Required for UPI Pay)</Label>
              <Input 
                placeholder="e.g. name@okaxis" 
                value={manualUpiId}
                onChange={(e) => setManualUpiId(e.target.value)}
                className="bg-white"
              />
              <p className="text-[10px] text-amber-700 flex items-center gap-1">
                <Info className="h-3 w-3" /> We don't have {selectedReceiver?.name}'s UPI ID on file.
              </p>
            </div>
          )}

          {/* PAYMENT ACTIONS */}
          <div className="grid gap-3 pt-4">
            <Button 
              size="lg" 
              variant="default" 
              className="h-14 font-bold bg-blue-600 hover:bg-blue-700 text-white"
              onClick={handleUPIDeepLink}
              disabled={!receiverId || !amount}
            >
              <Smartphone className="mr-2 h-5 w-5" />
              Pay with UPI App
            </Button>
            
            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center"><span className="w-full border-t" /></div>
              <div className="relative flex justify-center text-xs uppercase"><span className="bg-background px-2 text-muted-foreground">Or record offline</span></div>
            </div>

            <Button 
              size="lg" 
              variant="outline" 
              className="h-14 font-bold border-2"
              onClick={handleRecordOffline}
              disabled={isSubmitting || !receiverId || !amount}
            >
              <Banknote className="mr-2 h-5 w-5" />
              Record as Cash/Offline
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}