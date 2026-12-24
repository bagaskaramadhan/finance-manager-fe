import { Search, X } from 'lucide-react';

interface SearchbarProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}

export function Searchbar({
  value,
  onChange,
  placeholder = 'Cari transaksi atau kategori...',
  className = '',
}: SearchbarProps) {
  return (
    <div className={`relative flex items-center ${className}`}>
      <Search className="pointer-events-none absolute left-3.5 h-4 w-4 text-outline" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="transition-state h-10 w-full rounded-full border border-outline-variant bg-surface-container-lowest pl-10 pr-9 text-sm text-on-surface placeholder:text-outline focus:border-primary focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="transition-state absolute right-3 rounded-full p-0.5 text-outline hover:bg-surface-container-low hover:text-on-surface"
          aria-label="Hapus pencarian"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
