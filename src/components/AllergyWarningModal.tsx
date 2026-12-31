import { AlertTriangle, X } from 'lucide-react';
import type { FoodItem } from '../types.ts';

interface AllergyWarningModalProps {
  food: FoodItem;
  conflicts: string[];
  onCancel: () => void;
  onConfirm: () => void;
}

export function AllergyWarningModal({
  food,
  conflicts,
  onCancel,
  onConfirm,
}: AllergyWarningModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="allergy-modal-title"
    >
      <div className="bg-white border border-[#E6E3D8] rounded-xl max-w-md w-full p-6 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 text-[#B91C1C]">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <h3 id="allergy-modal-title" className="font-display text-lg font-semibold text-[#14221B]">
              Allergen warning
            </h3>
          </div>
          <button
            onClick={onCancel}
            className="p-1 text-[#53625A] hover:text-[#14221B] cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#14221B] leading-relaxed">
          <strong>{food.name}</strong> contains ingredients matching your saved allergy preferences:{' '}
          <strong className="text-[#B91C1C]">{conflicts.join(', ')}</strong>.
        </p>
        <p className="text-xs text-[#53625A] leading-relaxed">
          SmartBite displays this alert so you can review ingredients before ordering. If you have a severe allergy, please choose an allergen-free meal instead.
        </p>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            onClick={onCancel}
            className="px-4 py-2 text-sm font-medium text-[#14221B] bg-[#F2F0E8] hover:bg-[#E6E3D8] rounded-lg cursor-pointer"
          >
            Choose another meal
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-2 text-sm font-medium text-white bg-[#B91C1C] hover:bg-[#991B1B] rounded-lg cursor-pointer"
          >
            Add anyway
          </button>
        </div>
      </div>
    </div>
  );
}
