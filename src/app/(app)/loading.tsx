export default function AppLoading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-36 rounded-3xl bg-gradient-to-br from-teal-900/20 to-teal-700/10 border border-teal-200/40" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="h-32 rounded-3xl bg-white/90 border border-slate-200/70" />
        <div className="h-32 rounded-3xl bg-white/90 border border-slate-200/70" />
        <div className="h-32 rounded-3xl bg-white/90 border border-slate-200/70" />
        <div className="h-32 rounded-3xl bg-white/90 border border-slate-200/70" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="h-24 rounded-2xl bg-white/90 border border-slate-200/70" />
        <div className="h-24 rounded-2xl bg-white/90 border border-slate-200/70" />
        <div className="h-24 rounded-2xl bg-white/90 border border-slate-200/70" />
        <div className="h-24 rounded-2xl bg-white/90 border border-slate-200/70" />
        <div className="h-24 rounded-2xl bg-white/90 border border-slate-200/70" />
        <div className="h-24 rounded-2xl bg-white/90 border border-slate-200/70" />
      </div>
      <div className="h-56 rounded-3xl bg-white/90 border border-slate-200/70" />
    </div>
  );
}
