export type Occupation = "employee" | "government" | "business" | "freelance";
export type HomeOrder = "first" | "second" | "thirdPlus";
export type AssessmentStatus =
  | "incomplete"
  | "ready"
  | "borderline"
  | "debtExceeds"
  | "priceGap";

export const ASSESSMENT_RATE = 0.065;
export const CONSERVATIVE_RATE = 0.07;
export const STANDARD_RATE = 0.06;
export const PROMO_RATE = 0.035;
export const FIRST_HOME_LTV_PRICE_CAP = 10_000_000;
export const MIN_LOAN_TERM_YEARS = 5;
export const MAX_LOAN_TERM_YEARS = 35;
export const RETIREMENT_AGE_CAP = 65;
export const DEFAULT_TERM_CAP_YEARS = 30;

export const OCCUPATION_RECOGNITION: Record<Occupation, number> = {
  employee: 1,
  government: 1,
  business: 0.75,
  freelance: 0.7,
};

export const OCCUPATION_LABELS: Record<Occupation, string> = {
  employee: "พนักงานประจำ",
  government: "ข้าราชการ / รัฐวิสาหกิจ",
  business: "เจ้าของกิจการ / นิติบุคคล",
  freelance: "อาชีพอิสระ / ฟรีแลนซ์",
};

export const HOME_ORDER_LABELS: Record<HomeOrder, string> = {
  first: "บ้านหลังแรก",
  second: "บ้านหลังที่ 2",
  thirdPlus: "บ้านหลังที่ 3 ขึ้นไป",
};

export interface BorrowerInput {
  monthlyIncome: number;
  occupation: Occupation;
  age: number;
  existingMonthlyDebt: number;
}

export interface AssessmentInput {
  primary: BorrowerInput;
  coBorrower: BorrowerInput | null;
  homeOrder: HomeOrder;
  targetHousePrice: number | null;
  loanTermYears: number | null;
}

export interface LtvPolicy {
  min: number;
  max: number;
  label: string;
}

export interface TermComparisonRow {
  years: number;
  loanAmount: number;
  monthlyInstallment: number;
}

export interface HouseFitResult {
  targetHousePrice: number;
  ltv: LtvPolicy;
  maxLoanByLtv: number;
  conservativeLoanByLtv: number;
  affordablePrice: number;
  estimatedDownPaymentMin: number;
  estimatedDownPaymentMax: number;
  gapToLtvLoan: number;
  fits: boolean;
  close: boolean;
}

export const DOWN_PAYMENT_UNAVAILABLE_DSR =
  "ยังไม่สามารถประเมินเงินดาวน์ได้ เนื่องจากภาระหนี้เดิมเต็มเกณฑ์ DSR แล้ว";

export interface DsrBreakdown {
  recognizedMonthlyIncome: number;
  dsr: number;
  dsrPercent: number;
  maxDebtQuota: number;
  existingMonthlyDebt: number;
  remainingHousingCapacity: number;
}

export interface ApprovalGuidance {
  show: boolean;
  debtEqualsDsrCap: boolean;
  debtOverDsrCap: number;
  debtReductionToUnlockRoom: number;
  remainingCapacityIfDebtCleared: number;
  targetLoanNeeded: number | null;
  requiredMonthlyForTarget: number | null;
  monthlyRoomShortfall: number | null;
  debtReductionForTarget: number | null;
  stillShortAfterClearingDebt: number | null;
  additionalRecognizedIncomeNeeded: number | null;
  additionalIncomePurpose: "unlock" | "target" | null;
}

