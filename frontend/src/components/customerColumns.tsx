import type { ComponentType, ReactNode, SVGProps } from "react";
import type { CustomerSummary } from "../api/types";
import type { TranslationKey } from "../i18n/translations";
import { BytesCell } from "./BytesCell";
import { CloudIcon, DeviceIcon, ShieldIcon, SmartphoneIcon } from "./icons";
import { MachineBreakdownCell } from "./MachineBreakdownCell";
import { MailboxCoverageCell } from "./MailboxCoverageCell";
import { MarginBadge } from "./MarginBadge";
import { MoneyCell } from "./MoneyCell";

export type CustomerColumnKey =
  | "lines"
  | "cost"
  | "price"
  | "margin"
  | "devices"
  | "mobile"
  | "sentinelone"
  | "backup"
  | "machines"
  | "mailboxes";

export interface CustomerColumn {
  readonly key: CustomerColumnKey;
  readonly labelKey: TranslationKey;
  /** Shown before the label in the table header. */
  readonly icon?: ComponentType<SVGProps<SVGSVGElement>>;
  /** Right-aligned number column (class "num"). */
  readonly numeric: boolean;
  readonly render: (customer: CustomerSummary) => ReactNode;
}

const NO_VALUE = "—";

/** The dashboard's customer fields after the name, in table order: read by the table and by the mobile accordion. */
export const CUSTOMER_COLUMNS: readonly CustomerColumn[] = [
  { key: "lines", labelKey: "dashboard.table.lines", numeric: true, render: (c) => c.line_count },
  { key: "cost", labelKey: "common.totalCost", numeric: true, render: (c) => <MoneyCell value={c.total_cost} /> },
  { key: "price", labelKey: "common.totalPrice", numeric: true, render: (c) => <MoneyCell value={c.total_price} /> },
  {
    key: "margin",
    labelKey: "common.margin",
    numeric: true,
    render: (c) => <MarginBadge margin={c.total_margin} marginPct={c.margin_pct} />,
  },
  { key: "devices", labelKey: "dashboard.table.devices", icon: DeviceIcon, numeric: true, render: (c) => c.device_count ?? NO_VALUE },
  { key: "mobile", labelKey: "common.mobileDevices", icon: SmartphoneIcon, numeric: true, render: (c) => c.mobile_count ?? NO_VALUE },
  { key: "sentinelone", labelKey: "common.sentinelone", icon: ShieldIcon, numeric: true, render: (c) => c.sentinelone_count ?? NO_VALUE },
  {
    key: "backup",
    labelKey: "common.backupUsedTotal",
    icon: CloudIcon,
    numeric: true,
    render: (c) =>
      c.backup_used_bytes !== null ? (
        <>
          <BytesCell value={c.backup_used_bytes} /> / <BytesCell value={c.backup_total_bytes} />
        </>
      ) : (
        NO_VALUE
      ),
  },
  {
    key: "machines",
    labelKey: "dashboard.table.machines",
    numeric: false,
    render: (c) => (
      <MachineBreakdownCell serverCount={c.backup_server_count} workstationCount={c.backup_workstation_count} vmCount={c.backup_vm_count} />
    ),
  },
  { key: "mailboxes", labelKey: "common.mailboxes", numeric: true, render: (c) => <MailboxCoverageCell backedUp={c.backup_mailboxes_count} /> },
];
