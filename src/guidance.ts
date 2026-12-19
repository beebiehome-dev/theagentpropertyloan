import {
  DOWN_PAYMENT_UNAVAILABLE_DSR,
  type ApprovalGuidance,
  type AssessmentResult,
} from "./calc";
import { formatBaht, formatBahtPerMonth, formatNumber } from "./format";

export function dsrQuotaLabel(result: AssessmentResult): string {
  return `DSR ${result.dsrBreakdown.dsrPercent}% ของ ${formatNumber(result.dsrBreakdown.recognizedMonthlyIncome)}`;
}

export function dsrBreakdownLines(result: AssessmentResult): string[] {
  const breakdown = result.dsrBreakdown;
  return [
    `โควตาภาระหนี้รวมสูงสุด (${dsrQuotaLabel(result)}) = ${formatBahtPerMonth(breakdown.maxDebtQuota)}`,
    `หักภาระหนี้เดิม = ${formatBahtPerMonth(breakdown.existingMonthlyDebt)}`,
    `คงเหลือความสามารถผ่อนบ้าน = ${formatBahtPerMonth(breakdown.remainingHousingCapacity)}`,
  ];
}

export function downPaymentDisplay(result: AssessmentResult): string | null {
  if (!result.houseFit) return null;
  if (!result.canEstimateDownPayment) return DOWN_PAYMENT_UNAVAILABLE_DSR;
  const min = result.houseFit.estimatedDownPaymentMin;
  const max = result.houseFit.estimatedDownPaymentMax;
  if (Math.round(min) === Math.round(max)) return formatBaht(min);
  return `${formatNumber(min)} – ${formatNumber(max)} บาท`;
}

export function zeroLoanExplanation(result: AssessmentResult): string | null {
  if (result.recognizedMonthlyIncome <= 0 || result.monthlyHousingCapacity > 0) {
    return null;
  }
  if (result.approvalGuidance.debtEqualsDsrCap) {
    return "วงเงินเป็น 0 บาท เพราะภาระหนี้เดิมเท่ากับโควตา DSR พอดี จึงยังไม่เหลือความสามารถผ่อนบ้านในเกณฑ์ประเมินนี้";
  }
  return "วงเงินเป็น 0 บาท เพราะภาระหนี้เดิมสูงกว่าโควตา DSR จึงยังไม่เหลือความสามารถผ่อนบ้านในเกณฑ์ประเมินนี้";
}

export function approvalGuidanceItems(result: AssessmentResult): string[] {
  const guidance = result.approvalGuidance;
  if (!guidance.show) return [];

  return [
    ...debtReductionSuggestions(result, guidance),
    coBorrowerSuggestion(guidance),
    flexibleDsrSuggestion(result),
  ];
}

function debtReductionSuggestions(result: AssessmentResult, guidance: ApprovalGuidance): string[] {
  const debt = result.totalExistingMonthlyDebt;
  const items: string[] = [];

  if (result.monthlyHousingCapacity <= 0) {
    if (guidance.debtOverDsrCap > 0) {
      items.push(
        `ลด/ปิดภาระหนี้เดิม: ตอนนี้ภาระหนี้เดิมสูงกว่าโควตา DSR อยู่ ${formatBahtPerMonth(guidance.debtOverDsrCap)} ต้องลดอย่างน้อยเท่านี้ก่อน จึงจะกลับเข้าเกณฑ์ และต้องลดเพิ่มอีกจึงจะเริ่มมีวงเงินกู้`,
      );
    } else if (guidance.debtEqualsDsrCap) {
      items.push(
        `ลด/ปิดภาระหนี้เดิม: ภาระหนี้เดิม ${formatBahtPerMonth(debt)} เต็มโควตา DSR พอดี ต้องลดภาระหนี้เดิมลง จึงจะเริ่มมีความสามารถผ่อนบ้าน`,
      );
    } else {
      items.push(
        "ลด/ปิดภาระหนี้เดิม: ยังไม่เหลือความสามารถผ่อนบ้านตามเกณฑ์ DSR ควรลดค่างวดรถ บัตรเครดิต หรือสินเชื่ออื่นก่อนยื่นกู้บ้าน",
      );
    }
  } else if (debt > 0) {
    items.push(
      `ลด/ปิดภาระหนี้เดิม: หากลดภาระหนี้เดิมได้ จะเพิ่มความสามารถผ่อนบ้านได้ทันทีจากระดับ ${formatBahtPerMonth(result.monthlyHousingCapacity)}`,
    );
  } else {
    items.push(
      "ลด/ปิดภาระหนี้เดิม: ขณะนี้ไม่มีภาระหนี้เดิมให้ลด จึงต้องใช้ทางอื่น เช่น เพิ่มผู้กู้ร่วม เพิ่มเงินดาวน์ หรือปรับราคาบ้าน",
    );
  }

  if (guidance.monthlyRoomShortfall != null && guidance.monthlyRoomShortfall > 0) {
    const required =
      guidance.requiredMonthlyForTarget != null && guidance.targetLoanNeeded != null
        ? ` บ้านหลังนี้ต้องผ่อนราว ${formatBahtPerMonth(guidance.requiredMonthlyForTarget)} เพื่อกู้ ${formatBaht(guidance.targetLoanNeeded)} ตามเกณฑ์ LTV ขั้นต่ำ`
        : "";
    items.push(
      `สำหรับบ้านราคานี้ ยังขาดความสามารถผ่อนอีกประมาณ ${formatBahtPerMonth(guidance.monthlyRoomShortfall)}${required}`,
    );
    if (
      guidance.stillShortAfterClearingDebt != null &&
      guidance.stillShortAfterClearingDebt > 0 &&
      debt > 0
    ) {
      items.push(
        `แม้ปิดภาระหนี้เดิมทั้งหมด ${formatBahtPerMonth(debt)} แล้ว ความสามารถผ่อนจะเหลือประมาณ ${formatBahtPerMonth(guidance.remainingCapacityIfDebtCleared)} ซึ่งยังขาดอีกประมาณ ${formatBahtPerMonth(guidance.stillShortAfterClearingDebt)}`,
      );
    } else if (guidance.debtReductionForTarget != null && guidance.debtReductionForTarget > 0) {
      items.push(
        `หากลดภาระหนี้เดิมได้ประมาณ ${formatBahtPerMonth(guidance.debtReductionForTarget)} จะช่วยปิดช่องว่างรายเดือนของบ้านหลังนี้ได้`,
      );
    }
  }

  return items;
}

