import {
  AlertTriangle,
  Banknote,
  Building2,
  BriefcaseBusiness,
  CalendarDays,
  ChartGantt,
  FileText,
  LayoutDashboard,
  LineChart,
  NotebookText,
  Settings,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon; managementOnly?: boolean };
export type NavGroup = { label: string; items: NavItem[] };

export const NAV: NavGroup[] = [
  { label: "ภาพรวม", items: [{ href: "/", label: "แดชบอร์ด", icon: LayoutDashboard }] },
  {
    label: "งานขาย",
    items: [
      { href: "/jobs", label: "งาน / Orders", icon: BriefcaseBusiness },
      { href: "/quotations", label: "ใบเสนอราคา", icon: FileText },
      { href: "/customers", label: "ลูกค้า", icon: Building2 },
      { href: "/calendar", label: "ปฏิทินงาน", icon: CalendarDays },
      { href: "/timeline", label: "Timeline", icon: ChartGantt },
    ],
  },
  {
    label: "การเงิน",
    items: [
      { href: "/forecast", label: "Forecast", icon: LineChart },
      { href: "/cashflow", label: "Cash Flow", icon: Banknote },
    ],
  },
  {
    label: "ติดตาม",
    items: [
      { href: "/issues", label: "ปัญหา & Action", icon: AlertTriangle },
      { href: "/report", label: "รายงานประชุม", icon: NotebookText },
    ],
  },
  { label: "ระบบ", items: [{ href: "/settings/users", label: "ตั้งค่า", icon: Settings, managementOnly: true }] },
];
