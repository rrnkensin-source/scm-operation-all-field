import { useMemo } from 'react';
import { Building2, Check, Globe, Lock } from 'lucide-react';
import {
  ALL_WORK_PLACEMENTS_LABEL,
  formatWorkPlacementList,
  isAllPlacementValue,
  normalizeWorkPlacement,
  parseWorkPlacementList,
} from '../models/eiModels';

interface PlacementMultiSelectFieldProps {
  isLocked: boolean;
  lockedValue: string;
  options: string[];
  value: string;
  allowGlobalAllOption?: boolean;
  onChange: (nextValue: string) => void;
  label?: string;
}

export function PlacementMultiSelectField({
  isLocked,
  lockedValue,
  options,
  value,
  allowGlobalAllOption = true,
  onChange,
  label = 'Penempatan Kerja / Field',
}: PlacementMultiSelectFieldProps) {
  const isGlobalAll = useMemo(() => isAllPlacementValue(value), [value]);

  const selectedList = useMemo(() => {
    if (isGlobalAll) return [];
    return parseWorkPlacementList(value).filter((item) => !isAllPlacementValue(item));
  }, [value, isGlobalAll]);

  const cleanOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const addUnique = (raw: string) => {
      const clean = normalizeWorkPlacement(raw);
      if (!clean || isAllPlacementValue(clean)) return;
      const key = clean.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        list.push(clean);
      }
    };
    options.forEach((opt) => {
      parseWorkPlacementList(opt).forEach(addUnique);
    });
    selectedList.forEach(addUnique);
    return list;
  }, [options, selectedList]);

  const toggleOption = (opt: string) => {
    const clean = normalizeWorkPlacement(opt);
    if (!clean) return;
    if (isGlobalAll) {
      onChange(clean);
      return;
    }
    const exists = selectedList.some((p) => p.toLowerCase() === clean.toLowerCase());
    if (exists) {
      const next = selectedList.filter((p) => p.toLowerCase() !== clean.toLowerCase());
      onChange(formatWorkPlacementList(next));
      return;
    }
    onChange(formatWorkPlacementList([...selectedList, clean]));
  };

  if (isLocked) {
    return (
      <div>
        <label className="mb-1 block text-xs font-bold text-[#162742]">
          {label} (Terkunci sesuai Penempatan Anda)
        </label>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#BFD5F8] bg-[#EEF5FF] px-3.5 py-2.5 text-xs font-bold text-[#1554B5]">
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="h-3.5 w-3.5 shrink-0" />
            {lockedValue || '-'}
          </span>
          <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#1554B5]">
            <Lock className="h-3 w-3" />
            Sesuai Penempatan Tim
          </span>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-xs font-bold text-[#162742]">
          <Building2 className="h-3.5 w-3.5 text-[#1554B5]" />
          <span>{label}</span>
          <span className="rounded-md bg-[#EAF2FF] px-2 py-0.5 text-[10px] font-extrabold text-[#1554B5]">
            {isGlobalAll
              ? 'Semua Lokasi'
              : `${selectedList.length}/${cleanOptions.length} Dipilih`}
          </span>
        </label>

        <div className="flex flex-wrap items-center gap-1.5">
          {allowGlobalAllOption && (
            <button
              type="button"
              onClick={() => onChange(ALL_WORK_PLACEMENTS_LABEL)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-bold transition ${
                isGlobalAll
                  ? 'border-[#1554B5] bg-[#1554B5] text-white shadow-xs'
                  : 'border-[#BFD5F8] bg-[#EEF5FF] text-[#1554B5] hover:bg-[#D6E6FF]'
              }`}
            >
              <Globe className="h-3 w-3" />
              Semua Penempatan
            </button>
          )}
          {cleanOptions.length > 0 && (
            <button
              type="button"
              onClick={() => onChange(formatWorkPlacementList(cleanOptions))}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-100"
            >
              Pilih Semua ({cleanOptions.length})
            </button>
          )}
          {(isGlobalAll || selectedList.length > 0) && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-bold text-slate-600 hover:bg-slate-100"
            >
              Kosongkan
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#D5E2F4] bg-[#F8FAFD] p-2.5">
        {cleanOptions.map((wp) => {
          const isSelected =
            !isGlobalAll && selectedList.some((p) => p.toLowerCase() === wp.toLowerCase());
          return (
            <button
              key={wp}
              type="button"
              onClick={() => toggleOption(wp)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                isSelected
                  ? 'border-[#1554B5] bg-[#1554B5] text-white shadow-xs'
                  : 'border-[#D5E2F4] bg-white text-[#526684] hover:border-[#2573E8] hover:bg-[#EAF2FF]'
              }`}
            >
              {isSelected && <Check className="h-3 w-3 shrink-0" />}
              <span>{wp}</span>
            </button>
          );
        })}
      </div>

      {isGlobalAll ? (
        <p className="mt-1.5 text-[11px] font-semibold text-[#1554B5]">
          Terpilih: {ALL_WORK_PLACEMENTS_LABEL} (tampil di seluruh field/penempatan)
        </p>
      ) : selectedList.length > 0 ? (
        <p className="mt-1.5 text-[11px] font-semibold text-[#1554B5]">
          Terpilih ({selectedList.length}): {formatWorkPlacementList(selectedList)}
        </p>
      ) : (
        <p className="mt-1.5 text-[11px] font-semibold text-amber-700">
          Pilih minimal 1 lokasi atau klik &ldquo;Pilih Semua&rdquo; / &ldquo;Semua Penempatan&rdquo;.
        </p>
      )}
    </div>
  );
}
