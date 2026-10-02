export function StepBar({ current, total }: { current: number; total: number }) {
  return (
    <div className="flex gap-1 mb-6">
      {Array.from({ length: total }, (_, i) => {
        const step = i + 1;
        const cls =
          step < current ? "bg-primary" : step === current ? "bg-decorative" : "bg-border";
        return <div key={step} className={`h-1 flex-1 rounded-full transition-colors ${cls}`} />;
      })}
    </div>
  );
}