export interface AssessmentResult {
  status: AssessmentStatus;
  statusLabel: string;
  recognizedPrimaryIncome: number;
  recognizedCoIncome: number;
  recognizedMonthlyIncome: number;
  totalExistingMonthlyDebt: number;
  dsr: number;
  dsrPercent: number;
  monthlyHousingCapacity: number;
  termAge: number;
  termAgeSource: "primary" | "younger";
  maxTermYears: number;
  selectedTermYears: number;
  defaultTermYears: number;
  maxLoanAmount: number;
  conservativeLoanAmount: number;
  standardLoanAmount: number;
  promoInstallment: number;
  longTermInstallment: number;
  highIncomeDsrUpsideLoan: number | null;
  termComparison: TermComparisonRow[];
  houseFit: HouseFitResult | null;
  dsrBreakdown: DsrBreakdown;
  canEstimateDownPayment: boolean;
  approvalGuidance: ApprovalGuidance;
  tips: string[];
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function roundMoney(value: number): number {
  return Math.round(value);
}

export function recognizedIncome(monthlyIncome: number, occupation: Occupation): number {
  const income = Math.max(0, monthlyIncome);
  return income * OCCUPATION_RECOGNITION[occupation];
}

export function dsrForIncome(recognizedMonthlyIncome: number): number {
  if (recognizedMonthlyIncome < 30_000) return 0.4;
  if (recognizedMonthlyIncome < 50_000) return 0.5;
  if (recognizedMonthlyIncome < 70_000) return 0.6;
  return 0.65;
}

export function maxLoanTermYears(age: number): number {
  const safeAge = clamp(Math.round(age), 20, 60);
  return Math.max(MIN_LOAN_TERM_YEARS, Math.min(MAX_LOAN_TERM_YEARS, RETIREMENT_AGE_CAP - safeAge));
}

export function defaultLoanTermYears(maxTermYears: number): number {
  return Math.min(DEFAULT_TERM_CAP_YEARS, maxTermYears);
}

export function monthlyInterestRate(annualRate: number): number {
  return annualRate / 12;
}

export function presentValueAnnuity(
  monthlyPayment: number,
  annualRate: number,
  years: number,
): number {
  const pmt = Math.max(0, monthlyPayment);
  const n = Math.max(0, Math.round(years * 12));
  if (pmt === 0 || n === 0) return 0;
  const r = monthlyInterestRate(annualRate);
  if (r === 0) return pmt * n;
  return (pmt * (1 - (1 + r) ** -n)) / r;
}

export function monthlyPaymentFromPrincipal(
  principal: number,
  annualRate: number,
  years: number,
): number {
  const pv = Math.max(0, principal);
  const n = Math.max(0, Math.round(years * 12));
  if (pv === 0 || n === 0) return 0;
  const r = monthlyInterestRate(annualRate);
  if (r === 0) return pv / n;
  return (pv * r) / (1 - (1 + r) ** -n);
}

export function ltvPolicy(homeOrder: HomeOrder, targetHousePrice: number | null): LtvPolicy {
  if (homeOrder === "first") {
    if (targetHousePrice != null && targetHousePrice > FIRST_HOME_LTV_PRICE_CAP) {
      return { min: 0.9, max: 0.9, label: "สูงสุด 90%" };
    }
    return { min: 0.9, max: 1, label: "สูงสุด 90–100%" };
  }
  if (homeOrder === "second") {
    return { min: 0.8, max: 0.9, label: "80–90%" };
  }
  return { min: 0.7, max: 0.7, label: "70%" };
}

export function feasibleComparisonTerms(maxTermYears: number, selectedTermYears: number): number[] {
  const candidates = [5, 10, 15, 20, 25, 30, 35, selectedTermYears, maxTermYears];
  if (maxTermYears < 15) {
    candidates.push(Math.max(MIN_LOAN_TERM_YEARS, Math.round(maxTermYears / 2)));
  }
  return [...new Set(candidates)]
    .filter((years) => years >= MIN_LOAN_TERM_YEARS && years <= maxTermYears)
    .sort((a, b) => a - b);
}

function statusLabel(status: AssessmentStatus, debtEqualsDsrCap = false): string {
  switch (status) {
    case "ready":
      return "พร้อมยื่นกู้เบื้องต้น";
    case "borderline":
      return "ใกล้เคียงเกณฑ์";
    case "debtExceeds":
      return debtEqualsDsrCap ? "ภาระหนี้เดิมเต็มเกณฑ์ DSR" : "ภาระหนี้เดิมสูงกว่าเกณฑ์";
    case "priceGap":
      return "วงเงินยังไม่ครอบคลุมราคาบ้าน";
    default:
      return "กรอกข้อมูลเพื่อเริ่มประเมิน";
  }
}

function buildTips(
  result: Omit<AssessmentResult, "tips" | "statusLabel">,
  input: AssessmentInput,
): string[] {
  const tips: string[] = [];

  if (result.status === "incomplete") {
    tips.push("กรอกรายได้ต่อเดือนของผู้กู้หลัก เพื่อให้ระบบประเมินวงเงินกู้เบื้องต้นได้ทันที");
    return tips;
  }

  if (result.status === "debtExceeds") {
    const debtEqualsCap =
      Math.abs(result.totalExistingMonthlyDebt - result.recognizedMonthlyIncome * result.dsr) < 0.5;
    tips.push(
      debtEqualsCap
        ? "ภาระหนี้เดิมเต็มโควตา DSR พอดี จึงยังไม่มีวงเงินกู้บ้านในเกณฑ์นี้ ควรลดภาระหนี้เดิมหรือเพิ่มผู้กู้ร่วมก่อนยื่น"
        : "ภาระหนี้ผ่อนต่อเดือนที่มีอยู่เดิมสูงกว่าเกณฑ์ DSR แล้ว ควรพิจารณาปิดหรือลดหนี้บัตรเครดิต รถยนต์ หรือสินเชื่อส่วนบุคคลก่อนยื่นกู้บ้าน",
    );
    tips.push("หากมีผู้กู้ร่วมที่มีรายได้ประจำและภาระหนี้ต่ำ การเพิ่มผู้กู้ร่วมมักช่วยให้ผ่านเกณฑ์ได้ชัดเจนขึ้น");
    return tips;
  }

  const debtShare =
    result.recognizedMonthlyIncome * result.dsr > 0
      ? result.totalExistingMonthlyDebt / (result.recognizedMonthlyIncome * result.dsr)
      : 1;

  if (debtShare >= 0.45) {
    tips.push("ภาระหนี้เดิมกินสัดส่วนความสามารถในการผ่อนค่อนข้างมาก การปิดหนี้บัตรเครดิตบางส่วนก่อนยื่นกู้จะช่วยเพิ่มวงเงินบ้านได้ทันที");
  }

  if (!input.coBorrower && result.recognizedMonthlyIncome < 70_000) {
    tips.push("หากต้องการวงเงินสูงขึ้น สามารถเพิ่มผู้กู้ร่วมที่มีรายได้สม่ำเสมอ เพื่อรวมรายได้และอาจได้เกณฑ์ DSR ที่สูงขึ้น");
  }

  if (input.primary.occupation === "business" || input.primary.occupation === "freelance") {
    tips.push("อาชีพอิสระหรือเจ้าของกิจการควรเตรียมรายการเดินบัญชีอย่างน้อย 6–12 เดือน เอกสารภาษี และหลักฐานรายได้ที่สม่ำเสมอ");
  } else {
    tips.push("เตรียมสลิปเงินเดือน หนังสือรับรองรายได้ และรายการเดินบัญชีย้อนหลัง เพื่อให้ธนาคารพิจารณารายได้ได้ครบถ้วน");
  }

  if (result.selectedTermYears < result.maxTermYears) {
    tips.push(`ขณะนี้เลือกระยะเวลากู้ ${result.selectedTermYears} ปี หากขยายได้ถึง ${result.maxTermYears} ปี ตามเกณฑ์อายุ วงเงินกู้เบื้องต้นจะสูงขึ้น`);
  }

  if (result.houseFit) {
    if (result.houseFit.fits) {
      tips.push("วงเงินจากรายได้ครอบคลุมเกณฑ์ LTV ของบ้านหลังนี้แล้ว ขั้นต่อไปคือตรวจราคาประเมินหลักทรัพย์และเตรียมเงินดาวน์ตามที่ธนาคารกำหนด");
    } else if (result.houseFit.close) {
      tips.push("วงเงินใกล้เคียงราคาบ้านที่สนใจ อาจต้องเพิ่มเงินดาวน์เล็กน้อย ลดภาระหนี้เดิม หรือเลือกบ้านในงบที่ใกล้เคียงกว่านี้");
    } else {
      tips.push(
        `วงเงินกู้ยังต่ำกว่าราคาบ้านที่สนใจประมาณ ${Math.round(result.houseFit.gapToLtvLoan).toLocaleString("th-TH")} บาท ตามเกณฑ์ LTV ควรเพิ่มเงินดาวน์ ปรับงบประมาณบ้าน หรือเสริมรายได้ด้วยผู้กู้ร่วม`,
      );
    }
  } else if (result.maxLoanAmount > 0) {
    const suggestedPrice = result.maxLoanAmount / houseFitLtvMaxFallback(input.homeOrder);
    tips.push(
      `หากยังไม่ระบุราคาบ้าน งบประมาณบ้านโดยประมาณที่สอดคล้องกับวงเงินนี้คือราว ${Math.round(suggestedPrice).toLocaleString("th-TH")} บาท ตามเกณฑ์ LTV ของจำนวนบ้านที่เลือก`,
    );
  }

  if (result.recognizedMonthlyIncome >= 70_000) {
    tips.push("รายได้รวมอยู่ในเกณฑ์สูง บางธนาคารอาจพิจารณา DSR ได้ถึง 70% หากประวัติเครดิตและเอกสารรายได้แข็งแรง");
  }

  tips.push("ผลนี้ยังไม่รวมค่าธรรมเนียมจดจำนอง ประกันชีวิตคุ้มครองวงเงิน และเงินสำรองค่าใช้จ่ายวันโอน ควรเผื่อเงินสดเพิ่มเติมนอกเหนือจากเงินดาวน์");

  return tips.slice(0, 5);
}

function houseFitLtvMaxFallback(homeOrder: HomeOrder): number {
  return ltvPolicy(homeOrder, null).max;
}

export function dsrDebtQuota(recognizedMonthlyIncome: number, dsr: number): number {
  return Math.max(0, recognizedMonthlyIncome) * Math.max(0, dsr);
}

export function remainingHousingCapacity(
  recognizedMonthlyIncome: number,
  existingMonthlyDebt: number,
): number {
  const dsr = dsrForIncome(recognizedMonthlyIncome);
  return Math.max(0, dsrDebtQuota(recognizedMonthlyIncome, dsr) - Math.max(0, existingMonthlyDebt));
}

export function additionalRecognizedIncomeNeeded(
  currentRecognizedIncome: number,
  existingMonthlyDebt: number,
  neededMonthlyCapacity: number,
): number {
  const recognized = Math.max(0, currentRecognizedIncome);
  const debt = Math.max(0, existingMonthlyDebt);
  const needed = Math.max(0, neededMonthlyCapacity);
  if (remainingHousingCapacity(recognized, debt) + 1e-9 >= needed) return 0;

  let high = 1;
  while (
    remainingHousingCapacity(recognized + high, debt) + 1e-9 < needed &&
    high < 10_000_000
  ) {
    high *= 2;
  }

  let low = 0;
  while (low < high) {
    const mid = Math.floor((low + high) / 2);
    if (remainingHousingCapacity(recognized + mid, debt) + 1e-9 >= needed) {
      high = mid;
    } else {
      low = mid + 1;
    }
  }
  return low;
}

function buildDsrBreakdown(
  recognizedMonthlyIncome: number,
  dsr: number,
  existingMonthlyDebt: number,
  remainingCapacity: number,
): DsrBreakdown {
  return {
    recognizedMonthlyIncome,
    dsr,
    dsrPercent: Math.round(dsr * 100),
    maxDebtQuota: dsrDebtQuota(recognizedMonthlyIncome, dsr),
    existingMonthlyDebt,
    remainingHousingCapacity: remainingCapacity,
  };
}

function buildApprovalGuidance(
  recognizedMonthlyIncome: number,
  dsr: number,
  existingMonthlyDebt: number,
  remainingCapacity: number,
  maxLoanAmount: number,
  selectedTermYears: number,
  houseFit: HouseFitResult | null,
): ApprovalGuidance {
  const maxDebtQuota = dsrDebtQuota(recognizedMonthlyIncome, dsr);
  const debtOverDsrCap = Math.max(0, existingMonthlyDebt - maxDebtQuota);
  const debtEqualsDsrCap =
    recognizedMonthlyIncome > 0 && Math.abs(existingMonthlyDebt - maxDebtQuota) < 0.5;
  const debtReductionToUnlockRoom =
    remainingCapacity <= 0 && recognizedMonthlyIncome > 0
      ? Math.max(0, existingMonthlyDebt - maxDebtQuota)
      : 0;
  const remainingCapacityIfDebtCleared = remainingHousingCapacity(recognizedMonthlyIncome, 0);

  const loanBelowTarget =
    houseFit != null && maxLoanAmount < houseFit.targetHousePrice;
  const show =
    recognizedMonthlyIncome > 0 && (remainingCapacity <= 0 || loanBelowTarget);

  let targetLoanNeeded: number | null = null;
  let requiredMonthlyForTarget: number | null = null;
  let monthlyRoomShortfall: number | null = null;
  let debtReductionForTarget: number | null = null;
  let stillShortAfterClearingDebt: number | null = null;

  if (houseFit) {
    targetLoanNeeded = houseFit.conservativeLoanByLtv;
    requiredMonthlyForTarget = monthlyPaymentFromPrincipal(
      targetLoanNeeded,
      ASSESSMENT_RATE,
      selectedTermYears,
    );
    monthlyRoomShortfall = Math.max(0, requiredMonthlyForTarget - remainingCapacity);
    debtReductionForTarget = Math.min(existingMonthlyDebt, monthlyRoomShortfall);
    stillShortAfterClearingDebt = Math.max(
      0,
      requiredMonthlyForTarget - remainingCapacityIfDebtCleared,
    );
  }

  let extraRecognizedIncomeNeeded: number | null = null;
  let additionalIncomePurpose: "unlock" | "target" | null = null;
  if (show) {
    if (requiredMonthlyForTarget != null && requiredMonthlyForTarget > 0) {
      extraRecognizedIncomeNeeded = additionalRecognizedIncomeNeeded(
        recognizedMonthlyIncome,
        existingMonthlyDebt,
        requiredMonthlyForTarget,
      );
      additionalIncomePurpose = "target";
    } else if (remainingCapacity <= 0) {
      extraRecognizedIncomeNeeded = additionalRecognizedIncomeNeeded(
        recognizedMonthlyIncome,
        existingMonthlyDebt,
        1,
      );
      additionalIncomePurpose = "unlock";
    }
  }

  return {
    show,
    debtEqualsDsrCap,
    debtOverDsrCap,
    debtReductionToUnlockRoom,
    remainingCapacityIfDebtCleared,
    targetLoanNeeded,
    requiredMonthlyForTarget,
    monthlyRoomShortfall,
    debtReductionForTarget,
    stillShortAfterClearingDebt,
    additionalRecognizedIncomeNeeded: extraRecognizedIncomeNeeded,
    additionalIncomePurpose,
  };
}

function evaluateHouseFit(
  targetHousePrice: number,
  homeOrder: HomeOrder,
  maxLoanAmount: number,
): HouseFitResult {
  const ltv = ltvPolicy(homeOrder, targetHousePrice);
  const maxLoanByLtv = targetHousePrice * ltv.max;
  const conservativeLoanByLtv = targetHousePrice * ltv.min;
  const affordablePrice = ltv.max > 0 ? maxLoanAmount / ltv.max : 0;
  const lendable = Math.min(maxLoanAmount, maxLoanByLtv);
  const estimatedDownPaymentMin = Math.max(0, targetHousePrice - lendable);
  const estimatedDownPaymentMax = Math.max(
    0,
    targetHousePrice - Math.min(maxLoanAmount, conservativeLoanByLtv),
  );
  const gapToLtvLoan = Math.max(0, conservativeLoanByLtv - maxLoanAmount);
  const fits = maxLoanAmount >= maxLoanByLtv;
  const close = !fits && maxLoanAmount >= conservativeLoanByLtv * 0.9;

  return {
    targetHousePrice,
    ltv,
    maxLoanByLtv,
    conservativeLoanByLtv,
    affordablePrice,
    estimatedDownPaymentMin,
    estimatedDownPaymentMax,
    gapToLtvLoan,
    fits,
    close,
  };
}

function resolveStatus(
  recognizedMonthlyIncome: number,
  monthlyHousingCapacity: number,
  totalExistingMonthlyDebt: number,
  dsr: number,
  houseFit: HouseFitResult | null,
): AssessmentStatus {
  if (recognizedMonthlyIncome <= 0) return "incomplete";
  if (monthlyHousingCapacity <= 0) return "debtExceeds";

  if (houseFit) {
    if (houseFit.fits) return "ready";
    if (houseFit.close) return "borderline";
    return "priceGap";
  }

  const dsrCapacity = recognizedMonthlyIncome * dsr;
  if (dsrCapacity > 0 && totalExistingMonthlyDebt / dsrCapacity >= 0.7) {
    return "borderline";
  }
  return "ready";
}

export function assessHomeLoan(input: AssessmentInput): AssessmentResult {
  const primaryAge = clamp(Math.round(input.primary.age || 0), 20, 60);
  const recognizedPrimaryIncome = recognizedIncome(input.primary.monthlyIncome, input.primary.occupation);
  const primaryDebt = Math.max(0, input.primary.existingMonthlyDebt);

  let recognizedCoIncome = 0;
  let coDebt = 0;
  let termAge = primaryAge;
  let termAgeSource: "primary" | "younger" = "primary";

  if (input.coBorrower) {
    const coAge = clamp(Math.round(input.coBorrower.age || 0), 20, 60);
    recognizedCoIncome = recognizedIncome(input.coBorrower.monthlyIncome, input.coBorrower.occupation);
    coDebt = Math.max(0, input.coBorrower.existingMonthlyDebt);
    if (coAge < primaryAge) {
      termAge = coAge;
      termAgeSource = "younger";
    }
  }

  const recognizedMonthlyIncome = recognizedPrimaryIncome + recognizedCoIncome;
  const totalExistingMonthlyDebt = primaryDebt + coDebt;
  const dsr = dsrForIncome(recognizedMonthlyIncome);
  const monthlyHousingCapacity = Math.max(
    0,
    recognizedMonthlyIncome * dsr - totalExistingMonthlyDebt,
  );

  const maxTermYears = maxLoanTermYears(termAge);
  const defaultTerm = defaultLoanTermYears(maxTermYears);
  const requestedTerm = input.loanTermYears == null ? defaultTerm : Math.round(input.loanTermYears);
  const selectedTermYears = clamp(requestedTerm, MIN_LOAN_TERM_YEARS, maxTermYears);

  const maxLoanAmount = roundMoney(
    presentValueAnnuity(monthlyHousingCapacity, ASSESSMENT_RATE, selectedTermYears),
  );
  const conservativeLoanAmount = roundMoney(
    presentValueAnnuity(monthlyHousingCapacity, CONSERVATIVE_RATE, selectedTermYears),
  );
  const standardLoanAmount = roundMoney(
    presentValueAnnuity(monthlyHousingCapacity, STANDARD_RATE, selectedTermYears),
  );
  const promoInstallment = roundMoney(
    monthlyPaymentFromPrincipal(maxLoanAmount, PROMO_RATE, selectedTermYears),
  );
  const longTermInstallment = roundMoney(
    monthlyPaymentFromPrincipal(maxLoanAmount, ASSESSMENT_RATE, selectedTermYears),
  );

  const highIncomeDsrUpsideLoan =
    recognizedMonthlyIncome >= 70_000
      ? roundMoney(
          presentValueAnnuity(
            Math.max(0, recognizedMonthlyIncome * 0.7 - totalExistingMonthlyDebt),
            ASSESSMENT_RATE,
            selectedTermYears,
          ),
        )
      : null;

  const termComparison = feasibleComparisonTerms(maxTermYears, selectedTermYears).map((years) => ({
    years,
    loanAmount: roundMoney(presentValueAnnuity(monthlyHousingCapacity, ASSESSMENT_RATE, years)),
    monthlyInstallment: roundMoney(monthlyHousingCapacity),
  }));

  const targetHousePrice =
    input.targetHousePrice != null && input.targetHousePrice > 0 ? input.targetHousePrice : null;
  const houseFit = targetHousePrice
    ? evaluateHouseFit(targetHousePrice, input.homeOrder, maxLoanAmount)
    : null;

  const status = resolveStatus(
    recognizedMonthlyIncome,
    monthlyHousingCapacity,
    totalExistingMonthlyDebt,
    dsr,
    houseFit,
  );

  const dsrBreakdown = buildDsrBreakdown(
    recognizedMonthlyIncome,
    dsr,
    totalExistingMonthlyDebt,
    monthlyHousingCapacity,
  );
  const canEstimateDownPayment = !(
    recognizedMonthlyIncome > 0 &&
    monthlyHousingCapacity <= 0 &&
    maxLoanAmount <= 0
  );
  const approvalGuidance = buildApprovalGuidance(
    recognizedMonthlyIncome,
    dsr,
    totalExistingMonthlyDebt,
    monthlyHousingCapacity,
    maxLoanAmount,
    selectedTermYears,
    houseFit,
  );

  const partial = {
    status,
    recognizedPrimaryIncome,
    recognizedCoIncome,
    recognizedMonthlyIncome,
    totalExistingMonthlyDebt,
    dsr,
    dsrPercent: Math.round(dsr * 100),
    monthlyHousingCapacity,
    termAge,
    termAgeSource,
    maxTermYears,
    selectedTermYears,
    defaultTermYears: defaultTerm,
    maxLoanAmount,
    conservativeLoanAmount,
    standardLoanAmount,
    promoInstallment,
    longTermInstallment,
    highIncomeDsrUpsideLoan,
    termComparison,
    houseFit,
    dsrBreakdown,
    canEstimateDownPayment,
    approvalGuidance,
  };

  return {
    ...partial,
    statusLabel: statusLabel(status, approvalGuidance.debtEqualsDsrCap),
    tips: buildTips(partial, input),
  };
}
