"use client";

import React, { useState, useMemo, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import { api } from "@/convex/_generated/api";
import { useConvexQuery, useConvexMutation } from "@/hooks/use-convex-query";
import { BarLoader } from "react-spinners";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import {
  ArrowLeft,
  Check,
  IndianRupee,
  Smartphone,
  Banknote,
  ReceiptText,
  CheckCircle2,
  Info,
} from "lucide-react";

import { toast } from "sonner";

/* ─────────────────────────────────────────────── */

const UPI_APPS = [
  { name: "Google Pay", scheme: "tez" },
  { name: "PhonePe", scheme: "phonepe" },
  { name: "Paytm", scheme: "paytmmp" },
];

/* ─────────────────────────────────────────────── */

export default function GroupSettlementPage() {
  const params = useParams();
  const router = useRouter();

  const [amount, setAmount] = useState("");
  const [receiverId, setReceiverId] = useState("");
  const [manualUpiId, setManualUpiId] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showOfflineSuccess, setShowOfflineSuccess] = useState(false);
  const [isDesktop, setIsDesktop] = useState(false);

  /* Device detection (client-only, safe) */
  useEffect(() => {
    setIsDesktop(!/Android|iPhone|iPad/i.test(navigator.userAgent));
  }, []);

  /* Data */
  const groupData = useConvexQuery(api.groups.getGroupExpenses, {
    groupId: params?.id,
  });
  const { data: currentUser } = useConvexQuery(api.users.getCurrentUser);
  const createSettlement = useConvexMutation(api.settlements.createSettlement);

  /* Members except self */
  const memberList = useMemo(() => {
    if (!groupData?.members || !currentUser) return [];
    return groupData.members.filter(
      (m) => (m.id || m._id || m.userId).toString() !== currentUser._id.toString()
    );
  }, [groupData, currentUser]);

  const selectedReceiver = useMemo(() => {
    return memberList.find(
      (m) => (m.id || m._id || m.userId).toString() === receiverId
    );
  }, [receiverId, memberList]);

  const myBalances = useMemo(() => {
    if (!groupData?.balances || !currentUser) return null;
    return groupData.balances.find(
      (b) => (b.id || b._id).toString() === currentUser._id.toString()
    );
  }, [groupData, currentUser]);

  /* ───────── UPI handler (mobile only) ───────── */
  const openUPIApp = (scheme: string) => {
    if (isDesktop) {
      toast.info("UPI apps open only on mobile");
      return;
    }

    const vpa = selectedReceiver?.upiId || manualUpiId;
    if (!vpa) return toast.error("UPI ID required");

    const base = `upi://pay?pa=${vpa}&pn=${encodeURIComponent(
      selectedReceiver?.name
    )}&am=${amount}&cu=INR&tn=Splitr Settlement`;

    const url = `${scheme}://pay?${base.split("?")[1]}`;
    window.location.href = url;
  };

  /* ───────── Record offline (works everywhere) ───────── */
  const handleRecordOffline = async () => {
    setIsSubmitting(true);
    try {
      await createSettlement.mutateAsync({
        amount: parseFloat(amount),
        paidByUserId: currentUser._id,
        receivedByUserId: receiverId,
        groupId: params.id,
        date: Date.now(),
        note: `Settled with ${selectedReceiver?.name}`,
      });
      setShowOfflineSuccess(true);
    } catch (err: any) {
      toast.error(err.message || "Failed to record settlement");
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ───────── Loading ───────── */
  if (!groupData || !currentUser) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <BarLoader width={200} />
        <p className="text-xs font-bold text-muted-foreground">Loading...</p>
      </div>
    );
  }

  /* ───────── UI ───────── */
  return (
    <div className="container mx-auto py-10 px-4 max-w-lg">
      <Button variant="ghost" onClick={() => router.back()} className="mb-4">
        <ArrowLeft className="h-4 w-4 mr-2" /> Back
      </Button>

      <Card className="rounded-2xl shadow-xl border-t-8 border-primary">
        <CardHeader>
          <CardTitle className="text-3xl font-black">Settle Up</CardTitle>
          <CardDescription>{groupData.group?.name}</CardDescription>
        </CardHeader>

        <CardContent className="space-y-6">
          {/* Select member */}
          {memberList.map((member) => {
            const mId = (member.id || member._id || member.userId).toString();
            const debt = myBalances?.owes?.find((o) => o.to.toString() === mId);

            return (
              <button
                key={mId}
                onClick={() => {
                  setReceiverId(mId);
                  if (debt) setAmount(debt.amount.toString());
                }}
                className={`w-full flex items-center justify-between p-4 rounded-xl border-2 ${
                  receiverId === mId ? "border-primary bg-primary/5" : "border-muted"
                }`}
              >
                <div className="flex items-center gap-3">
                  <Avatar>
                    <AvatarImage src={member.imageUrl} />
                    <AvatarFallback>{member.name[0]}</AvatarFallback>
                  </Avatar>
                  <div className="text-left">
                    <p className="font-bold">{member.name}</p>
                    {debt && (
                      <p className="text-xs text-red-600">
                        You owe {debt.formattedAmount}
                      </p>
                    )}
                  </div>
                </div>
                {receiverId === mId && <Check />}
              </button>
            );
          })}

          {/* Amount */}
          <div>
            <Label>Amount</Label>
            <div className="relative">
              <IndianRupee className="absolute left-3 top-4" />
              <Input
                type="number"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="pl-10 h-14 text-2xl font-bold"
              />
            </div>
          </div>

          {/* Summary */}
          {receiverId && amount && (
            <div className="p-4 rounded-xl bg-muted/30 border">
              <ReceiptText className="inline h-4 w-4 mr-1" />
              Paying <b>₹{amount}</b> to <b>{selectedReceiver?.name}</b>
            </div>
          )}

          {/* Manual UPI ID if missing */}
          {!selectedReceiver?.upiId && receiverId && (
            <div>
              <Label>Recipient UPI ID</Label>
              <Input
                placeholder="name@bank"
                value={manualUpiId}
                onChange={(e) => setManualUpiId(e.target.value)}
              />
            </div>
          )}

          {/* UPI buttons */}
          <div className="grid grid-cols-3 gap-3">
            {UPI_APPS.map((app) => (
              <Button
                key={app.name}
                variant="outline"
                className="h-16 font-bold"
                onClick={() => openUPIApp(app.scheme)}
                disabled={isDesktop || !amount || !receiverId}
              >
                <Smartphone className="mr-1 h-4 w-4" />
                {app.name}
              </Button>
            ))}
          </div>

          {isDesktop && (
            <p className="text-xs text-center text-muted-foreground">
              UPI apps open only on mobile. Use your phone or record payment after manual transfer.
            </p>
          )}

          {/* Record offline (ALWAYS enabled) */}
          <Button
            variant="outline"
            className="h-14 font-bold"
            onClick={handleRecordOffline}
            disabled={isSubmitting || !amount || !receiverId}
          >
            <Banknote className="mr-2" />
            {isSubmitting ? "Recording..." : "Record as Paid"}
          </Button>
        </CardContent>
      </Card>

      {/* Offline success modal */}
      {showOfflineSuccess && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50">
          <div className="bg-white rounded-2xl p-6 text-center max-w-sm w-full animate-in zoom-in">
            <CheckCircle2 className="h-14 w-14 text-green-600 mx-auto mb-2" />
            <h2 className="text-xl font-black">Settlement Recorded</h2>
            <p className="text-sm text-muted-foreground mb-4">
              ₹{amount} settled with {selectedReceiver?.name}
            </p>
            <Button onClick={() => router.push(`/groups/${params.id}`)}>
              Done
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
