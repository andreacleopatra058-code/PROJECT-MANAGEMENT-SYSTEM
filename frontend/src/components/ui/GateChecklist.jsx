import { Link } from 'react-router-dom';
import { Check, X } from 'lucide-react';

export function GateChecklist({ items = [] }) {
  return (
    <ul className="m-0 list-none space-y-3 p-0">
      {items.map((item) => (
        <li
          key={item.label}
          className="flex items-start gap-3 rounded-lg border border-line bg-paper px-4 py-3"
        >
          <span
            className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
              item.passed ? 'bg-brand-green/10 text-brand-green' : 'bg-red-50 text-red-600'
            }`}
          >
            {item.passed ? <Check className="h-4 w-4" /> : <X className="h-4 w-4" />}
          </span>
          <div className="min-w-0">
            {!item.passed && item.linkTo ? (
              <Link to={item.linkTo} className="text-sm font-medium text-maroon hover:underline">
                {item.label}
              </Link>
            ) : (
              <p className="m-0 text-sm font-medium text-ink">{item.label}</p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export default GateChecklist;
