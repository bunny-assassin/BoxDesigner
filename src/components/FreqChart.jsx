'use client';

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from 'recharts';

const LOG_TICKS = [10, 20, 30, 50, 70, 100, 200, 300, 500, 700, 1000];

/**
 * Reusable log-frequency line chart.
 *
 * @param {object[]} data     rows: { freq, <seriesKey>: value, ... }
 * @param {object[]} series   [{ key, label, color, yAxisId? }]
 * @param {object[]} refLines [{ y|x, yAxisId?, label, color, dashed }]
 */
export default function FreqChart({
  data,
  series,
  refLines = [],
  leftLabel = 'dB',
  rightLabel = null,
  height = 440,
  leftDomain = ['auto', 'auto'],
  rightDomain = ['auto', 'auto'],
  logY = false,
}) {
  const xMin = data.length ? data[0].freq : 10;
  const xMax = data.length ? data[data.length - 1].freq : 1000;
  const ticks = LOG_TICKS.filter((t) => t >= xMin * 0.999 && t <= xMax * 1.001);

  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: rightLabel ? 20 : 12, bottom: 8, left: 4 }}>
        <CartesianGrid stroke="#2c2c47" strokeDasharray="3 3" />
        <XAxis
          dataKey="freq"
          scale="log"
          type="number"
          domain={[xMin, xMax]}
          ticks={ticks}
          tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : String(v))}
          stroke="#64748b"
          label={{ value: 'Frequency (Hz)', position: 'insideBottom', offset: -4, fill: '#64748b', fontSize: 11 }}
        />
        <YAxis
          yAxisId="left"
          scale={logY ? 'log' : 'auto'}
          domain={leftDomain}
          allowDataOverflow={false}
          stroke="#64748b"
          width={48}
          label={{ value: leftLabel, angle: -90, position: 'insideLeft', fill: '#64748b', fontSize: 11 }}
        />
        {rightLabel && (
          <YAxis
            yAxisId="right"
            orientation="right"
            domain={rightDomain}
            stroke="#64748b"
            width={48}
            label={{ value: rightLabel, angle: 90, position: 'insideRight', fill: '#64748b', fontSize: 11 }}
          />
        )}
        <Tooltip
          contentStyle={{ background: '#1a1a2e', border: '1px solid #3a3a5a', borderRadius: 8, fontSize: 12 }}
          labelFormatter={(v) => `${Number(v).toFixed(1)} Hz`}
          formatter={(value, name) => [typeof value === 'number' ? value.toFixed(2) : value, name]}
        />
        <Legend wrapperStyle={{ fontSize: 12 }} />
        {refLines.map((r, i) =>
          r.x != null ? (
            <ReferenceLine
              key={`rx-${i}`}
              x={r.x}
              yAxisId={r.yAxisId ?? 'left'}
              stroke={r.color ?? '#f87171'}
              strokeDasharray={r.dashed ? '5 4' : undefined}
              label={{ value: r.label, fill: r.color ?? '#f87171', fontSize: 10, position: 'top' }}
            />
          ) : (
            <ReferenceLine
              key={`ry-${i}`}
              y={r.y}
              yAxisId={r.yAxisId ?? 'left'}
              stroke={r.color ?? '#f87171'}
              strokeDasharray={r.dashed ? '5 4' : undefined}
              label={{ value: r.label, fill: r.color ?? '#f87171', fontSize: 10, position: 'insideTopRight' }}
            />
          )
        )}
        {series.map((s) => (
          <Line
            key={s.key}
            yAxisId={s.yAxisId ?? 'left'}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={s.color}
            strokeWidth={2}
            dot={false}
            isAnimationActive={false}
            connectNulls
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
