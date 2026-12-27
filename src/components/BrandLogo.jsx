import { Link } from 'react-router-dom';

export default function BrandLogo({
  className = '',
  size = 'text-xl',
  iconSize = 'w-8 h-8'
}) {
  return (
    <Link
      to="/"
      aria-label="PDT Study home"
      className={`inline-flex items-center gap-2.5 ${className}`}
    >
      <img
        src="/pdt-study.png"
        alt="PDT Study"
        className={`${iconSize} shrink-0 rounded-lg object-contain`}
      />

      <span className={`${size} tracking-tight text-slate-900`}>
        <span className="font-extrabold">PDT</span> <span className="font-medium">Study</span>
      </span>
    </Link>
  );
}
