import { useState, type ReactElement } from "react";
import { Link } from "react-router-dom";
import type { CustomerSummary } from "../api/types";
import { useLanguage } from "../i18n/LanguageContext";
import { CUSTOMER_COLUMNS } from "./customerColumns";
import { nextOpenId } from "./accordionState";
import { MarginBadge } from "./MarginBadge";

// The margin is already on the row, so the panel shows the other fields.
const PANEL_COLUMNS = CUSTOMER_COLUMNS.filter((column) => column.key !== "margin");

/** The dashboard's customers on a small screen: a list whose rows open, one at a time, onto their other fields. */
export function CustomerAccordion({
  customers,
  emptyText,
}: {
  readonly customers: readonly CustomerSummary[];
  readonly emptyText: string;
}): ReactElement {
  const { t } = useLanguage();
  const [openId, setOpenId] = useState<number | null>(null);

  if (customers.length === 0) {
    return <p className="customer-accordion empty-row">{emptyText}</p>;
  }

  return (
    <ul className="customer-accordion">
      {customers.map((c) => {
        const isOpen = openId === c.id;
        const panelId = `customer-panel-${c.id}`;
        return (
          <li key={c.id} className={`customer-accordion-item${isOpen ? " is-open" : ""}`}>
            <button
              type="button"
              className="customer-accordion-row"
              aria-expanded={isOpen}
              aria-controls={panelId}
              onClick={() => setOpenId(nextOpenId(openId, c.id))}
            >
              <span className="customer-accordion-name">{c.name}</span>
              <MarginBadge margin={c.total_margin} marginPct={c.margin_pct} />
            </button>
            <div id={panelId} className="customer-accordion-panel">
              <div className="customer-accordion-panel-inner">
                <dl className="customer-accordion-fields">
                  {PANEL_COLUMNS.map((column) => (
                    <div key={column.key}>
                      <dt>{t(column.labelKey)}</dt>
                      <dd>{column.render(c)}</dd>
                    </div>
                  ))}
                </dl>
                <Link className="customer-accordion-detail" to={`/customers/${c.id}`}>
                  {t("dashboard.table.openDetail")}
                </Link>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
