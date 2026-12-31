interface ProgressBarProps {
  label: string;
  consumed: number;
  target: number;
  unit: string;
  accentColor?: string;
}

export function MacroProgressBar({
  label,
  consumed,
  target,
  unit,
  accentColor = '#1D6F42',
}: ProgressBarProps) {
  const safeTarget = Math.max(1, target);
  const pct = Math.min(100, Math.round((consumed / safeTarget) * 100));
  const over = consumed > safeTarget;

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2 text-sm">
        <span className="font-medium text-[#14221B]">{label}</span>
        <span className="font-mono text-xs tabular-nums text-[#53625A]">
          <strong className="text-[#14221B] font-semibold">{consumed}</strong>
          {' / '}
          {target} {unit} ({pct}%)
        </span>
      </div>
      <div className="h-2 w-full bg-[#ECE9DF] rounded-full overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${pct}%`,
            backgroundColor: over ? '#B45309' : accentColor,
          }}
        />
      </div>
    </div>
  );
}

interface CalorieRingProps {
  consumed: number;
  target: number;
}

export function CalorieRing({ consumed, target }: CalorieRingProps) {
  const safeTarget = Math.max(1, target);
  const ratio = Math.min(1, consumed / safeTarget);
  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ratio);
  const remaining = Math.max(0, safeTarget - consumed);
  const over = consumed > safeTarget;

  return (
    <div className="relative flex items-center justify-center w-40 h-40 shrink-0">
      <svg className="w-40 h-40 -rotate-90" viewBox="0 0 140 140">
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke="#ECE9DF"
          strokeWidth="12"
        />
        <circle
          cx="70"
          cy="70"
          r={radius}
          fill="none"
          stroke={over ? '#B45309' : '#1D6F42'}
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          className="transition-all duration-500"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
        <span className="font-mono text-2xl font-semibold tabular-nums text-[#14221B] leading-none">
          {over ? `+${consumed - safeTarget}` : remaining}
        </span>
        <span className="text-[11px] text-[#53625A] mt-1">
          {over ? 'kcal over' : 'kcal left'}
        </span>
      </div>
    </div>
  );
}

interface HistoryBarChartProps {
  data: Array<{ log_date: string; calories: number; protein_g: number }>;
  calorieTarget: number;
}

export function NutritionHistoryChart({ data, calorieTarget }: HistoryBarChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="py-10 text-center text-sm text-[#53625A] border border-dashed border-[#E6E3D8] rounded-xl bg-[#FAF9F5]">
        Place an eligible order to begin building your daily nutrition chart.
      </div>
    );
  }

  const ordered = [...data].reverse().slice(-7);
  const maxVal = Math.max(calorieTarget, ...ordered.map((d) => d.calories), 500);
  const targetLineBottom = Math.min(95, (calorieTarget / maxVal) * 100);

  return (
    <div className="space-y-3">
      <div className="relative h-44 pt-4 pb-2 flex items-end gap-3 border-b border-[#E6E3D8]">
        <div
          className="absolute left-0 right-0 border-t border-dashed border-[#1D6F42]/50 pointer-events-none flex justify-end"
          style={{ bottom: `${targetLineBottom}%` }}
        >
          <span className="text-[10px] font-mono tabular-nums text-[#1D6F42] bg-white px-1 -translate-y-2">
            Goal {calorieTarget}
          </span>
        </div>
        {ordered.map((day) => {
          const pct = Math.max(4, Math.round((day.calories / maxVal) * 100));
          const shortDate = day.log_date.slice(5);
          return (
            <div
              key={day.log_date}
              className="flex-1 flex flex-col items-center justify-end h-full gap-1.5 group"
            >
              <span className="text-[10px] font-mono tabular-nums text-[#53625A] opacity-80 group-hover:opacity-100">
                {day.calories}
              </span>
              <div
                className="w-full max-w-[44px] rounded-t-md bg-[#1D6F42]/85 group-hover:bg-[#1D6F42] transition-colors"
                style={{ height: `${pct}%` }}
                title={`${day.log_date}: ${day.calories} kcal · ${day.protein_g}g protein`}
              />
              <span className="text-[11px] font-mono tabular-nums text-[#53625A]">
                {shortDate}
              </span>
            </div>
          );
        })}
      </div>
      <div className="flex items-center justify-between text-xs text-[#53625A]">
        <span>Calories logged from eligible non-cancelled orders</span>
        <span className="font-mono tabular-nums">Target: {calorieTarget} kcal/day</span>
      </div>
    </div>
  );
}
