import { Button } from "@/components/app/Primitives";
import { Sheet } from "@/components/app/Sheet";

export function ConfirmModal({ open, title, message, confirmLabel = "Supprimer", loading, onConfirm, onCancel }) {
  return (
    <Sheet open={open} onOpenChange={(o) => !o && !loading && onCancel()} title={title} description={message} testId="confirm-dialog">
      <div className="mt-2 flex gap-3">
        <Button testId="confirm-cancel-button" label="Annuler" variant="secondary" onClick={onCancel} className="flex-1" />
        <Button testId="confirm-ok-button" label={confirmLabel} variant="danger" onClick={onConfirm} loading={loading} className="flex-1" />
      </div>
    </Sheet>
  );
}
