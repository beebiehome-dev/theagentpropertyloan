import { describe, expect, it } from "vitest";
import { assessHomeLoan, DOWN_PAYMENT_UNAVAILABLE_DSR, type AssessmentInput } from "./calc";
import { dsrBreakdownLines } from "./guidance";
import { buildLineSummary } from "./summary";

const zeroHeadroomInput: AssessmentInput = {
  primary: {
    monthlyIncome: 25_000,
    occupation: "employee",
    age: 27,
    existingMonthlyDebt: 10_000,
  },
  coBorrower: null,
  homeOrder: "first",
  targetHousePrice: 2_800_000,
  loanTermYears: 30,
};

describe("LINE summary explanations", () => {
  it("includes the DSR formula and avoids a full-price down payment when loan is zero", () => {
    const result = assessHomeLoan(zeroHeadroomInput);
    const summary = buildLineSummary(zeroHeadroomInput, result);
    const breakdown = dsrBreakdownLines(result);

    expect(breakdown).toEqual([
      "โควตาภาระหนี้รวมสูงสุด (DSR 40% ของ 25,000) = 10,000 บาท/เดือน",
      "หักภาระหนี้เดิม = 10,000 บาท/เดือน",
      "คงเหลือความสามารถผ่อนบ้าน = 0 บาท/เดือน",
    ]);
    for (const line of breakdown) {
      expect(summary).toContain(line);
    }
    expect(summary).toContain(DOWN_PAYMENT_UNAVAILABLE_DSR);
    expect(summary).not.toContain("เงินดาวน์โดยประมาณ: 2,800,000 บาท");
    expect(summary).toContain("สถานะเบื้องต้น: ภาระหนี้เดิมเต็มเกณฑ์ DSR");
    expect(summary).not.toContain("วงเงินกู้โดยประมาณ: 0 – 0 บาท");
    expect(summary).toContain("แนวทางเพิ่มโอกาสกู้ผ่าน");
    expect(summary).toContain("ลด/ปิดภาระหนี้เดิม");
    expect(summary).toContain("เพิ่มผู้กู้ร่วม");
    expect(summary).toContain("เลือกธนาคารที่ยืดหยุ่นเกณฑ์ DSR");
    expect(summary).toContain("@theagentproperty");
  });
});
