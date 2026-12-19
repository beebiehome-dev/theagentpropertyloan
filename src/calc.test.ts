import { describe, expect, it } from "vitest";
import {
  ASSESSMENT_RATE,
  assessHomeLoan,
  dsrForIncome,
  maxLoanTermYears,
  monthlyPaymentFromPrincipal,
  presentValueAnnuity,
  recognizedIncome,
  type AssessmentInput,
} from "./calc";

function baseInput(overrides: Partial<AssessmentInput> = {}): AssessmentInput {
  return {
    primary: {
      monthlyIncome: 45_000,
      occupation: "employee",
      age: 32,
      existingMonthlyDebt: 0,
    },
    coBorrower: null,
    homeOrder: "first",
    targetHousePrice: null,
    loanTermYears: 30,
    ...overrides,
  };
}

describe("Thai bank preliminary formulas", () => {
  it("recognizes salaried income in full and haircuts business and freelance income", () => {
    expect(recognizedIncome(40_000, "employee")).toBe(40_000);
    expect(recognizedIncome(40_000, "government")).toBe(40_000);
    expect(recognizedIncome(40_000, "business")).toBe(30_000);
    expect(recognizedIncome(40_000, "freelance")).toBe(28_000);
  });

  it("applies tiered DSR from combined recognized income", () => {
    expect(dsrForIncome(29_999)).toBe(0.4);
    expect(dsrForIncome(30_000)).toBe(0.5);
    expect(dsrForIncome(49_999)).toBe(0.5);
    expect(dsrForIncome(50_000)).toBe(0.6);
    expect(dsrForIncome(69_999)).toBe(0.6);
    expect(dsrForIncome(70_000)).toBe(0.65);
  });

  it("caps loan term by age using min(35, 65 - age) and a 5-year floor", () => {
    expect(maxLoanTermYears(20)).toBe(35);
    expect(maxLoanTermYears(30)).toBe(35);
    expect(maxLoanTermYears(35)).toBe(30);
    expect(maxLoanTermYears(40)).toBe(25);
    expect(maxLoanTermYears(50)).toBe(15);
    expect(maxLoanTermYears(60)).toBe(5);
  });

  it("computes present value of annuity with monthly compounding", () => {
    const pmt = 10_000;
    const years = 30;
    const r = ASSESSMENT_RATE / 12;
    const n = 360;
    const expected = (pmt * (1 - (1 + r) ** -n)) / r;
    expect(presentValueAnnuity(pmt, ASSESSMENT_RATE, years)).toBeCloseTo(expected, 6);
  });

  it("prices a 1 million baht 30-year loan near the Thai 6,300–6,700 baht reference", () => {
    const installment = monthlyPaymentFromPrincipal(1_000_000, 0.065, 30);
    expect(installment).toBeGreaterThan(6_300);
    expect(installment).toBeLessThan(6_700);
  });

  it("round-trips PV and PMT at the assessment rate", () => {
    const loan = presentValueAnnuity(18_500, 0.065, 25);
    const pmt = monthlyPaymentFromPrincipal(loan, 0.065, 25);
    expect(pmt).toBeCloseTo(18_500, 6);
  });
});

