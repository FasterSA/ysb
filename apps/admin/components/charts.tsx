"use client";
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

const ink = "#64748b";
export function GrowthChart({ data }: { data: { month: string; users: number; businesses: number }[] }) {
  return (
    <div className="h-64" role="img" aria-label="New members and startups per month">
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: 16, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="#f1f5f9" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 11, fill: ink }} tickFormatter={(m: string) => m.slice(2)} />
          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: ink }} />
          <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
          <Line type="monotone" dataKey="users" name="New members" stroke="#15803d" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="businesses" name="New startups" stroke="#101828" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
export function HBar({ data, label = "value" }: { data: { label: string; value: number }[]; label?: string }) {
  return (
    <div style={{ height: Math.max(160, data.length * 30) }} role="img" aria-label={label}>
      <ResponsiveContainer>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, left: 8, bottom: 0 }}>
          <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: ink }} />
          <YAxis type="category" dataKey="label" width={130} tick={{ fontSize: 11, fill: ink }} />
          <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
          <Bar dataKey="value" name={label} fill="#15803d" radius={[0, 4, 4, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
