"use client";

import { useState, useEffect } from "react"; // Added for mount check
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";

// Helper for INR formatting
const formatINR = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0, // Summary boxes look cleaner without paise
  }).format(amount);
};

export function ExpenseSummary({ monthlySpending, totalSpent }) {
  // Fix for Recharts width/height -1 warning
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Format monthly data for chart
  const monthNames = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun", 
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];

  const chartData =
    monthlySpending?.map((item) => {
      const date = new Date(item.month);
      return {
        name: monthNames[date.getMonth()],
        amount: item.total,
      };
    }) || [];

  const currentYear = new Date().getFullYear();
  const currentMonthIndex = new Date().getMonth();

  // Handle the object structure { amount, formattedAmount } from backend
  const displayTotalYear = typeof totalSpent === 'object' 
    ? totalSpent.formattedAmount 
    : formatINR(totalSpent || 0);

  // Find current month's total from the monthlySpending array
  const currentMonthTotal = monthlySpending?.[currentMonthIndex]?.total || 0;

  return (
    <Card className="shadow-md">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg font-bold text-muted-foreground uppercase tracking-wider">
          Spending Insights
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-primary/5 border border-primary/10 rounded-xl p-4 transition-all hover:bg-primary/10">
            <p className="text-xs font-semibold text-primary uppercase">This Month</p>
            <h3 className="text-2xl font-bold mt-1 text-foreground">
              {formatINR(currentMonthTotal)}
            </h3>
          </div>
          <div className="bg-muted/50 border border-border rounded-xl p-4 transition-all hover:bg-muted">
            <p className="text-xs font-semibold text-muted-foreground uppercase">Yearly Total</p>
            <h3 className="text-2xl font-bold mt-1 text-foreground">
              {displayTotalYear}
            </h3>
          </div>
        </div>

        <div className="h-64 w-full">
          {mounted ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
                <XAxis 
                  dataKey="name" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 12, fill: '#888' }}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fontSize: 10, fill: '#888' }}
                  tickFormatter={(value) => `₹${value >= 1000 ? (value/1000).toFixed(0) + 'k' : value}`}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(54, 215, 183, 0.1)' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                  formatter={(value) => [new Intl.NumberFormat("en-IN", {
                    style: "currency",
                    currency: "INR",
                  }).format(value), "Spent"]}
                  labelFormatter={(label) => `${label} ${currentYear}`}
                />
                <Bar 
                  dataKey="amount" 
                  fill="#36d7b7" 
                  radius={[6, 6, 0, 0]} 
                  barSize={30}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            /* Skeleton state to prevent layout shift while mounting */
            <div className="h-full w-full bg-muted/10 animate-pulse rounded-lg flex items-center justify-center text-xs text-muted-foreground">
              Loading Chart...
            </div>
          )}
        </div>

        <div className="flex items-center justify-center gap-2 mt-4">
          <span className="h-2 w-2 rounded-full bg-primary" />
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Monthly personal share for {currentYear}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}