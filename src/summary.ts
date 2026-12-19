import {
  HOME_ORDER_LABELS,
  OCCUPATION_LABELS,
  type AssessmentInput,
  type AssessmentResult,
} from "./calc";
import { formatBaht, formatBahtPerMonth, formatNumber } from "./format";
import {
  approvalGuidanceItems,
  downPaymentDisplay,
  dsrBreakdownLines,
  zeroLoanExplanation,
} from "./guidance";

export function buildLineSummary(input: AssessmentInput, result: AssessmentResult): string {
  const lines = [
    "สรุปประเมินสินเชื่อบ้านเบื้องต้น",
    "The Agent Property",
    "",
    `รายได้ผู้กู้หลัก: ${formatBahtPerMonth(input.primary.monthlyIncome)}`,
    `อาชีพผู้กู้หลัก: ${OCCUPATION_LABELS[input.primary.occupation]}`,
    `อายุผู้กู้หลัก: ${input.primary.age} ปี`,
    `ภาระหนี้เดิมผู้กู้หลัก: ${formatBahtPerMonth(input.primary.existingMonthlyDebt)}`,
  ];

  if (input.coBorrower) {
    lines.push(
      `ผู้กู้ร่วม: มี`,
      `รายได้ผู้กู้ร่วม: ${formatBahtPerMonth(input.coBorrower.monthlyIncome)}`,
      `อาชีพผู้กู้ร่วม: ${OCCUPATION_LABELS[input.coBorrower.occupation]}`,
      `อายุผู้กู้ร่วม: ${input.coBorrower.age} ปี`,
      `ภาระหนี้เดิมผู้กู้ร่วม: ${formatBahtPerMonth(input.coBorrower.existingMonthlyDebt)}`,
    );
  } else {
    lines.push("ผู้กู้ร่วม: ไม่มี");
  }

  lines.push(
    `จำนวนบ้านที่กู้: ${HOME_ORDER_LABELS[input.homeOrder]}`,
    `ราคาบ้านที่สนใจ: ${
      input.targetHousePrice && input.targetHousePrice > 0
        ? formatBaht(input.targetHousePrice)
        : "ยังไม่ระบุ"
    }`,
    `ระยะเวลากู้: ${result.selectedTermYears} ปี`,
    "",
    `รายได้ที่ธนาคารรับรองรวม: ${formatBahtPerMonth(result.recognizedMonthlyIncome)}`,
    `เกณฑ์ DSR: ${result.dsrPercent}%`,
    ...dsrBreakdownLines(result),
    `ผ่อนบ้านได้ต่อเดือน: ${formatBahtPerMonth(result.monthlyHousingCapacity)}`,
    `วงเงินกู้เบื้องต้น (ประเมินที่ 6.5% ต่อปี): ${formatBaht(result.maxLoanAmount)}`,
  );

  if (result.maxLoanAmount > 0) {
    lines.push(
      `วงเงินกู้โดยประมาณ: ${formatNumber(result.conservativeLoanAmount)} – ${formatNumber(result.standardLoanAmount)} บาท`,
      `ค่างวดช่วงโปรโมชัน 3 ปีแรก (~3.5% ต่อปี): ${formatBahtPerMonth(result.promoInstallment)}`,
      `ค่างวดระยะยาว (~6.5% ต่อปี): ${formatBahtPerMonth(result.longTermInstallment)}`,
    );
  }

  lines.push(`สถานะเบื้องต้น: ${result.statusLabel}`);

  const zeroLoanNote = zeroLoanExplanation(result);
  if (zeroLoanNote) {
    lines.push(zeroLoanNote);
  }

  if (result.houseFit) {
    lines.push(`เกณฑ์ LTV: ${result.houseFit.ltv.label}`);
    const downPaymentText = downPaymentDisplay(result);
    if (downPaymentText) {
      lines.push(`เงินดาวน์โดยประมาณ: ${downPaymentText}`);
    }
  }

  const guidanceItems = approvalGuidanceItems(result);
  if (guidanceItems.length > 0) {
    lines.push("", "แนวทางเพิ่มโอกาสกู้ผ่าน");
    for (const item of guidanceItems) {
      lines.push(`- ${item}`);
    }
  }

  lines.push(
    "",
    "ผลนี้เป็นการประเมินเบื้องต้น วงเงินอนุมัติจริงขึ้นอยู่กับเครดิตบูโร เอกสารรายได้ และนโยบายของแต่ละธนาคาร",
    "ติดต่อ The Agent Property",
    "LINE OA: @theagentproperty",
    "โทร: 083-649-8792",
  );

  return lines.join("\n");
}
