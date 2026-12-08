import "./StatSparkline.css";

const statChartLines = {
  purple: { path: "M4 43 C17 39 18 28 31 30 S45 39 58 26 S75 17 88 23 S105 34 119 20 S138 10 151 19 S170 28 183 15 S202 8 216 5", x: 216, y: 5 },
  green: { path: "M4 42 C17 39 19 34 32 36 S46 29 59 32 S77 24 90 28 S106 14 120 19 S137 25 151 16 S171 8 185 13 S202 7 216 5", x: 216, y: 5 },
  orange: { path: "M4 40 C17 42 21 34 33 37 S47 25 61 29 S77 34 91 23 S107 20 120 25 S137 31 151 19 S169 11 183 16 S201 8 216 7", x: 216, y: 7 },
  blue: { path: "M4 41 C17 37 20 30 33 35 S48 40 61 27 S78 16 91 23 S107 35 121 24 S138 9 152 16 S170 27 184 14 S202 9 216 11", x: 216, y: 11 }
};

function StatSparkline({ type }) {
  const { path, x, y } = statChartLines[type];

  return (
    <svg className="stat-chart" viewBox="0 0 220 52" preserveAspectRatio="none" aria-hidden="true">
      <path className="stat-chart-area" d={`${path} L216 52 L4 52 Z`} />
      <path className="stat-chart-line" d={path} />
      <circle className="stat-chart-dot" cx={x} cy={y} r="3" />
    </svg>
  );
}

export default StatSparkline;
