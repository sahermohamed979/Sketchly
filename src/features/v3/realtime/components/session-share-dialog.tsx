"use client";

import { useTranslations } from "next-intl";

import { ClipboardButton } from "@/src/features/v2/components/clipboard";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/src/shared/components/ui/dialog";

interface SessionShareDialogProps {
  open: boolean;
  url: string;
  onClose: () => void;
}

export function SessionShareDialog({
  open,
  url,
  onClose,
}: SessionShareDialogProps): React.JSX.Element {
  // Translation
  const t = useTranslations("main.session");

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col items-center gap-4 overflow-y-auto rounded-2xl p-5 text-center md:max-w-xl">
        <DialogHeader className="items-center gap-3">
          <DialogTitle className="text-xl font-semibold text-primary sm:text-2xl">
            {t("shareSession")}
          </DialogTitle>
          <DialogDescription>{t("invitePeopleToCollaborate")}</DialogDescription>
        </DialogHeader>
        <ClipboardButton link={url} />
      </DialogContent>
    </Dialog>
  );
}
