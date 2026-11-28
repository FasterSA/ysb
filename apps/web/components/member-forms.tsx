"use client";
import { useRef } from "react";
import { Flag, X } from "lucide-react";
import { Button } from "@ysb/ui";
import { ActionForm, FSelect, FTextarea, Submit } from "./form";
import { collaborationAction, connectAction } from "@/app/actions/member";
import { submitReport } from "@/app/actions/site";

function Disclosure({ label, children, variant = "outline", icon }: { label: string; children: React.ReactNode; variant?: "outline" | "ghost"; icon?: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button variant={variant} size={variant === "ghost" ? "sm" : "md"} onClick={() => ref.current?.showModal()}>
        {icon}
        {label}
      </Button>
      <dialog ref={ref} aria-label={label} className="m-auto w-[min(94vw,520px)] rounded-[var(--radius-panel)] border border-ink-200 p-0 text-ink-900 shadow-[var(--shadow-pop)] backdrop:bg-ink-950/45 open:animate-[ysb-rise_220ms_var(--ease-out)] backdrop:open:animate-[ysb-fade_200ms_ease-out]" onClick={(e) => e.target === ref.current && ref.current?.close()}>
        <div className="flex items-center justify-between border-b border-ink-100 px-6 py-4">
          <p className="text-[17px] font-semibold">{label}</p>
          <button type="button" className="rounded-lg p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-900" onClick={() => ref.current?.close()} aria-label="Close">
            <X className="size-5" />
          </button>
        </div>
        <div className="p-6">{children}</div>
      </dialog>
    </>
  );
}

export function ConnectForm({ userId, path }: { userId: string; path: string }) {
  return (
    <Disclosure label="Connect">
      <ActionForm action={connectAction} className="space-y-4">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="path" value={path} />
        <FTextarea name="message" label="Add a note (recommended)" hint="Connection requests should include context." maxLength={500} />
        <Submit>Send request</Submit>
      </ActionForm>
    </Disclosure>
  );
}

export function CollaborationForm({ userId, path }: { userId: string; path: string }) {
  return (
    <Disclosure label="Propose collaboration">
      <ActionForm action={collaborationAction} className="space-y-4">
        <input type="hidden" name="userId" value={userId} />
        <input type="hidden" name="path" value={path} />
        <FSelect name="type" label="Type of collaboration" options={["Co-founder", "Partnership", "Knowledge exchange", "Event collaboration"].map((v) => ({ value: v, label: v }))} />
        <FTextarea name="message" label="Message" placeholder="Hi — I'm building… and I think we could…" hint="Be specific about what you're proposing." required />
        <Submit>Send request</Submit>
      </ActionForm>
    </Disclosure>
  );
}

export function ReportForm({ targetType, targetId }: { targetType: string; targetId: string }) {
  return (
    <Disclosure label="Report" variant="ghost" icon={<Flag className="size-4" />}>
      <ActionForm action={submitReport} className="space-y-4">
        <input type="hidden" name="targetType" value={targetType} />
        <input type="hidden" name="targetId" value={targetId} />
        <FSelect name="reason" label="Reason" options={["Impersonation or fake profile", "Harassment or unwanted contact", "Safeguarding concern (minor involved)", "Spam or scam", "Inappropriate content", "Other"].map((v) => ({ value: v, label: v }))} />
        <FTextarea name="details" label="Details (optional)" />
        <p className="text-xs text-ink-500">Safeguarding concerns are escalated immediately. If a child is in immediate danger, contact emergency services (999) first.</p>
        <Submit variant="danger">Submit report</Submit>
      </ActionForm>
    </Disclosure>
  );
}

export { Disclosure };
