export default function AppLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-20 rounded-3xl bg-white/80 border border-slate-200/70" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="h-28 rounded-2xl bg-white/80 border border-slate-200/70" />
        <div className="h-28 rounded-2xl bg-white/80 border border-slate-200/70" />
        <div className="h-28 rounded-2xl bg-white/80 border border-slate-200/70" />
        <div className="h-28 rounded-2xl bg-white/80 border border-slate-200/70" />
      </div>
      <div className="h-56 rounded-2xl bg-white/80 border border-slate-200/70" />
    </div>
  );
}
