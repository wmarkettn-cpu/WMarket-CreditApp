import * as DialogPrimitive from "@radix-ui/react-dialog";

/** Centered dialog on desktop, bottom sheet on phones (mirrors the mobile sheets). */
export function Sheet({ open, onOpenChange, title, description, children, testId }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay data-testid={`${testId}-backdrop`} className="wm-fade fixed inset-0 z-50 bg-black/40" />
        <DialogPrimitive.Content
          data-testid={testId}
          className="wm-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[90vh] flex-col gap-3 overflow-y-auto rounded-t-[20px] bg-white p-6 pt-3 shadow-xl outline-none sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:w-full sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-[20px] sm:pt-6"
        >
          <div className="mx-auto mb-2 h-[5px] w-10 rounded-full bg-[#C7C7CC] sm:hidden" />
          <DialogPrimitive.Title data-testid={`${testId}-title`} className="text-xl font-extrabold text-[#1C1C1E]">
            {title}
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="text-[15px] leading-[22px] text-[#3A3A3C]">{description}</DialogPrimitive.Description>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
