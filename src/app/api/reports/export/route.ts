import { NextResponse } from "next/server";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { roundMoney, roundQty } from "@/lib/money";

function csvCell(val: unknown): string {
  const s = val === null || val === undefined ? "" : String(val);
  return `"${s.replaceAll('"', '""')}"`;
}

/**
 * Generates a full Excel-compatible CSV covering Transactions, GST, Profit &
 * Stock Difference for the chosen date+time range, AND automatically persists
 * a snapshot record in `export_records`.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      shop_id?: string;
      from?: string;
      to?: string;
    };
    if (!body.shop_id || !body.from || !body.to) {
      return NextResponse.json({ error: "shop_id, from, and to are required" }, { status: 400 });
    }

    const fromIso = new Date(body.from).toISOString();
    const toIso = new Date(body.to).toISOString();

    const supabase = await createServerSupabaseClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { data: membership } = await supabase
      .from("shop_members")
      .select("role")
      .eq("shop_id", body.shop_id)
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();

    if (!membership) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const isOwner = membership.role === "owner";

    const [{ data: bills }, { data: orders }, { data: movements }, { data: products }] =
      await Promise.all([
        supabase
          .from("bills")
          .select("*")
          .eq("shop_id", body.shop_id)
          .gte("billed_at", fromIso)
          .lte("billed_at", toIso)
          .order("billed_at", { ascending: false }),
        supabase
          .from("orders")
          .select("*")
          .eq("shop_id", body.shop_id)
          .gte("created_at", fromIso)
          .lte("created_at", toIso)
          .order("created_at", { ascending: false }),
        supabase
          .from("stock_movements")
          .select("*, product:products(name, unit)")
          .eq("shop_id", body.shop_id)
          .gte("created_at", fromIso)
          .lte("created_at", toIso)
          .order("created_at", { ascending: false }),
        supabase
          .from("products")
          .select("id, name, unit, stock_qty, buy_price, sell_price, gst_rate")
          .eq("shop_id", body.shop_id),
      ]);

    const completedBills = (bills ?? []).filter((b) => b.status === "completed");
    const totalSales = roundMoney(
      completedBills.reduce((s, b) => s + Number(b.total_amount), 0)
    );
    const totalGst = roundMoney(
      completedBills.reduce((s, b) => s + Number(b.gst_total ?? 0), 0)
    );
    const totalCost = roundMoney(
      completedBills.reduce((s, b) => s + Number(b.cost_total ?? 0), 0)
    );
    const totalProfit = roundMoney(
      completedBills.reduce(
        (s, b) =>
          s +
          (b.profit_total !== undefined && b.profit_total !== null
            ? Number(b.profit_total)
            : Number(b.total_amount) - Number(b.gst_total ?? 0) - Number(b.cost_total ?? 0)),
        0
      )
    );

    // Aggregate Stock Difference per product in range
    const stockMap = new Map<
      string,
      {
        name: string;
        unit: string;
        stock_in: number;
        sold: number;
        adjusted: number;
        returned: number;
        net_diff: number;
        closing_stock: number;
      }
    >();

    for (const p of products ?? []) {
      stockMap.set(p.id, {
        name: p.name,
        unit: p.unit,
        stock_in: 0,
        sold: 0,
        adjusted: 0,
        returned: 0,
        net_diff: 0,
        closing_stock: Number(p.stock_qty),
      });
    }

    for (const m of movements ?? []) {
      const entry = stockMap.get(m.product_id);
      if (!entry) continue;
      const qty = Number(m.qty_change);
      entry.net_diff = roundQty(entry.net_diff + qty);
      if (m.movement_type === "stock_in") entry.stock_in = roundQty(entry.stock_in + qty);
      else if (m.movement_type === "sale" || m.movement_type === "online_order")
        entry.sold = roundQty(entry.sold + Math.abs(qty));
      else if (m.movement_type === "adjustment")
        entry.adjusted = roundQty(entry.adjusted + qty);
      else if (m.movement_type === "return" || m.movement_type === "online_order_cancel")
        entry.returned = roundQty(entry.returned + qty);
    }

    const lines: string[] = [];
    lines.push("SECTION: SUMMARY");
    lines.push(
      ["From", "To", "Completed Bills", "QR Orders", "Total Sales (INR)", "Total GST (INR)", isOwner ? "Total Cost (INR)" : "", isOwner ? "Net Profit (INR)" : ""]
        .map(csvCell)
        .join(",")
    );
    lines.push(
      [
        fromIso,
        toIso,
        completedBills.length,
        (orders ?? []).length,
        totalSales,
        totalGst,
        isOwner ? totalCost : "",
        isOwner ? totalProfit : "",
      ]
        .map(csvCell)
        .join(",")
    );
    lines.push("");

    lines.push("SECTION: BILLS");
    lines.push(
      ["Date", "Bill #", "Status", "Payment", "Subtotal", "Discount", "GST", "Total", isOwner ? "Cost" : "", isOwner ? "Profit" : ""]
        .map(csvCell)
        .join(",")
    );
    for (const b of bills ?? []) {
      const profit =
        b.profit_total !== undefined && b.profit_total !== null
          ? Number(b.profit_total)
          : roundMoney(Number(b.total_amount) - Number(b.gst_total ?? 0) - Number(b.cost_total ?? 0));
      lines.push(
        [
          b.billed_at,
          b.bill_number,
          b.status,
          b.payment_method,
          b.subtotal,
          b.discount_amount,
          b.gst_total ?? 0,
          b.total_amount,
          isOwner ? b.cost_total : "",
          isOwner ? profit : "",
        ]
          .map(csvCell)
          .join(",")
      );
    }
    lines.push("");

    lines.push("SECTION: QR ORDERS");
    lines.push(
      ["Date", "Order #", "Customer", "Order Status", "Payment", "Payment Status", "GST", "Total", isOwner ? "Profit" : ""]
        .map(csvCell)
        .join(",")
    );
    for (const o of orders ?? []) {
      lines.push(
        [
          o.created_at,
          o.order_number,
          o.customer_name,
          o.status,
          o.payment_method,
          o.payment_status,
          o.gst_total ?? 0,
          o.total_amount,
          isOwner ? o.profit_total ?? 0 : "",
        ]
          .map(csvCell)
          .join(",")
      );
    }
    lines.push("");

    lines.push("SECTION: STOCK DIFFERENCE");
    lines.push(
      ["Product", "Unit", "Stock In (+)", "Sold (-)", "Returned (+)", "Adjusted (+/-)", "Net Difference", "Current Closing Stock"]
        .map(csvCell)
        .join(",")
    );
    for (const s of stockMap.values()) {
      lines.push(
        [s.name, s.unit, s.stock_in, s.sold, s.returned, s.adjusted, s.net_diff, s.closing_stock]
          .map(csvCell)
          .join(",")
      );
    }

    const filename = `kiranamitra-report-${fromIso.slice(0, 10)}-to-${toIso.slice(0, 10)}.csv`;
    const rowCount = (bills?.length ?? 0) + (orders?.length ?? 0) + stockMap.size;

    const summary = {
      sales: totalSales,
      gst: totalGst,
      cost: isOwner ? totalCost : 0,
      profit: isOwner ? totalProfit : 0,
      bills_count: completedBills.length,
      orders_count: (orders ?? []).length,
      stock_items_tracked: stockMap.size,
      net_stock_units_diff: roundQty(
        Array.from(stockMap.values()).reduce((sum, s) => sum + s.net_diff, 0)
      ),
    };

    // Automatically persist export record in database storage
    await supabase.from("export_records").insert({
      shop_id: body.shop_id,
      report_type: "transactions_profit_stock",
      date_from: fromIso,
      date_to: toIso,
      summary,
      row_count: rowCount,
      csv_filename: filename,
      exported_by: user.id,
    });

    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Export failed" },
      { status: 500 }
    );
  }
}
