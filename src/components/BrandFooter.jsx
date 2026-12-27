export default function BrandFooter() {
  return (
    <footer className="border-t border-violet-200/70 py-3 text-center">
      <p className="text-[11px] font-medium tracking-wide text-slate-500">
        � {new Date().getFullYear()} PDT Softwares
      </p>
      <p className="mt-0.5 text-[10px] tracking-wide text-slate-400">
        Technology for learning and progress.
      </p>
    </footer>
  );
}
