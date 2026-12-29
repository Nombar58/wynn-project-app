import type { ActivityType } from "@prisma/client";

export const KINDS = ["ACTIVITY", "JOB", "MILESTONE", "BILLING", "QUOTE", "ISSUE"] as const;
export type Kind = (typeof KINDS)[number];

export const KIND_LABEL: Record<Kind, string> = {
  ACTIVITY: "กิจกรรม",
  JOB: "กำหนดส่งงาน",
  MILESTONE: "ขั้นตอนงาน",
  BILLING: "วางบิล/รับเงิน",
  QUOTE: "คาดปิดใบเสนอราคา",
  ISSUE: "Action Plan",
};

export const ACTIVITY_LABEL: Record<ActivityType, string> = {
  VISIT: "เข้าพบลูกค้า",
  MEETING: "ประชุม",
  CALL: "โทรติดตาม",
  SITE: "หน้างาน",
  DELIVERY: "ส่งของ",
  OTHER: "อื่นๆ",
};

export type ActivityValues = {
  id?: string;
  ownerId: string;
  title: string;
  type: ActivityType;
  date: string;
  endDate: string;
  startTime: string;
  endTime: string;
  jobId: string;
  customerId: string;
  note: string;
  done: boolean;
};

/** One line on the calendar. Dates are yyyy-mm-dd so it can go to the client as is. */
export type CalendarItem = {
  key: string;
  kind: Kind;
  title: string;
  sub: string;
  date: string;
  endDate: string;
  time: string; // "" = all day
  ownerId: string | null;
  owner: string;
  late: boolean;
  done: boolean;
  href: string | null; // where a due date is edited; null for activities, which open in place
  activity: ActivityValues | null;
};
