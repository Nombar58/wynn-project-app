export const NOTIFICATION_TYPES = [
  "JOB_OVERDUE",
  "JOB_DUE_SOON",
  "BILLING_DUE_SOON",
  "PAYMENT_OVERDUE",
  "QUOTE_PAST_CLOSE",
  "ISSUE_DUE",
  "BELOW_TARGET",
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export const NOTIFICATION_LABEL: Record<string, string> = {
  JOB_OVERDUE: "งานล่าช้า",
  JOB_DUE_SOON: "ใกล้ถึงกำหนดส่ง",
  BILLING_DUE_SOON: "ใกล้ถึงกำหนดวางบิล/รับเงิน",
  PAYMENT_OVERDUE: "รับเงินล่าช้า",
  QUOTE_PAST_CLOSE: "ใบเสนอราคาเลยวันคาดปิด",
  ISSUE_DUE: "Action Plan ถึงกำหนด",
  BELOW_TARGET: "ยอดต่ำกว่าเป้า",
};

export const NOTIFICATION_TONE: Record<string, string> = {
  JOB_OVERDUE: "bg-danger",
  PAYMENT_OVERDUE: "bg-danger",
  BELOW_TARGET: "bg-danger",
  JOB_DUE_SOON: "bg-warning",
  BILLING_DUE_SOON: "bg-warning",
  QUOTE_PAST_CLOSE: "bg-warning",
  ISSUE_DUE: "bg-info",
};
