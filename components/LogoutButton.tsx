"use client";

import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LogoutButton({
  lang,
  label,
}: {
  lang: string;
  label: string;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="btn btn-line-dark"
      onClick={async () => {
        await createClient().auth.signOut();
        router.push(`/${lang}`);
        router.refresh();
      }}
    >
      {label}
    </button>
  );
}
