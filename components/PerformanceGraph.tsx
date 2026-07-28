'use client';

import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Dot } from 'recharts';
import { TestRecord, Grade } from '@/types';

interface PerformanceGraphProps {
  history: TestRecord[];
}

const GRADE_COLOR: Record<Grade, string> = {
  S: '#f472b6',
  A: '#fb923c',
  B: '#a78bfa',
  C: '#38bdf8',
  D: '#34d399',
  E: '#94a3b8',
};

export default function PerformanceGraph({ history }: PerformanceGraphProps) {
  const recent = history.slice(-15);

  if (recent.length === 0) {
    return (
      <div className="rounded-2xl p-6 mb-4 bg-slate-900 border border-slate-800 text-center">
        <div className="text-sm text-slate-400 font-mono">NO TELEMETRY YET</div>
        <div className="text-xs text-slate-500 mt-1">Complete a practice test to start tracking performance</div>
      </div>
    );
  }

  const data = recent.map((r, i) => ({
    idx: i + 1,
    combined: r.combinedScore,
    grade: r.grade,
    accuracy: r.accuracy,
    avgResponseMs: r.avgResponseMs,
  }));

  const CustomDot = (props: any) => {
    const { cx, cy, payload } = props;
    return <Dot cx={cx} cy={cy} r={4} fill={GRADE_COLOR[payload.grade as Grade]} stroke="#0f172a" strokeWidth={1.5} />;
  };

  return (
    <div className="relative rounded-2xl p-5 mb-4 bg-slate-900 border border-slate-800 overflow-hidden">
      <div className="absolute inset-0 opacity-[0.04] bg-[linear-gradient(transparent_23px,#22d3ee_24px),linear-gradient(90deg,transparent_23px,#22d3ee_24px)] bg-[length:24px_24px]" />
      <div className="relative flex items-center justify-between mb-3">
        <div className="text-xs font-mono uppercase tracking-widest text-cyan-400">Performance Trend</div>
        <div className="text-[10px] font-mono text-slate-500">Last {data.length} test{data.length > 1 ? 's' : ''}</div>
      </div>
      <div className="relative w-full h-40">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: -24, bottom: 0 }}>
            <defs>
              <linearGradient id="perfFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#22d3ee" stopOpacity={0.5} />
                <stop offset="100%" stopColor="#22d3ee" stopOpacity={0} />
              </linearGradient>
              <filter id="perfGlow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>
            <CartesianGrid stroke="#1e293b" strokeDasharray="2 4" vertical={false} />
            <XAxis dataKey="idx" tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'monospace' }} stroke="#334155" tickLine={false} />
            <YAxis domain={[0, 100]} tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'monospace' }} stroke="#334155" tickLine={false} width={28} />
            <Tooltip
              contentStyle={{ background: '#0f172a', border: '1px solid #334155', borderRadius: 8, fontSize: 12, fontFamily: 'monospace' }}
              labelStyle={{ color: '#94a3b8' }}
              formatter={(value: number, name: string, props: any) => [`${value} (${props.payload.grade})`, 'Score']}
              labelFormatter={(v) => `Test #${v}`}
            />
            <Area
              type="monotone"
              dataKey="combined"
              stroke="#22d3ee"
              strokeWidth={2}
              fill="url(#perfFill)"
              dot={<CustomDot />}
              activeDot={{ r: 5, fill: '#22d3ee' }}
              style={{ filter: 'url(#perfGlow)' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
