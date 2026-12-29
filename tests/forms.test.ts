import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { IssueSchema } from "@/lib/issues/service";
import { JobSchema } from "@/lib/jobs/service";
import { QuoteSchema } from "@/lib/quotations/service";

// Sale engineers get no owner field, so the key is missing from what their forms send.
describe("forms submitted without an owner field", () => {
  it.each([
    ["job", JobSchema],
    ["quotation", QuoteSchema],
    ["issue", IssueSchema],
  ])("%s accepts a missing ownerId", (_, schema) => {
    const paths = schema.safeParse({}).error?.issues.map((i) => i.path[0]) ?? [];
    expect(paths).not.toContain("ownerId");
  });
});
