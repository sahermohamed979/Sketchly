import { Copy } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { useTranslations } from "next-intl";

import { Button } from "@/src/shared/components/ui/button";
import { Input } from "@/src/shared/components/ui/input";
import { Label } from "@/src/shared/components/ui/label";
import { toast } from "@/src/shared/components/ui/sonner";

export function ClipboardButton({
  link,
}: {
  link: string;
}): React.JSX.Element {
  // Translation
  const t = useTranslations("main.session");

  // Clipboard
  const handleCopy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(link);
      toast.success(t("linkCopied"));
    } catch {
      toast.error(t("failedToCopy"));
    }
  };

  return (
    <div className="w-full max-w-122.5 space-y-2">
      <Label htmlFor="link" className="text-sm font-medium">
        {t("Link")}
      </Label>

      <div className="flex gap-3">
        <Input
          id="link"
          dir="ltr"
          value={link}
          readOnly
          onClick={(event) => event.currentTarget.select()}
          className="h-12 min-w-0 flex-1"
        />

        <Button onClick={handleCopy} className="h-12 px-3 sm:px-6">
          <Copy className="size-4" />
          {t("Copylink")}
        </Button>
      </div>
      <figure className="mt-5 flex flex-col items-center gap-2">
        <QRCodeSVG
          value={link}
          level="M"
          size={208}
          marginSize={4}
          role="img"
          aria-label={t("scanLink")}
          className="max-w-full rounded-xl"
        />
        <figcaption className="text-sm text-muted-foreground">{t("scanLink")}</figcaption>
      </figure>
    </div>
  );
}
