import type { Metadata } from "next";
import { notFound } from "next/navigation";
import PushToggle from "@/components/PushToggle";
import MoveOrderToTrashButton from "@/components/MoveOrderToTrashButton";
import { requireAdmin } from "@/lib/admin";
import { dictionary, isLocale } from "@/lib/dictionary";
import { formatPrice, productName, type Product } from "@/lib/products";

export const dynamic = "force-dynamic";

// Lets the owner add the control center to the phone home screen (required for notifications on iPhone).
export const metadata: Metadata = {
  manifest: "/terqa-admin.webmanifest",
  appleWebApp: { capable: true, title: "ترقا" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

type RecentOrder = {
  id: string;
  status: string;
  total: number;
  currency: string;
  created_at: string;
  shipping_name: string;
};

export default async function AdminHome({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  const t = dictionary[lang].admin;
  const { supabase } = await requireAdmin(lang);

  const [
    { data: productData },
    { count: orderCount },
    { count: pendingCount },
    { count: customerCount },
    { data: recentData },
    { count: abandonedCount },
    { count: hiddenCount },
  ] = await Promise.all([
    supabase
      .from("products")
      .select("id, slug, name_ar, name_en, price, currency, stock, image_url, is_active, min_stock, discount_type, discount_value, discount_starts_on, discount_ends_on, free_shipping")
      .order("created_at", { ascending: false }),
    supabase.from("orders").select("id", { count: "exact", head: true }).is("deleted_at", null).not("status", "in", '("delivered","cancelled")'),
    supabase.from("orders").select("id", { count: "exact", head: true }).is("deleted_at", null).in("status", ["pending", "confirmed"]),
    supabase.from("profiles").select("id", { count: "exact", head: true }),
    supabase
      .from("orders")
      .select("id, status, total, currency, created_at, shipping_name")
      .is("deleted_at", null)
      .not("status", "in", '("delivered","cancelled")')
      .order("created_at", { ascending: false })
      .limit(6),
    // نفس شرط صفحة السلات: أقدم من 3 ساعات
    supabase.from("carts").select("user_id", { count: "exact", head: true }).lt("updated_at", new Date(Date.now() - 3 * 3600000).toISOString()),
    supabase.from("hidden_customers").select("user_id", { count: "exact", head: true }),
  ]);

  const products = (productData ?? []) as Product[];
  const recentOrders = (recentData ?? []) as RecentOrder[];
  const inventoryAlerts = products.filter((p) => Number(p.stock) <= Number(p.min_stock ?? 3));
  const outOfStock = inventoryAlerts.filter((p) => Number(p.stock) === 0);
  const statusLabels: Record<string, string> = {
    pending: lang === "ar" ? "طلب جديد" : "New",
    confirmed: lang === "ar" ? "قيد التجهيز" : "Preparing",
    shipped: lang === "ar" ? "تم تسليمه للشحن" : "Handed to carrier",
    in_transit: lang === "ar" ? "قيد التوصيل" : "In transit",
    delivered: lang === "ar" ? "تم التوصيل" : "Delivered",
    cancelled: lang === "ar" ? "ملغي" : "Cancelled",
  };
  const dateLocale = lang === "ar" ? "ar-SY" : "en-US";

  return (
    <main className="admin-wrap admin-dashboard">
      <header className="admin-hero">
        <div>
          <span className="admin-eyebrow">TERQA · CONTROL CENTER</span>
          <h1>{lang === "ar" ? "مركز إدارة ترقا" : "TERQA Control Center"}</h1>
          <p>{lang === "ar" ? "كل تفاصيل متجرك في مكان واحد، بإدارة واضحة وتحكم كامل." : "Your store operations, organized in one place."}</p>
        </div>
        <a className="admin-store-link" href={`/${lang}`}>{lang === "ar" ? "عرض المتجر ↗" : "View storefront ↗"}</a>
      </header>

      <PushToggle lang={lang} />

      {(abandonedCount ?? 0) > 0 && (
        <a className="tq-alert" role="status" href={`/${lang}/admin/carts`}>
          <span aria-hidden="true">🔔</span>
          <strong>{lang === "ar" ? `في ${abandonedCount} سلة متروكة` : `${abandonedCount} abandoned cart(s)`}</strong>
          <small>{lang === "ar" ? "اضغط لتذكّر أصحابها ←" : "Tap to follow up →"}</small>
        </a>
      )}

      <section className="admin-metrics" aria-label={lang === "ar" ? "ملخص المتجر" : "Store overview"}>
        <article className="admin-metric admin-metric-featured">
          <span>{lang === "ar" ? "الطلبات الفعّالة" : "Active orders"}</span>
          <strong>{orderCount ?? 0}</strong>
          <small>{lang === "ar" ? "كل الطلبات المسجلة" : "Orders recorded"}</small>
        </article>
        <article className="admin-metric">
          <span>{lang === "ar" ? "طلبات تحتاج متابعة" : "Needs attention"}</span>
          <strong>{pendingCount ?? 0}</strong>
          <small>{lang === "ar" ? "جديدة أو قيد التجهيز" : "New or preparing"}</small>
        </article>
        <a className="admin-metric" href={`/${lang}/admin/customers`}>
          <span>{lang === "ar" ? "العملاء المسجلون" : "Registered customers"}</span>
          <strong>{(customerCount ?? 0) - (hiddenCount ?? 0)}</strong>
          <small>{lang === "ar" ? "اضغط لعرضهم ←" : "View all →"}</small>
        </a>
        <article className="admin-metric">
          <span>{lang === "ar" ? "المنتجات" : "Products"}</span>
          <strong>{products.length}</strong>
          <small>{lang === "ar" ? "منتجات في الكتالوج" : "Catalog items"}</small>
        </article>
      </section>

      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">{lang === "ar" ? "إدارة العمليات" : "OPERATIONS"}</span>
            <h2>{lang === "ar" ? "ماذا تريد أن تدير اليوم؟" : "Where would you like to go?"}</h2>
          </div>
        </div>
        <nav className="admin-modules">
          <a className="admin-module admin-module-primary" href={`/${lang}/admin/orders`}>
            <span className="admin-module-icon">↗</span>
            <span><strong>{lang === "ar" ? "الطلبات" : "Orders"}</strong><small>{lang === "ar" ? "متابعة الطلبات والعملاء وحالات الدفع والشحن" : "Orders, customers, payment and shipping status"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/orders/archive`}>
            <span className="admin-module-icon">▤</span>
            <span><strong>{lang === "ar" ? "أرشيف الطلبات" : "Order archive"}</strong><small>{lang === "ar" ? "الطلبات التي تم تسليمها أو إلغاؤها ومراجعتها عند الحاجة" : "Review delivered and cancelled orders"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/products/new`}>
            <span className="admin-module-icon">＋</span>
            <span><strong>{lang === "ar" ? "المنتجات" : "Products"}</strong><small>{lang === "ar" ? "إضافة المنتجات وتحديث الكتالوج" : "Add products and update the catalog"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/customers`}>
            <span className="admin-module-icon">☺</span>
            <span><strong>{lang === "ar" ? "العملاء" : "Customers"}</strong><small>{lang === "ar" ? "الحسابات المسجلة وأرقامها" : "Registered accounts"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/subscribers`}>
            <span className="admin-module-icon">✉</span>
            <span><strong>{lang === "ar" ? "مشتركين النشرة" : "Subscribers"}</strong><small>{lang === "ar" ? "إيميلات المشتركين" : "Newsletter emails"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/stats`}>
            <span className="admin-module-icon">▥</span>
            <span><strong>{lang === "ar" ? "الإحصائيات" : "Statistics"}</strong><small>{lang === "ar" ? "المبيعات والطلبات والأكثر مبيعاً" : "Sales, orders and best sellers"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/inventory`}>
            <span className="admin-module-icon">▦</span>
            <span><strong>{lang === "ar" ? "المخزون" : "Inventory"}</strong><small>{lang === "ar" ? "الكميات وحركة البيع" : "Stock levels and sales"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/carts`}>
            <span className="admin-module-icon">🛒</span>
            {(abandonedCount ?? 0) > 0 && <em className="tq-badge">{abandonedCount}</em>}
            <span><strong>{lang === "ar" ? "السلات المتروكة" : "Abandoned carts"}</strong><small>{lang === "ar" ? "ذكّر الزبون على واتساب" : "Follow up on WhatsApp"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/coupons`}>
            <span className="admin-module-icon">✂</span>
            <span><strong>{lang === "ar" ? "الكوبونات" : "Coupons"}</strong><small>{lang === "ar" ? "أكواد الخصم وخصم أول طلب" : "Codes and first-order discount"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/offers`}>
            <span className="admin-module-icon">%</span>
            <span><strong>{lang === "ar" ? "العروض والخصومات" : "Offers"}</strong><small>{lang === "ar" ? "عروض اليوم وخصومات لفترة محدودة" : "Daily deals and limited-time discounts"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/shipping`}>
            <span className="admin-module-icon">⌁</span>
            <span><strong>{lang === "ar" ? "شركات الشحن" : "Shipping partners"}</strong><small>{lang === "ar" ? "إدارة شركات الشحن وبيانات التتبع" : "Manage carriers and tracking details"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/team`}>
            <span className="admin-module-icon">♙</span>
            <span><strong>{lang === "ar" ? "إدارة الفريق" : "Team management"}</strong><small>{lang === "ar" ? "إضافة الموظفين والتحكم بصلاحياتهم" : "Add staff and control their access"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module admin-module-primary" href={`/${lang}/admin/settings#reward-campaign-settings`}>
            <span className="admin-module-icon">✦</span>
            <span><strong>{lang === "ar" ? "إعلانات الهدايا" : "Gift campaigns"}</strong><small>{lang === "ar" ? "حدد الهدية والنقاط ومدة الإعلان وتحكم بنشره" : "Set the gift, points threshold, dates and visibility"}</small></span>
            <b>←</b>
          </a>
          <a className="admin-module" href={`/${lang}/admin/settings`}>
            <span className="admin-module-icon">⚙</span>
            <span><strong>{lang === "ar" ? "إعدادات المتجر" : "Store settings"}</strong><small>{lang === "ar" ? "إعدادات الدفع والتواصل والتحكم" : "Payments, contact and store preferences"}</small></span>
            <b>←</b>
          </a>
        </nav>
      </section>

      <section className="admin-section admin-recent">
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">{lang === "ar" ? "آخر النشاطات" : "LATEST ACTIVITY"}</span>
            <h2>{lang === "ar" ? "أحدث الطلبات" : "Recent orders"}</h2>
          </div>
          <a className="admin-text-link" href={`/${lang}/admin/orders`}>{lang === "ar" ? "عرض كل الطلبات ←" : "View all orders →"}</a>
          <a className="admin-text-link" href={`/${lang}/admin/orders/trash`}>{lang === "ar" ? "🗑 المحذوفات" : "🗑 Deleted"}</a>
        </div>
        {recentOrders.length === 0 ? (
          <p className="admin-empty">{lang === "ar" ? "لا توجد طلبات حتى الآن." : "No orders yet."}</p>
        ) : (
          <div className="admin-recent-list">
            {recentOrders.map((order) => (
              <div className="tq-recent" key={order.id}>
                <a className="admin-recent-row" href={`/${lang}/admin/orders`}>
                  <span className="admin-order-ref">#{order.id.slice(0, 8)}</span>
                  <span className="admin-recent-customer">{order.shipping_name}</span>
                  <span className="admin-order-status">{statusLabels[order.status] ?? order.status}</span>
                  <strong>{formatPrice(Number(order.total), order.currency, lang)}</strong>
                  <time dateTime={order.created_at}>{new Intl.DateTimeFormat(dateLocale, { dateStyle: "medium" }).format(new Date(order.created_at))}</time>
                </a>
                <MoveOrderToTrashButton orderId={order.id} lang={lang} />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="admin-section admin-inventory-alerts">
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">{lang === "ar" ? "مراقبة المخزون" : "INVENTORY WATCH"}</span>
            <h2>{lang === "ar" ? "المنتجات التي تحتاج متابعة" : "Products needing attention"}</h2>
          </div>
          <span className="admin-order-status">{outOfStock.length} {lang === "ar" ? "نفد مخزونها" : "out of stock"}</span>
        </div>
        {inventoryAlerts.length === 0 ? (
          <p className="admin-empty">{lang === "ar" ? "كل المنتجات فوق حد التنبيه المحدد." : "All products are above their alert thresholds."}</p>
        ) : (
          <ul className="admin-list">
            {inventoryAlerts.map((p) => (
              <li key={p.id}>
                <div className="admin-item">
                  <strong>{productName(p, lang)}</strong>
                  <span>{Number(p.stock) === 0 ? (lang === "ar" ? "نفد المخزون" : "Out of stock") : (lang === "ar" ? "مخزون منخفض" : "Low stock")} · {lang === "ar" ? "المتوفر" : "Available"}: {p.stock} · {lang === "ar" ? "حد التنبيه" : "Alert at"}: {p.min_stock ?? 3}</span>
                </div>
                <a className="btn btn-line-dark" href={"/" + lang + "/admin/products/" + p.id}>{lang === "ar" ? "تعديل الكمية" : "Update stock"}</a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-section">
        <div className="admin-section-heading">
          <div>
            <span className="admin-eyebrow">{lang === "ar" ? "كتالوج المتجر" : "STORE CATALOG"}</span>
            <h2>{t.products}</h2>
          </div>
          <a className="btn btn-gold" href={`/${lang}/admin/products/new`}>{t.addProduct}</a>
        </div>
        {products.length === 0 ? (
          <p className="admin-empty">{t.empty}</p>
        ) : (
          <ul className="admin-list">
            {products.slice(0, 5).map((p) => (
              <li key={p.id}>
                {p.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="admin-thumb" src={p.image_url} alt="" />
                ) : (
                  <span className="admin-thumb admin-thumb-empty" aria-hidden="true" />
                )}
                <div className="admin-item">
                  <strong>{productName(p, lang)}</strong>
                  <span>{formatPrice(Number(p.price), p.currency, lang)} · {t.stock}: {p.stock} · {p.is_active ? t.visible : t.hidden}</span>
                </div>
                <a className="btn btn-line-dark" href={`/${lang}/admin/products/${p.id}`}>{t.edit}</a>
              </li>
            ))}
          </ul>
        )}
      </section>
      <p className="auth-switch"><a href={`/${lang}/account`}>{dictionary[lang].auth.accountTitle}</a></p>
    </main>
  );
}
