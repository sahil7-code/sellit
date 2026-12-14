"use server";

import { createClient } from "@/lib/supabase/server";
import { isReportReason } from "@/lib/reports";

export type ReportResult = { error: string | null };

// Saves a report for a listing. One report per user per item.
export async function reportItem(itemId: string, reason: string): Promise<ReportResult> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Please log in to report a listing." };
  }

  if (!isReportReason(reason)) {
    return { error: "Please choose a reason." };
  }

  const { data: item } = await supabase
    .from("items")
    .select("id, seller_id")
    .eq("id", itemId)
    .maybeSingle();

  if (!item) {
    return { error: "This listing could not be found." };
  }
  if (item.seller_id === user.id) {
    return { error: "You cannot report your own listing." };
  }

  const { error } = await supabase.from("reports").insert({
    item_id: itemId,
    reporter_id: user.id,
    reason,
  });

  if (error) {
    // 23505 = unique violation: this user already reported this item.
    if (error.code === "23505") {
      return { error: "You have already reported this listing." };
    }
    console.error("Could not save report:", error.message);
    return { error: "Could not send the report. Please try again." };
  }

  return { error: null };
}