describe("assessment edge cases", () => {
  it("handles zero existing debt for a salaried borrower", () => {
    const result = assessHomeLoan(baseInput());
    expect(result.recognizedMonthlyIncome).toBe(45_000);
    expect(result.dsr).toBe(0.5);
    expect(result.monthlyHousingCapacity).toBe(22_500);
    expect(result.maxTermYears).toBe(33);
    expect(result.selectedTermYears).toBe(30);
    expect(result.maxLoanAmount).toBe(
      Math.round(presentValueAnnuity(22_500, 0.065, 30)),
    );
    expect(result.status).toBe("ready");
    expect(result.conservativeLoanAmount).toBeLessThan(result.maxLoanAmount);
    expect(result.standardLoanAmount).toBeGreaterThan(result.maxLoanAmount);
    expect(result.promoInstallment).toBeLessThan(result.longTermInstallment);
  });

  it("flags existing debt that exceeds DSR capacity", () => {
    const result = assessHomeLoan(
      baseInput({
        primary: {
          monthlyIncome: 28_000,
          occupation: "employee",
          age: 34,
          existingMonthlyDebt: 15_000,
        },
      }),
    );
    expect(result.dsr).toBe(0.4);
    expect(result.monthlyHousingCapacity).toBe(0);
    expect(result.maxLoanAmount).toBe(0);
    expect(result.status).toBe("debtExceeds");
    expect(result.statusLabel).toBe("ภาระหนี้เดิมสูงกว่าเกณฑ์");
  });

  it("combines co-borrower income and debt, and uses the younger age for max term", () => {
    const result = assessHomeLoan(
      baseInput({
        primary: {
          monthlyIncome: 40_000,
          occupation: "employee",
          age: 48,
          existingMonthlyDebt: 4_000,
        },
        coBorrower: {
          monthlyIncome: 35_000,
          occupation: "government",
          age: 33,
          existingMonthlyDebt: 2_000,
        },
        loanTermYears: 30,
      }),
    );

    expect(result.recognizedMonthlyIncome).toBe(75_000);
    expect(result.totalExistingMonthlyDebt).toBe(6_000);
    expect(result.dsr).toBe(0.65);
    expect(result.monthlyHousingCapacity).toBe(75_000 * 0.65 - 6_000);
    expect(result.termAge).toBe(33);
    expect(result.termAgeSource).toBe("younger");
    expect(result.maxTermYears).toBe(32);
    expect(result.selectedTermYears).toBe(30);
    expect(result.highIncomeDsrUpsideLoan).not.toBeNull();
  });

  it("compares max loan with target house price and LTV", () => {
    const result = assessHomeLoan(
      baseInput({
        primary: {
          monthlyIncome: 80_000,
          occupation: "employee",
          age: 30,
          existingMonthlyDebt: 0,
        },
        targetHousePrice: 3_500_000,
        loanTermYears: 30,
      }),
    );

    expect(result.houseFit).not.toBeNull();
    expect(result.houseFit?.ltv.max).toBe(1);
    expect(result.houseFit?.maxLoanByLtv).toBe(3_500_000);
    expect(result.maxLoanAmount).toBeGreaterThan(3_500_000);
    expect(result.houseFit?.fits).toBe(true);
    expect(result.status).toBe("ready");
    expect(result.houseFit?.estimatedDownPaymentMin).toBe(0);
  });

  it("uses 90% LTV when a first home is priced above 10 million", () => {
    const result = assessHomeLoan(
      baseInput({
        targetHousePrice: 12_000_000,
      }),
    );
    expect(result.houseFit?.ltv.max).toBe(0.9);
    expect(result.houseFit?.maxLoanByLtv).toBe(10_800_000);
  });

  it("caps term for an older borrower and defaults within that cap", () => {
    const result = assessHomeLoan(
      baseInput({
        primary: {
          monthlyIncome: 60_000,
          occupation: "employee",
          age: 55,
          existingMonthlyDebt: 3_000,
        },
        loanTermYears: 30,
      }),
    );

    expect(result.maxTermYears).toBe(10);
    expect(result.selectedTermYears).toBe(10);
    expect(result.defaultTermYears).toBe(10);
    expect(result.termComparison.every((row) => row.years <= 10)).toBe(true);
    expect(result.termComparison.map((row) => row.years)).toEqual([5, 10]);
    expect(result.maxLoanAmount).toBe(
      Math.round(presentValueAnnuity(60_000 * 0.6 - 3_000, 0.065, 10)),
    );
  });

  it("haircuts freelance income before applying DSR", () => {
    const result = assessHomeLoan(
      baseInput({
        primary: {
          monthlyIncome: 50_000,
          occupation: "freelance",
          age: 29,
          existingMonthlyDebt: 0,
        },
      }),
    );
    expect(result.recognizedMonthlyIncome).toBe(35_000);
    expect(result.dsr).toBe(0.5);
    expect(result.monthlyHousingCapacity).toBe(17_500);
  });

  it("marks a large price gap when income cannot support the target home", () => {
    const result = assessHomeLoan(
      baseInput({
        primary: {
          monthlyIncome: 25_000,
          occupation: "employee",
          age: 30,
          existingMonthlyDebt: 2_000,
        },
        targetHousePrice: 8_000_000,
      }),
    );
    expect(result.status).toBe("priceGap");
    expect(result.houseFit?.fits).toBe(false);
    expect(result.houseFit?.gapToLtvLoan).toBeGreaterThan(0);
    expect(result.approvalGuidance.show).toBe(true);
    expect(result.approvalGuidance.monthlyRoomShortfall).toBeGreaterThan(0);
    expect(result.approvalGuidance.additionalRecognizedIncomeNeeded).toBeGreaterThan(0);
  });
});

