'use client';

import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Dot } from 'recharts';
import { TableData } from '@/types';
import { REVIEW_SCHEDULE } from '@/lib/constants';
import { daysSince } from '@/lib/utils';

interface CurveChartProps {
  table: TableData;
}

export default function ForgettingCurveChart({ table }: CurveChartProps) {
  const learned = table.learnedDate ? new Date(table.learnedDate) : new Date();
  const days = table.learnedDate ? daysSince(table.learnedDate) : 0;

  const data = [];
  for (let d = 0; d <= 100; d += 2) {
    const retention = Math.max(5, 100 * Math.pow(0.85, d / 7));
    data.push({ day: d, retention: Math.round(retention) });
  }

  const reviewPoints = table.reviewHistory.map(rh => {
    const d = daysSince(rh);
    const retention = Math.max(5, 100 * Math.pow(0.85, d / 7));
    return { day: d, retention: Math.round(retention), type: 'review' as const };
  });

  const currentRetention = Math.max(5, 100 * Math.pow(0.85, days / 7));

  const nextReviewDay = table.nextReview 
    ? Math.floor((new Date(table.nextReview).getTime() - learned.getTime()) / (1000 * 60 * 60 * 24))
    : null;

  const CustomReviewDot = (props: any) => {
    const { cx, cy, payload } = props;
    const isReview = reviewPoints.some(rp => rp.day === payload.day);
    const isCurrent = payload.day === days;

    if (isCurrent) {
      return <Dot cx={cx} cy={cy} r={6} fill="#3b82f6" stroke="white" strokeWidth={2} />;
    }
    if (isReview) {
      return <Dot cx={cx} cy={cy} r={5} fill="#22c55e" stroke="white" strokeWidth={2} />;
    }
    return null;
  };

  return (
    <div className="w-full h-48 sm:h-56">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 5, right: 10, left: -20, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" opacity={0.5} />
          <XAxis 
            dataKey="day" 
            tick={{ fontSize: 10 }} 
            tickFormatter={(v) => v % 20 === 0 ? `${v}d` : ''}
            stroke="#94a3b8"
          />
          <YAxis 
            tick={{ fontSize: 10 }} 
            domain={[0, 100]} 
            tickFormatter={(v) => `${v}%`}
            stroke="#94a3b8"
          />
          <Tooltip 
            formatter={(value: number) => [`${value}% retention`, 'Retention']}
            labelFormatter={(label) => `Day ${label}`}
            contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}
          />
          <Line 
            type="monotone" 
            dataKey="retention" 
            stroke="#3b82f6" 
            strokeWidth={2} 
            dot={<CustomReviewDot />}
            activeDot={{ r: 6, fill: '#3b82f6' }}
          />
          {nextReviewDay && (
            <ReferenceLine x={nextReviewDay} stroke="#eab308" strokeDasharray="4 4" />
          )}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
