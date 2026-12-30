import { CanEdit } from "@/components/admin/CanEdit";
import Link from "next/link";
import { OutreachPicker } from "@/components/admin/OutreachPicker";
import { Pager, pageFrom, slice } from "@/components/admin/Pager";
import { GIFT_LABELS, pickOutreach } from "@/lib/admin";
import { requireViewer } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDateCompact, formatNumber } from "@/lib/format";
import { displayPhone } from "@/lib/phone";
import { addGift, setGiftReceived } from "./actions";

export const metadata = { title: "Gifts" };

const SIZE = 50;

const ERRORS: Record<string, string> = {
  category: "Choose what kind of gift it is.",
  amount: "Enter the amount in naira, numbers only.",
  empty: "Describe the gift, or enter an amount.",
};

export default async function GiftsPage({ searchParams }: { searchParams: Promise<{ outreach?: string; error?: string; page?: string }> }) {
  await requireViewer("gifts");
  const params = await searchParams;
  const { outreaches, selected } = await pickOutreach(params.outreach);
  const outreachId = params.outreach === "all" ? undefined : selected?.id;

  const where = outreachId ? { outreachId } : {};
  // Totals cover every gift; the table shows one page of them.
  const [total, receivedCount, cashSum] = await Promise.all([
    db.gift.count({ where }),
    db.gift.count({ where: { ...where, status: "RECEIVED" } }),
    db.gift.aggregate({ where: { ...where, status: "RECEIVED", category: "CASH" }, _sum: { amount: true } }),
  ]);
  const paging = slice(pageFrom(params.page), total, SIZE);
  const gifts = await db.gift.findMany({
    where,
    include: { person: true, outreach: { select: { title: true } } },
    orderBy: [{ status: "asc" }, { createdAt: "desc" }],
    skip: paging.skip,
    take: paging.take,
  });
  const cash = cashSum._sum.amount ?? 0;

  return (
    <>
      <header className="admin-head">
        <div>
          <h1 className="admin-head__title">Gifts</h1>
          <p className="admin-head__sub">
            {total} pledged or given · {receivedCount} received
            {cash > 0 && ` · ₦${formatNumber(cash)} cash noted`}
          </p>
        </div>
        <OutreachPicker outreaches={outreaches} selectedId={outreachId} allowAll />
      </header>

      <p className="notice notice--info">Cash amounts here are for saying thank you. The church’s own finance records remain the record of money received.</p>

      <div className="admin-table__wrap admin-table__wrap--gap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Kind</th>
              <th>Details</th>
              <th>From</th>
              {!outreachId && <th>Outreach</th>}
              <th>Pledged</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {gifts.length === 0 && (
              <tr>
                <td className="admin-table__empty" colSpan={7}>
                  No gifts yet.
                </td>
              </tr>
            )}
            {gifts.map((gift) => (
              <tr key={gift.id}>
                <td className="admin-table__strong">{GIFT_LABELS[gift.category]}</td>
                <td>
                  {gift.amount ? `₦${formatNumber(gift.amount)}` : ""}
                  {gift.description}
                  {gift.quantity && <div className="admin-table__muted">{gift.quantity}</div>}
                  {!gift.amount && !gift.description && !gift.quantity && <span className="admin-table__muted">Not specified</span>}
                </td>
                <td>
                  {gift.person ? (
                    <>
                      <Link href={`/admin/people/${gift.person.id}`}>{gift.person.fullName}</Link>
                      <div className="admin-table__muted">{displayPhone(gift.person.phone)}</div>
                    </>
                  ) : (
                    <span className="admin-table__muted">Recorded at the desk</span>
                  )}
                </td>
                {!outreachId && <td>{gift.outreach?.title ?? <span className="admin-table__muted">Between outreaches</span>}</td>}
                <td>{formatDateCompact(gift.createdAt)}</td>
                <td>{gift.status === "RECEIVED" ? <span className="admin-badge admin-badge--green">Received</span> : <span className="admin-badge admin-badge--amber">Pledged</span>}</td>
                <td>
                  <CanEdit area="gifts">
                    <form action={setGiftReceived}>
                      <input type="hidden" name="giftId" value={gift.id} />
                      <input type="hidden" name="received" value={gift.status === "RECEIVED" ? "0" : "1"} />
                      <button className="admin-button" type="submit">
                        {gift.status === "RECEIVED" ? "Undo" : "Mark received"}
                      </button>
                    </form>
                  </CanEdit>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager path="/admin/gifts" params={params} page={paging.page} total={total} size={SIZE} />

      <CanEdit area="gifts">
        <section className="admin-card">
          <h2 className="admin-card__title">Record a gift brought in</h2>
          <p className="admin-card__hint">For food, clothes or cash that arrived without a pledge. It is saved as received.</p>
          {params.error && <p className="notice">{ERRORS[params.error] ?? "Please check the form."}</p>}
          <form className="admin-form" action={addGift}>
            <input type="hidden" name="outreachId" value={outreachId ?? ""} />
            <div className="field field--half">
              <label className="field__label" htmlFor="category">
                Kind
              </label>
              <select className="field__input" id="category" name="category" required>
                {Object.entries(GIFT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
            <div className="field field--half">
              <label className="field__label" htmlFor="quantity">
                Quantity <span className="field__optional">(food and clothes)</span>
              </label>
              <input className="field__input" id="quantity" name="quantity" type="text" placeholder="For example 3 bags" />
            </div>
            <div className="field">
              <label className="field__label" htmlFor="description">
                What was given, and by whom if known
              </label>
              <input className="field__input" id="description" name="description" type="text" />
            </div>
            <div className="field field--half">
              <label className="field__label" htmlFor="amount">
                Amount in naira <span className="field__optional">(cash only)</span>
              </label>
              <input className="field__input" id="amount" name="amount" type="text" inputMode="numeric" />
            </div>
            <div className="admin-form__actions">
              <button className="admin-button admin-button--primary" type="submit">
                Save gift
              </button>
            </div>
          </form>
        </section>
      </CanEdit>
    </>
  );
}