describe("zero headroom and shortfall guidance", () => {
  const zeroHeadroomInput = baseInput({
    primary: {
      monthlyIncome: 25_000,
      occupation: "employee",
      age: 27,
      existingMonthlyDebt: 10_000,
    },
    homeOrder: "first",
    targetHousePrice: 2_800_000,
    loanTermYears: 30,
  });

  it("explains the DSR formula when existing debt uses the full 40% quota", () => {
    const result = assessHomeLoan(zeroHeadroomInput);

    expect(result.recognizedMonthlyIncome).toBe(25_000);
    expect(result.dsr).toBe(0.4);
    expect(result.dsrBreakdown.maxDebtQuota).toBe(10_000);
    expect(result.dsrBreakdown.existingMonthlyDebt).toBe(10_000);
    expect(result.dsrBreakdown.remainingHousingCapacity).toBe(0);
    expect(result.monthlyHousingCapacity).toBe(0);
    expect(result.maxLoanAmount).toBe(0);
    expect(result.status).toBe("debtExceeds");
    expect(result.statusLabel).toBe("ภาระหนี้เดิมเต็มเกณฑ์ DSR");
    expect(result.canEstimateDownPayment).toBe(false);
    expect(result.houseFit?.estimatedDownPaymentMin).toBe(2_800_000);
  });

  it("does not treat a zero loan as a full-price down payment recommendation", () => {
    const result = assessHomeLoan(zeroHeadroomInput);
    expect(result.canEstimateDownPayment).toBe(false);
    expect(result.approvalGuidance.show).toBe(true);
    expect(result.approvalGuidance.debtEqualsDsrCap).toBe(true);
    expect(result.approvalGuidance.debtReductionToUnlockRoom).toBe(0);
  });

  it("calculates remaining monthly shortfall and co-borrower income for the target home", () => {
    const result = assessHomeLoan(zeroHeadroomInput);
    const guidance = result.approvalGuidance;

    expect(guidance.targetLoanNeeded).toBe(2_520_000);
    expect(guidance.requiredMonthlyForTarget).toBeCloseTo(
      monthlyPaymentFromPrincipal(2_520_000, 0.065, 30),
      6,
    );
    expect(guidance.monthlyRoomShortfall).toBeCloseTo(guidance.requiredMonthlyForTarget ?? 0, 6);
    expect(guidance.stillShortAfterClearingDebt).toBeGreaterThan(0);
    expect(guidance.additionalIncomePurpose).toBe("target");
    expect(guidance.additionalRecognizedIncomeNeeded).toBe(25_000);
    expect(
      assessHomeLoan({
        ...zeroHeadroomInput,
        coBorrower: {
          monthlyIncome: 25_000,
          occupation: "employee",
          age: 27,
          existingMonthlyDebt: 0,
        },
      }).monthlyHousingCapacity,
    ).toBeGreaterThanOrEqual(guidance.requiredMonthlyForTarget ?? 0);
  });

  it("shows guidance when a positive loan is still below the target house price", () => {
    const result = assessHomeLoan(
      baseInput({
        primary: {
          monthlyIncome: 25_000,
          occupation: "employee",
          age: 30,
          existingMonthlyDebt: 2_000,
        },
        targetHousePrice: 8_000_000,
        loanTermYears: 30,
      }),
    );

    expect(result.monthlyHousingCapacity).toBeGreaterThan(0);
    expect(result.maxLoanAmount).toBeGreaterThan(0);
    expect(result.maxLoanAmount).toBeLessThan(8_000_000);
    expect(result.canEstimateDownPayment).toBe(true);
    expect(result.approvalGuidance.show).toBe(true);
    expect(result.approvalGuidance.monthlyRoomShortfall).toBeGreaterThan(0);
    expect(result.approvalGuidance.additionalRecognizedIncomeNeeded).toBeGreaterThan(0);
  });

  it("hides the approval box when income already covers the target home", () => {
    const result = assessHomeLoan(
      baseInput({
        primary: {
          monthlyIncome: 80_000,
          occupation: "employee",
          age: 30,
          existingMonthlyDebt: 0,
        },
        targetHousePrice: 3_500_000,
      }),
    );

    expect(result.houseFit?.fits).toBe(true);
    expect(result.approvalGuidance.show).toBe(false);
    expect(result.canEstimateDownPayment).toBe(true);
  });
});
