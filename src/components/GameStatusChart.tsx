
import { useId } from "react";

// ==========================================
// COMPONENT PROPERTIES
// ==========================================

interface GameStatusChartProps {
  confirmed: number;
  pending: number;
  proposed: number;
  recordedCallouts: number;
}

// ==========================================
// GAME STATUS CHART
// ==========================================

export default function GameStatusChart({
  confirmed,
  pending,
  proposed,
  recordedCallouts
}: GameStatusChartProps) {
  const chartId = useId();

  // ========================================
  // CALCULATE DASHBOARD METRICS
  // ========================================

  const totalGames =
    confirmed + pending + proposed;

  const coveragePercentage =
    totalGames > 0
      ? Math.round(
          (confirmed / totalGames) * 100
        )
      : 0;

  const pendingActions =
    pending + proposed;

  // ========================================
  // CHART DATA
  // ========================================

  const chartData = [
    {
      label: "Confirmed",
      count: confirmed,
      color: "#2b6cb0"
    },
    {
      label: "Pending",
      count: pending,
      color: "#ed8936"
    },
    {
      label: "Proposed",
      count: proposed,
      color: "#a0aec0"
    }
  ];

  // ========================================
  // CHART DIMENSIONS
  // ========================================

  const chartWidth = 360;
  const chartHeight = 210;

  const chartTop = 25;
  const chartBottom = 170;

  const plotHeight =
    chartBottom - chartTop;

  const maxValue = Math.max(
    4,
    Math.ceil(totalGames / 4) * 4
  );

  const tickValues = Array.from(
    { length: 5 },
    (_, index) =>
      (maxValue / 4) * index
  );

  // ========================================
  // COMPONENT INTERFACE
  // ========================================

  return (
    <div className="panel game-status-panel">

      <div className="panel-heading">

        <h2>GAME STATUS OVERVIEW</h2>

      </div>

      <p className="chart-caption">
        Current weekend game assignments
      </p>

      {/* SUMMARY CARDS */}

      <div className="chart-stat-grid">

        {chartData.map(item => (

          <div
            className="chart-stat-card"
            key={item.label}
          >

            <strong
              className="chart-stat-value"
              style={{ color: item.color }}
            >
              {item.count}
            </strong>

            <span className="chart-stat-label">
              {item.label}
            </span>

          </div>

        ))}

      </div>

      {/* RESPONSIVE SVG CHART */}

      <div className="responsive-chart">

        <svg
          viewBox={`0 0 ${chartWidth} ${chartHeight}`}
          role="img"
          aria-labelledby={chartId}
          className="game-status-svg"
          preserveAspectRatio="xMidYMid meet"
        >

          <title id={chartId}>
            {confirmed} confirmed games,
            {" "}
            {pending} pending games,
            {" "}
            {proposed} proposed games.
          </title>

          {/* HORIZONTAL GRID LINES */}

          {tickValues.map(value => {
            const y =
              chartBottom -
              (value / maxValue) * plotHeight;

            return (

              <g key={value}>

                <line
                  x1={32}
                  y1={y}
                  x2={350}
                  y2={y}
                  stroke="#e2e8f0"
                  strokeDasharray="4 4"
                />

                <text
                  x={20}
                  y={y + 4}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#64748b"
                >
                  {value}
                </text>

              </g>

            );
          })}

          {/* GAME STATUS BARS */}

          {chartData.map((item, index) => {
            const barWidth = 46;

            const centerX =
              85 + index * 105;

            const barHeight =
              (item.count / maxValue) *
              plotHeight;

            const barY =
              chartBottom - barHeight;

            return (

              <g key={item.label}>

                {item.count > 0 && (

                  <rect
                    x={centerX - barWidth / 2}
                    y={barY}
                    width={barWidth}
                    height={barHeight}
                    rx={4}
                    fill={item.color}
                    className="game-chart-bar"
                  >

                    <title>
                      {item.label}: {item.count}
                    </title>

                  </rect>

                )}

                {/* NUMERIC VALUE */}

                <text
                  x={centerX}
                  y={barY - 8}
                  textAnchor="middle"
                  fontSize="13"
                  fontWeight="600"
                  fill="#17365d"
                >
                  {item.count}
                </text>

                {/* CATEGORY LABEL */}

                <text
                  x={centerX}
                  y={chartBottom + 22}
                  textAnchor="middle"
                  fontSize="11"
                  fill="#64748b"
                >
                  {item.label}
                </text>

              </g>

            );
          })}

        </svg>

      </div>

      {/* CONFIRMED ASSIGNMENT COVERAGE */}

      <div className="coverage-section">

        <div className="coverage-heading">

          <span>
            Confirmed Assignments
          </span>

          <strong>
            {coveragePercentage}%
          </strong>

        </div>

        <div
          className="coverage-track"
          role="progressbar"
          aria-label="Confirmed assignments"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={coveragePercentage}
        >

          <div
            className="coverage-fill"
            style={{
              width: `${coveragePercentage}%`
            }}
          />

        </div>

        <p className="coverage-description">

          {confirmed} of {totalGames}
          {" "}
          games have confirmed assignments.

        </p>

      </div>

      {/* ADDITIONAL METRICS */}

      <div className="chart-metrics">

        <div className="chart-metric-row">

          <span>Pending Actions</span>

          <strong>
            {pendingActions}
          </strong>

        </div>

        <div className="chart-metric-row">

          <span>Recorded Call-Outs</span>

          <strong>
            {recordedCallouts}
          </strong>

        </div>

      </div>

    </div>
  );
}