function coBorrowerSuggestion(guidance: ApprovalGuidance): string {
  const extra = guidance.additionalRecognizedIncomeNeeded;
  if (extra == null) {
    return "เพิ่มผู้กู้ร่วม: การรวมรายได้ผู้กู้ร่วมที่มั่นคงจะช่วยเพิ่มโควตา DSR และวงเงินกู้ได้";
  }

  if (guidance.additionalIncomePurpose === "target") {
    if (extra <= 0) {
      return "เพิ่มผู้กู้ร่วม: รายได้ปัจจุบันครอบคลุมบ้านราคานี้ตามเกณฑ์แล้ว หากต้องการความคล่องตัวมากขึ้น ยังสามารถเพิ่มผู้กู้ร่วมได้";
    }
    return `เพิ่มผู้กู้ร่วม: หากมีผู้กู้ร่วมที่ไม่มีภาระหนี้เพิ่ม ต้องมีรายได้ที่ธนาคารรับรองเพิ่มอีกประมาณ ${formatBahtPerMonth(extra)} จึงจะพอสำหรับบ้านราคานี้ตามเกณฑ์ DSR ที่ใช้ประเมิน เกณฑ์ DSR อาจขยับขึ้นเมื่อรายได้รวมสูงขึ้น`;
  }

  if (extra <= 100) {
    return `เพิ่มผู้กู้ร่วม: รายได้ที่ธนาคารรับรองเพิ่มขึ้นอีกประมาณ ${formatBahtPerMonth(Math.max(extra, 1))} จะเริ่มทำให้มีวงเงินกู้ได้ แต่หากต้องการวงเงินที่ใช้ได้จริง ควรมีผู้กู้ร่วมที่รายได้สม่ำเสมอและภาระหนี้ต่ำ`;
  }

  return `เพิ่มผู้กู้ร่วม: ต้องมีรายได้ที่ธนาคารรับรองเพิ่มอีกประมาณ ${formatBahtPerMonth(extra)} จึงจะเริ่มมีวงเงินกู้ตามเกณฑ์นี้ โดยสมมติว่าผู้กู้ร่วมไม่มีภาระหนี้รายเดือนเพิ่ม`;
}

function flexibleDsrSuggestion(result: AssessmentResult): string {
  return `เลือกธนาคารที่ยืดหยุ่นเกณฑ์ DSR: การประเมินนี้ใช้เกณฑ์อนุรักษ์นิยมที่ DSR ${result.dsrPercent}% สำหรับรายได้ที่รับรอง ${formatBahtPerMonth(result.recognizedMonthlyIncome)} บางธนาคารในไทยอาจให้ DSR สูงขึ้นราว 50–60% สำหรับพนักงานประจำที่ประวัติเครดิตดี หรือมีทางเลือกในการรวมหนี้ ทัก LINE @theagentproperty เพื่อให้ทีม The Agent Property ช่วยจับคู่ธนาคารที่เหมาะกับโปรไฟล์นี้`;
}
