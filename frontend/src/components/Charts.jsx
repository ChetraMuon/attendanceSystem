import React from 'react';
import Icon from './Icon';

export function StackedBarChart({
  data = [],
  series = ['present', 'late', 'absent'],
  colors = { present: '#0c8442', late: '#f59e0b', absent: '#e2e8f0' },
  height = 220,
  labels = {},
}) {
  const width = 720;
  const chartHeight = 240;
  const padding = { top: 16, right: 8, bottom: 30, left: 34 };
  const plotHeight = chartHeight - padding.top - padding.bottom;
  const plotWidth = width - padding.left - padding.right;
  const maxValue = Math.max(1, ...data.flatMap((item) => series.map((key) => Number(item[key]) || 0)));
  const step = Math.max(1, Math.ceil(maxValue / 4));
  const ticks = Array.from({ length: 5 }, (_, index) => index * step);
  const top = Math.max(...ticks, maxValue);
  const slot = data.length ? plotWidth / data.length : plotWidth;
  const barWidth = Math.min(44, slot * 0.52);

  if (!data.length) {
    return (
      <div className="chart-empty" style={{ height }}>
        <Icon name="bar-chart" size={24} />
        <span>No chart data for this period</span>
      </div>
    );
  }

  return (
    <div className="chart-wrap" style={{ minHeight: height }}>
      <svg
        viewBox={`0 0 ${width} ${chartHeight}`}
        className="bar-chart"
        role="img"
        aria-label="Attendance chart"
        preserveAspectRatio="xMidYMid meet"
      >
        {ticks.map((tick) => {
          const y = padding.top + plotHeight - (tick / top) * plotHeight;
          return (
            <g key={tick}>
              <line x1={padding.left} x2={width - padding.right} y1={y} y2={y} className="bar-chart__grid" />
              <text x={padding.left - 8} y={y + 3} className="bar-chart__axis-label" textAnchor="end">
                {tick}
              </text>
            </g>
          );
        })}

        {data.map((item, index) => {
          const x = padding.left + index * slot + (slot - barWidth) / 2;
          let cursor = padding.top + plotHeight;

          return (
            <g key={`${item.label}-${index}`}>
              {series.map((key) => {
                const value = Number(item[key]) || 0;
                if (!value) return null;
                const segmentHeight = (value / top) * plotHeight;
                cursor -= segmentHeight;
                const label = labels[key] || key;
                return (
                  <rect
                    key={key}
                    x={x}
                    y={cursor}
                    width={barWidth}
                    height={Math.max(1.5, segmentHeight)}
                    rx={key === series[series.length - 1] ? 3 : 0}
                    fill={colors[key] || '#94a3b8'}
                    className="bar-chart__bar"
                  >
                    <title>{`${item.label} · ${label}: ${value}`}</title>
                  </rect>
                );
              })}
              <text
                x={x + barWidth / 2}
                y={chartHeight - 10}
                textAnchor="middle"
                className="bar-chart__x-label"
              >
                {item.label}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="chart-legend">
        {series.map((key) => (
          <span key={key} className="chart-legend__item">
            <span className="chart-legend__swatch" style={{ background: colors[key] || '#94a3b8' }} />
            {labels[key] || key}
          </span>
        ))}
      </div>
    </div>
  );
}

export function DonutChart({ items = [], size = 168, thickness = 12, centerValue, centerLabel, className = '' }) {
  const total = items.reduce((sum, item) => sum + (Number(item.value) || 0), 0);
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className={`donut-chart ${className}`.trim()}>
      <div className="donut-chart__visual" style={{ width: size, height: size }}>
        <svg viewBox="0 0 100 100" role="img" aria-label="Status distribution">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="var(--surface-3)" strokeWidth={thickness} />
          {total > 0 &&
            items.map((item) => {
              const value = Number(item.value) || 0;
              const portion = (value / total) * circumference;
              const dash = `${Math.max(0, portion - 1.5)} ${circumference - Math.max(0, portion - 1.5)}`;
              const dashOffset = -offset;
              offset += portion;
              return (
                <circle
                  key={item.key || item.label}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="none"
                  stroke={item.color || '#0c8442'}
                  strokeWidth={thickness}
                  strokeDasharray={dash}
                  strokeDashoffset={dashOffset}
                  strokeLinecap="round"
                  transform="rotate(-90 50 50)"
                >
                  <title>{`${item.label}: ${value}`}</title>
                </circle>
              );
            })}
        </svg>
        <div className="donut-chart__center">
          <strong>{centerValue ?? total}</strong>
          <span>{centerLabel || 'Total'}</span>
        </div>
      </div>
      <ul className="donut-chart__legend">
        {items.map((item) => (
          <li key={item.key || item.label}>
            <span className="donut-chart__swatch" style={{ background: item.color }} />
            <span className="donut-chart__label">{item.label}</span>
            <strong>{item.value}</strong>
            <span className="donut-chart__percent">
              {total ? `${Math.round(((Number(item.value) || 0) / total) * 100)}%` : '0%'}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ComparisonBars({ items = [], emptyLabel = 'No comparison data available.' }) {
  if (!items.length) {
    return <div className="comparison-empty">{emptyLabel}</div>;
  }

  return (
    <ul className="comparison-bars">
      {items.map((item) => {
        const percent = Math.max(0, Math.min(100, Number(item.percent) || 0));
        return (
          <li key={item.id ?? item.name}>
            <div className="comparison-bars__row">
              <span className="comparison-bars__name">{item.name}</span>
              <span className="comparison-bars__value">
                {item.present ?? 0}/{item.total ?? item.staff ?? 0} · <strong>{percent}%</strong>
              </span>
            </div>
            <div className="progress progress--sm">
              <span className="progress__bar" style={{ width: `${percent}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function ProgressBar({ value = 0, tone = 'blue', label, caption, className = '' }) {
  const percent = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div className={`progress-block ${className}`.trim()}>
      {(label || caption) && (
        <div className="progress-block__meta">
          <span>{label}</span>
          <strong>{caption ?? `${percent}%`}</strong>
        </div>
      )}
      <div className={`progress progress--${tone}`}>
        <span className="progress__bar" style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}
