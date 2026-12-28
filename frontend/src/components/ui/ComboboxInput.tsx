import {
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';
import { useClickOutside } from '../../hooks/useClickOutside';
import { cn } from '../../utils/cn';
import { Icon } from './Icons';

interface ComboboxInputProps {
  id: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
  disabled?: boolean;
  invalid?: boolean;
  className?: string;
  label: string;
}

export default function ComboboxInput({
  id,
  value,
  options,
  onChange,
  placeholder,
  maxLength,
  disabled = false,
  invalid = false,
  className,
  label,
}: ComboboxInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [openUp, setOpenUp] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const rootRef = useClickOutside<HTMLDivElement>(close, open);
  const listboxId = `${id}-options`;
  const filteredOptions = options.filter((option) =>
    option.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()),
  );

  useLayoutEffect(() => {
    if (!open) return;

    const updatePlacement = () => {
      const rect = rootRef.current?.getBoundingClientRect();
      if (!rect) return;
      const popupHeight = Math.min(
        filteredOptions.length * 40 + 16,
        Math.min(320, window.innerHeight * 0.6),
      );
      const spaceBelow = window.innerHeight - rect.bottom - 8;
      const spaceAbove = rect.top - 8;
      setOpenUp(spaceBelow < popupHeight && spaceAbove > spaceBelow);
    };

    updatePlacement();
    window.addEventListener('resize', updatePlacement);
    window.addEventListener('scroll', updatePlacement, true);
    return () => {
      window.removeEventListener('resize', updatePlacement);
      window.removeEventListener('scroll', updatePlacement, true);
    };
  }, [open, filteredOptions.length, rootRef]);

  const choose = (option: string) => {
    onChange(option);
    setQuery(option);
    setOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const direction = event.key === 'ArrowDown' ? 1 : -1;
      if (!open) {
        setQuery('');
        setActiveIndex(
          options.findIndex((option) => option === value) >= 0
            ? options.findIndex((option) => option === value)
            : direction > 0
              ? 0
              : options.length - 1,
        );
        setOpen(true);
      } else if (filteredOptions.length > 0) {
        setActiveIndex((current) =>
          (current + direction + filteredOptions.length) %
          filteredOptions.length,
        );
      }
      return;
    }

    if (event.key === 'Escape' && open) {
      event.preventDefault();
      setOpen(false);
      return;
    }

    if (event.key === 'Home' && open && filteredOptions.length > 0) {
      event.preventDefault();
      setActiveIndex(0);
      return;
    }

    if (event.key === 'End' && open && filteredOptions.length > 0) {
      event.preventDefault();
      setActiveIndex(filteredOptions.length - 1);
      return;
    }

    if (event.key === 'Enter' && open) {
      event.preventDefault();
      const option = filteredOptions[activeIndex];
      if (option) choose(option);
      else setOpen(false);
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      close();
    }
  };

  const toggleOptions = () => {
    if (open) {
      close();
      return;
    }
    setQuery('');
    const currentIndex = options.findIndex((option) => option === value);
    setActiveIndex(currentIndex >= 0 ? currentIndex : 0);
    setOpen(true);
    inputRef.current?.focus();
  };

  return (
    <div ref={rootRef} className="relative" onBlur={handleBlur}>
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-activedescendant={
          open && filteredOptions.length > 0
            ? `${id}-option-${activeIndex}`
            : undefined
        }
        aria-invalid={invalid || undefined}
        autoComplete="off"
        maxLength={maxLength}
        disabled={disabled}
        value={value}
        onFocus={() => {
          setQuery('');
          const currentIndex = options.findIndex(
            (option) => option === value,
          );
          setActiveIndex(currentIndex >= 0 ? currentIndex : 0);
          setOpen(true);
        }}
        onChange={(event) => {
          onChange(event.target.value);
          setQuery(event.target.value);
          setActiveIndex(0);
          setOpen(true);
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={cn(className, 'pr-10')}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-label={`${open ? 'Sembunyikan' : 'Tampilkan'} pilihan ${label}`}
        aria-expanded={open}
        disabled={disabled}
        onClick={toggleOptions}
        className="absolute right-1 top-1/2 flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0A84FF] disabled:cursor-not-allowed disabled:opacity-60"
      >
        <Icon
          name="chevron"
          className={cn('h-4 w-4 transition-transform', open && 'rotate-180')}
        />
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-label={`Pilihan ${label}`}
          className={cn(
            'sb-rise absolute inset-x-0 z-30 max-h-[min(20rem,60vh)] overflow-y-auto rounded-lg border-2 border-slate-900 bg-white p-1 shadow-[3px_3px_0px_#0f172a]',
            openUp
              ? 'bottom-[calc(100%+4px)]'
              : 'top-[calc(100%+4px)]',
          )}
        >
          {filteredOptions.length > 0 ? (
            filteredOptions.map((option, index) => {
              const selected = value === option;
              const active = activeIndex === index;
              return (
                <li
                  key={option}
                  id={`${id}-option-${index}`}
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                  className={cn(
                    'flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-sm font-semibold text-slate-900 transition-colors',
                    active ? 'bg-[#FFF7CC]' : 'hover:bg-slate-50',
                  )}
                >
                  <span>{option}</span>
                  {selected && (
                    <Icon
                      name="check"
                      className="h-4 w-4 shrink-0 text-[#0A84FF]"
                    />
                  )}
                </li>
              );
            })
          ) : (
            <li className="px-3 py-2 text-xs text-slate-600">
              Tidak ada pilihan yang cocok. Nilai khusus tetap bisa digunakan.
            </li>
          )}
        </ul>
      )}
    </div>
  );
}
