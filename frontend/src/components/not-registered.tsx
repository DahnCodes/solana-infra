import Link from "next/link";
import { Panel } from "@/components/panel";

/** Shown when the protocol has no Breakglass config on this cluster yet. */
export function NotRegistered({ what }: { what: string }) {
  return (
    <Panel title="No protocol behind the gate yet">
      <p className="text-body text-ink-secondary">
        Register one to see its {what} here.{" "}
        <Link
          href="/register"
          className="text-ink underline underline-offset-4"
        >
          Register a protocol
        </Link>
      </p>
    </Panel>
  );
}
