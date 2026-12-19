import "./style.css";
import {
  assessHomeLoan,
  defaultLoanTermYears,
  ltvPolicy,
  maxLoanTermYears,
  OCCUPATION_LABELS,
  type AssessmentInput,
  type AssessmentResult,
  type HomeOrder,
  type Occupation,
} from "./calc";
import {
  formatBaht,
  formatBahtPerMonth,
  formatMoneyInput,
  formatNumber,
  parseMoneyInput,
} from "./format";
import {
  approvalGuidanceItems,
  downPaymentDisplay,
  dsrQuotaLabel,
  zeroLoanExplanation,
} from "./guidance";
import { buildLineSummary } from "./summary";

const INCOME_PRESETS = [25_000, 35_000, 45_000, 60_000, 80_000, 100_000];
const LINE_URL = "https://line.me/R/ti/p/@theagentproperty";
const PHONE_TEL = "tel:0836498792";

interface FormState {
  income: number;
  occupation: Occupation;
  age: number;
  debt: number;
  hasCoBorrower: boolean;
  coIncome: number;
  coOccupation: Occupation;
  coAge: number;
  coDebt: number;
  homeOrder: HomeOrder;
  housePrice: number;
  term: number;
  termTouched: boolean;
}

const state: FormState = {
  income: 45_000,
  occupation: "employee",
  age: 32,
  debt: 5_000,
  hasCoBorrower: false,
  coIncome: 30_000,
  coOccupation: "employee",
  coAge: 30,
  coDebt: 0,
  homeOrder: "first",
  housePrice: 0,
  term: 30,
  termTouched: false,
};

const root = document.querySelector<HTMLDivElement>("#app");
if (!root) {
  throw new Error("ไม่พบจุดเริ่มต้นของหน้าเว็บ");
}
const app: HTMLDivElement = root;

function currentMaxTerm(): number {
  const primaryMax = maxLoanTermYears(state.age);
  if (!state.hasCoBorrower) return primaryMax;
  return Math.max(primaryMax, maxLoanTermYears(state.coAge));
}

function syncTermWithAge(): void {
  const maxTerm = currentMaxTerm();
  if (!state.termTouched) {
    state.term = defaultLoanTermYears(maxTerm);
    return;
  }
  state.term = Math.min(Math.max(5, state.term), maxTerm);
}

function currentInput(): AssessmentInput {
  return {
    primary: {
      monthlyIncome: state.income,
      occupation: state.occupation,
      age: state.age,
      existingMonthlyDebt: state.debt,
    },
    coBorrower: state.hasCoBorrower
      ? {
          monthlyIncome: state.coIncome,
          occupation: state.coOccupation,
          age: state.coAge,
          existingMonthlyDebt: state.coDebt,
        }
      : null,
    homeOrder: state.homeOrder,
    targetHousePrice: state.housePrice > 0 ? state.housePrice : null,
    loanTermYears: state.term,
  };
}

function occupationButtons(selected: Occupation, group: string): string {
  const items: Array<{ id: Occupation; note: string }> = [
    { id: "employee", note: "รับรองรายได้ประมาณ 100%" },
    { id: "government", note: "รับรองรายได้ประมาณ 100%" },
    { id: "business", note: "ประเมินรายได้สุทธิหลังหักต้นทุนราว 75%" },
    { id: "freelance", note: "ประเมินรายได้สุทธิราว 70%" },
  ];

  return items
    .map(
      (item) => `
        <button type="button" class="choice ${selected === item.id ? "active" : ""}" data-occupation-group="${group}" data-occupation="${item.id}">
          ${OCCUPATION_LABELS[item.id]}
          <small>${item.note}</small>
        </button>
      `,
    )
    .join("");
}

function homeOrderButtons(): string {
  const items: Array<{ id: HomeOrder; title: string; note: string }> = [
    {
      id: "first",
      title: "บ้านหลังแรก",
      note: "LTV สูงสุด 90–100% หากราคาไม่เกิน 10 ล้านบาท และ 90% หากตั้งแต่ 10 ล้านบาทขึ้นไป",
    },
    { id: "second", title: "บ้านหลังที่ 2", note: "LTV ประมาณ 80–90%" },
    { id: "thirdPlus", title: "บ้านหลังที่ 3 ขึ้นไป", note: "LTV ประมาณ 70%" },
  ];

  return items
    .map(
      (item) => `
        <button type="button" class="choice ${state.homeOrder === item.id ? "active" : ""}" data-home-order="${item.id}">
          ${item.title}
          <small>${item.note}</small>
        </button>
      `,
    )
    .join("");
}

function dsrBreakdownMarkup(result: AssessmentResult): string {
  return `
    <article class="card dsr-box">
      <h2>วิธีคิดความสามารถผ่อนบ้าน</h2>
      <p class="section-lead">ใช้สูตรง่าย ๆ จากรายได้ที่ธนาคารรับรอง เกณฑ์ DSR และภาระหนี้เดิม</p>
      <ol class="dsr-formula">
        <li>
          <span>โควตาภาระหนี้รวมสูงสุด (${dsrQuotaLabel(result)})</span>
          <strong>${formatBahtPerMonth(result.dsrBreakdown.maxDebtQuota)}</strong>
        </li>
        <li>
          <span>หักภาระหนี้เดิม</span>
          <strong>${formatBahtPerMonth(result.dsrBreakdown.existingMonthlyDebt)}</strong>
        </li>
        <li>
          <span>คงเหลือความสามารถผ่อนบ้าน</span>
          <strong>${formatBahtPerMonth(result.dsrBreakdown.remainingHousingCapacity)}</strong>
        </li>
      </ol>
    </article>
  `;
}

function approvalGuidanceMarkup(result: AssessmentResult): string {
  const items = approvalGuidanceItems(result);
  if (items.length === 0) return "";
  return `
    <article class="card guidance-box">
      <h2>แนวทางเพิ่มโอกาสกู้ผ่าน</h2>
      <p class="section-lead">ตัวเลขด้านล่างคำนวณจากข้อมูลที่กรอก เพื่อให้เห็นทางเลือกถัดไปได้ชัดขึ้น</p>
      <ul>
        ${items.map((item) => `<li>${item}</li>`).join("")}
      </ul>
    </article>
  `;
}

function resultsMarkup(result: AssessmentResult): string {
  const zeroLoanNote = zeroLoanExplanation(result);
  const downPaymentText = downPaymentDisplay(result);
  return `
    <article class="card result-hero">
      <div class="status-badge status-${result.status}">${result.statusLabel}</div>
      <p class="loan-amount">${formatBaht(result.maxLoanAmount)}</p>
      <p class="loan-caption">วงเงินกู้เบื้องต้น ประเมินที่อัตรา 6.5% ต่อปี ระยะเวลา ${result.selectedTermYears} ปี</p>
      ${zeroLoanNote ? `<p class="note zero-loan-note">${zeroLoanNote}</p>` : ""}
      <div class="metric-grid">
        <div class="metric">
          <span>รายได้ที่ธนาคารรับรอง</span>
          <strong>${formatBahtPerMonth(result.recognizedMonthlyIncome)}</strong>
        </div>
        <div class="metric">
          <span>เกณฑ์ DSR</span>
          <strong>${result.dsrPercent}%</strong>
        </div>
        <div class="metric">
          <span>ผ่อนบ้านได้ต่อเดือน</span>
          <strong>${formatBaht(result.monthlyHousingCapacity)}</strong>
        </div>
        <div class="metric">
          <span>ภาระหนี้เดิมรวม</span>
          <strong>${formatBahtPerMonth(result.totalExistingMonthlyDebt)}</strong>
        </div>
      </div>
    </article>

    ${dsrBreakdownMarkup(result)}

    ${
      result.maxLoanAmount > 0
        ? `<article class="card range-box">
      <h2>วงเงินกู้โดยประมาณ</h2>
      <p class="section-lead">ช่วงอนุรักษ์นิยมที่ 7.0% ถึงอัตรามาตรฐานที่ 6.0% ต่อปี</p>
      <div class="soft-panel" style="margin-top:12px">
        <span>ช่วงวงเงินที่ธนาคารอาจพิจารณา</span>
        <strong>${formatNumber(result.conservativeLoanAmount)} – ${formatNumber(result.standardLoanAmount)} บาท</strong>
      </div>
      ${
        result.highIncomeDsrUpsideLoan
          ? `<p class="note" style="margin-top:10px">หากธนาคารพิจารณา DSR ได้ถึง 70% สำหรับรายได้สูง วงเงินอาจขึ้นไปได้ราว ${formatBaht(result.highIncomeDsrUpsideLoan)}</p>`
          : ""
      }
    </article>

    <article class="card installment-box">
      <h2>ค่างวดโดยประมาณ</h2>
      <div class="two-col" style="margin-top:12px">
        <div class="soft-panel">
          <span>ช่วงโปรโมชัน 3 ปีแรก (~3.5% ต่อปี)</span>
          <strong>${formatBahtPerMonth(result.promoInstallment)}</strong>
        </div>
        <div class="soft-panel">
          <span>ระยะยาว (~6.5% ต่อปี)</span>
          <strong>${formatBahtPerMonth(result.longTermInstallment)}</strong>
        </div>
      </div>
      <p class="note" style="margin-top:10px">ช่วงโปรโมชันมักใช้อัตราดอกเบี้ยต่ำในช่วง 3 ปีแรก จากนั้นค่างวดจะปรับตามอัตราดอกเบี้ยลอยตัวของธนาคาร</p>
    </article>

    <article class="card">
      <h2>เปรียบเทียบตามระยะเวลากู้</h2>
      <p class="section-lead">ใช้ความสามารถในการผ่อนต่อเดือนชุดเดียวกัน และอัตราประเมิน 6.5% ต่อปี</p>
      <div class="table-wrap" style="margin-top:8px">
        <table>
          <thead>
            <tr>
              <th>ระยะเวลา</th>
              <th>วงเงินกู้</th>
              <th>ค่างวด/เดือน</th>
            </tr>
          </thead>
          <tbody>
            ${result.termComparison
              .map(
                (row) => `
                  <tr>
                    <td>${row.years} ปี${row.years === result.selectedTermYears ? " · ที่เลือก" : ""}</td>
                    <td>${formatNumber(row.loanAmount)}</td>
                    <td>${formatNumber(row.monthlyInstallment)}</td>
                  </tr>
                `,
              )
              .join("")}
          </tbody>
        </table>
      </div>
    </article>`
        : ""
    }

    ${
      result.houseFit
        ? `<article class="card house-box">
            <h2>เทียบกับราคาบ้านที่สนใจ</h2>
            <div class="metric-grid">
              <div class="metric">
                <span>ราคาบ้าน</span>
                <strong>${formatBaht(result.houseFit.targetHousePrice)}</strong>
              </div>
              <div class="metric">
                <span>เกณฑ์ LTV</span>
                <strong>${result.houseFit.ltv.label}</strong>
              </div>
              <div class="metric">
                <span>วงเงินตาม LTV สูงสุด</span>
                <strong>${formatBaht(result.houseFit.maxLoanByLtv)}</strong>
              </div>
              <div class="metric ${result.canEstimateDownPayment ? "" : "metric-wide"}">
                <span>เงินดาวน์โดยประมาณ</span>
                <strong>${downPaymentText ?? ""}</strong>
              </div>
            </div>
            ${
              result.canEstimateDownPayment
                ? `<p class="note" style="margin-top:12px">
              ${
                result.houseFit.fits
                  ? "วงเงินจากรายได้ครอบคลุมราคาบ้านตามเกณฑ์ LTV แล้ว จึงมีโอกาสยื่นกู้ได้หากเอกสารและราคาประเมินผ่านเกณฑ์"
                  : result.houseFit.close
                    ? "วงเงินใกล้เคียงเกณฑ์ อาจต้องเตรียมเงินดาวน์เพิ่ม หรือปรับรายละเอียดผู้กู้ก่อนยื่นจริง"
                    : `ยังมีส่วนต่างประมาณ ${formatBaht(result.houseFit.gapToLtvLoan)} เมื่อเทียบกับวงเงินขั้นต่ำตาม LTV แนะนำให้เพิ่มเงินดาวน์ ลดงบประมาณบ้าน หรือเพิ่มผู้กู้ร่วม`
              }
            </p>`
                : ""
            }
          </article>`
        : ""
    }

    ${approvalGuidanceMarkup(result)}

    <article class="card tips-box">
      <h2>คำแนะนำเบื้องต้น</h2>
      <ul>
        ${result.tips.map((tip) => `<li>${tip}</li>`).join("")}
      </ul>
    </article>

    <article class="card cta-box">
      <h2>ให้ทีม The Agent Property ช่วยดูต่อ</h2>
      <p class="section-lead">คัดลอกสรุปผล แล้วส่งให้ทีมงานทาง LINE เพื่อรับคำแนะนำเรื่องบ้านและแนวทางยื่นกู้</p>
      <button type="button" class="btn btn-gold" id="copy-summary">คัดลอกสรุปผลส่งให้ทีมงานทาง LINE</button>
      <p class="copy-status" id="copy-status"></p>
      <a class="btn btn-line" href="${LINE_URL}" target="_blank" rel="noopener noreferrer">ทัก LINE OA @theagentproperty</a>
      <a class="btn btn-ghost" href="${PHONE_TEL}">โทรปรึกษา 083-649-8792</a>
    </article>

    <article class="card disclaimer">
      ผลลัพธ์เป็นการประเมินเบื้องต้นตามเกณฑ์ทั่วไปของธนาคารในประเทศไทย วงเงินอนุมัติจริงขึ้นอยู่กับประวัติเครดิตบูโร (NCB) เอกสารรายได้ นโยบายของแต่ละธนาคาร และราคาประเมินหลักทรัพย์
    </article>
  `;
}

function renderShell(): void {
  app.innerHTML = `
    <div class="app-shell">
      <header class="hero">
        <div class="brand-row">
          <div class="brand-mark">
            <div class="brand-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
                <path d="M4 11.2 12 5l8 6.2V19a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1v-7.8Z" fill="#DFCBA7"/>
                <path d="M10 20v-6h4v6" fill="#2A468B"/>
              </svg>
            </div>
            <div>
              <div class="brand-name">The Agent Property</div>
              <div class="brand-sub">ที่ปรึกษาซื้อบ้านและสินเชื่อ</div>
            </div>
          </div>
        </div>
        <h1>ประเมินสินเชื่อบ้านเบื้องต้น</h1>
        <p>กรอกข้อมูลสั้น ๆ เพื่อดูความสามารถในการผ่อน วงเงินกู้โดยประมาณ และความพร้อมยื่นกู้ ตามเกณฑ์ทั่วไปของธนาคารในประเทศไทย</p>
        <div class="hero-pills">
          <span class="pill">ไม่ต้องสมัครสมาชิก</span>
          <span class="pill">ไม่เก็บเลขบัตรประชาชน</span>
          <span class="pill">คำนวณทันทีบนมือถือ</span>
        </div>
      </header>

      <div class="layout">
        <form class="card" id="loan-form" novalidate>
          <h2>ข้อมูลสำหรับประเมิน</h2>
          <p class="section-lead">ปรับตัวเลขได้ทันที ระบบจะคำนวณผลใหม่ให้อัตโนมัติ</p>

          <div class="field">
            <label for="income">รายได้รวมต่อเดือนของผู้กู้หลัก</label>
            <div class="input-suffix">
              <input class="money-input" id="income" inputmode="numeric" autocomplete="off" value="${formatMoneyInput(state.income)}" />
              <span>บาท</span>
            </div>
            <div class="chips" id="income-chips">
              ${INCOME_PRESETS.map(
                (value) =>
                  `<button type="button" class="chip ${state.income === value ? "active" : ""}" data-income-preset="${value}">${formatNumber(value)}</button>`,
              ).join("")}
            </div>
            <div class="slider-row">
              <input id="income-slider" type="range" min="15000" max="200000" step="1000" value="${Math.min(200000, Math.max(15000, state.income || 15000))}" />
              <div class="age-value" id="income-slider-value">${formatNumber(state.income)}</div>
            </div>
          </div>

          <div class="field">
            <div class="field-label">ประเภทอาชีพ</div>
            <div class="choice-grid occupations" id="primary-occupations">
              ${occupationButtons(state.occupation, "primary")}
            </div>
            <p class="hint" style="margin-top:8px">เจ้าของกิจการและอาชีพอิสระ ธนาคารมักใช้รายได้สุทธิหลังหักต้นทุน จึงประเมินต่ำกว่ารายได้ที่กรอกเล็กน้อย</p>
          </div>

          <div class="field">
            <label for="age">อายุผู้กู้หลัก</label>
            <div class="slider-row">
              <input id="age" type="range" min="20" max="60" step="1" value="${state.age}" />
              <div class="age-value" id="age-value">${state.age} ปี</div>
            </div>
            <p class="hint">ระยะเวลากู้สูงสุดโดยทั่วไปคือไม่เกิน 35 ปี และอายุผู้กู้เมื่อครบสัญญาไม่เกิน 65 ปี บางธนาคารอาจขยายถึงอายุ 70 ปี หรือระยะเวลากู้ 40 ปี</p>
          </div>

          <div class="field">
            <label for="debt">ภาระหนี้ผ่อนต่อเดือนที่มีอยู่เดิม</label>
            <div class="input-suffix">
              <input class="money-input" id="debt" inputmode="numeric" autocomplete="off" value="${formatMoneyInput(state.debt)}" placeholder="0" />
              <span>บาท</span>
            </div>
            <p class="hint">เช่น ค่างวดรถ บัตรเครดิต และสินเชื่ออื่น ๆ บัตรเครดิตทั่วไปคิดภาระขั้นต่ำราว 5–10% ของยอดค้าง</p>
          </div>

          <div class="field">
            <div class="toggle-row">
              <div>
                <div class="field-label" style="margin:0">ผู้กู้ร่วม (ไม่บังคับ)</div>
                <p class="hint">รวมรายได้และภาระหนี้ เพื่อประเมินวงเงินที่สูงขึ้น</p>
              </div>
              <button type="button" class="toggle" id="coborrower-toggle" aria-pressed="${state.hasCoBorrower}">
                ${state.hasCoBorrower ? "เปิดอยู่" : "เพิ่ม"}
              </button>
            </div>
            <div class="coborrower-panel" id="coborrower-panel" ${state.hasCoBorrower ? "" : "hidden"}>
              <div class="field">
                <label for="co-income">รายได้ต่อเดือนของผู้กู้ร่วม</label>
                <div class="input-suffix">
                  <input class="money-input" id="co-income" inputmode="numeric" autocomplete="off" value="${formatMoneyInput(state.coIncome)}" />
                  <span>บาท</span>
                </div>
              </div>
              <div class="field">
                <div class="field-label">ประเภทอาชีพผู้กู้ร่วม</div>
                <div class="choice-grid occupations" id="co-occupations">
                  ${occupationButtons(state.coOccupation, "co")}
                </div>
              </div>
              <div class="field">
                <label for="co-age">อายุผู้กู้ร่วม</label>
                <div class="slider-row">
                  <input id="co-age" type="range" min="20" max="60" step="1" value="${state.coAge}" />
                  <div class="age-value" id="co-age-value">${state.coAge} ปี</div>
                </div>
              </div>
              <div class="field">
                <label for="co-debt">ภาระหนี้เดิมต่อเดือนของผู้กู้ร่วม</label>
                <div class="input-suffix">
                  <input class="money-input" id="co-debt" inputmode="numeric" autocomplete="off" value="${formatMoneyInput(state.coDebt)}" placeholder="0" />
                  <span>บาท</span>
                </div>
              </div>
            </div>
          </div>

          <div class="field">
            <div class="field-label">จำนวนสัญญาหรือบ้านที่กู้</div>
            <div class="choice-grid" id="home-order-choices">
              ${homeOrderButtons()}
            </div>
            <p class="hint" id="ltv-hint" style="margin-top:8px"></p>
          </div>

          <div class="field">
            <label for="house-price">ราคาบ้านที่สนใจ (ไม่บังคับ)</label>
            <div class="input-suffix">
              <input class="money-input" id="house-price" inputmode="numeric" autocomplete="off" value="${formatMoneyInput(state.housePrice)}" placeholder="เช่น 3,500,000" />
              <span>บาท</span>
            </div>
          </div>

          <div class="field">
            <label for="term">ระยะเวลากู้</label>
            <div class="slider-row">
              <input id="term" type="range" min="5" max="35" step="1" value="${state.term}" />
              <div class="term-value" id="term-value">${state.term} ปี</div>
            </div>
            <p class="hint" id="term-hint"></p>
          </div>
        </form>

        <section class="results" id="results" aria-live="polite"></section>
      </div>

      <p class="footer-note">The Agent Property · LINE OA @theagentproperty · โทร 083-649-8792</p>
    </div>

    <div class="sticky-bar" id="sticky-bar"></div>
  `;

  bindEvents();
  refresh();
}

function setText(id: string, value: string): void {
  const node = document.querySelector(`#${id}`);
  if (node) node.textContent = value;
}

function refreshChoiceStates(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-income-preset]").forEach((button) => {
    button.classList.toggle("active", Number(button.dataset.incomePreset) === state.income);
  });
  document.querySelectorAll<HTMLButtonElement>("[data-occupation-group='primary']").forEach((button) => {
    button.classList.toggle("active", button.dataset.occupation === state.occupation);
  });
  document.querySelectorAll<HTMLButtonElement>("[data-occupation-group='co']").forEach((button) => {
    button.classList.toggle("active", button.dataset.occupation === state.coOccupation);
  });
  document.querySelectorAll<HTMLButtonElement>("[data-home-order]").forEach((button) => {
    button.classList.toggle("active", button.dataset.homeOrder === state.homeOrder);
  });
}

function refresh(): void {
  syncTermWithAge();
  const input = currentInput();
  const result = assessHomeLoan(input);
  const ltv = ltvPolicy(state.homeOrder, state.housePrice > 0 ? state.housePrice : null);
  const termNote =
    result.termAgeSource === "younger"
      ? `ใช้ผู้กู้ที่อายุน้อยกว่า (${result.termAge} ปี) ในการคำนวณระยะเวลากู้สูงสุด`
      : "ใช้ผู้กู้หลักในการคำนวณระยะเวลากู้สูงสุด";

  const incomeSlider = document.querySelector<HTMLInputElement>("#income-slider");
  if (incomeSlider) {
    incomeSlider.value = String(Math.min(200000, Math.max(15000, state.income || 15000)));
  }
  setText("income-slider-value", formatNumber(state.income));
  setText("age-value", `${state.age} ปี`);
  setText("co-age-value", `${state.coAge} ปี`);
  setText("term-value", `${state.term} ปี`);
  setText("ltv-hint", `เกณฑ์ LTV ของ ธปท. โดยประมาณสำหรับกรณีนี้: ${ltv.label}`);
  setText(
    "term-hint",
    `ค่าเริ่มต้นสูงสุด 30 ปี หรือเท่าระยะเวลาสูงสุดตามอายุ ${termNote} ขณะนี้กู้ได้นานสุด ${result.maxTermYears} ปี`,
  );

  const termSlider = document.querySelector<HTMLInputElement>("#term");
  if (termSlider) {
    termSlider.max = String(result.maxTermYears);
    termSlider.value = String(state.term);
  }

  const toggle = document.querySelector<HTMLButtonElement>("#coborrower-toggle");
  if (toggle) {
    toggle.setAttribute("aria-pressed", String(state.hasCoBorrower));
    toggle.textContent = state.hasCoBorrower ? "เปิดอยู่" : "เพิ่ม";
  }
  const panel = document.querySelector<HTMLElement>("#coborrower-panel");
  if (panel) panel.hidden = !state.hasCoBorrower;

  refreshChoiceStates();

  const results = document.querySelector("#results");
  if (results) results.innerHTML = resultsMarkup(result);

  const sticky = document.querySelector("#sticky-bar");
  if (sticky) {
    sticky.innerHTML = `
      <div>
        <small>วงเงินกู้เบื้องต้น</small>
        <strong>${formatBaht(result.maxLoanAmount)}</strong>
      </div>
      <a href="#results">ดูผลประเมิน</a>
    `;
  }

  bindResultsEvents();
}

function bindMoneyInput(id: string, setter: (value: number) => void): void {
  const input = document.querySelector<HTMLInputElement>(`#${id}`);
  if (!input) return;
  input.addEventListener("input", () => {
    const value = parseMoneyInput(input.value);
    setter(value);
    const formatted = formatMoneyInput(value);
    input.value = formatted;
    const caret = formatted.length;
    input.setSelectionRange(caret, caret);
    refresh();
  });
}

function bindResultsEvents(): void {
  document.querySelector("#copy-summary")?.addEventListener("click", async () => {
    const summary = buildLineSummary(currentInput(), assessHomeLoan(currentInput()));
    const status = document.querySelector("#copy-status");
    try {
      await navigator.clipboard.writeText(summary);
      if (status) status.textContent = "คัดลอกแล้ว";
    } catch {
      const helper = document.createElement("textarea");
      helper.value = summary;
      document.body.appendChild(helper);
      helper.select();
      document.execCommand("copy");
      helper.remove();
      if (status) status.textContent = "คัดลอกแล้ว";
    }
  });
}

function bindEvents(): void {
  bindMoneyInput("income", (value) => {
    state.income = value;
  });
  bindMoneyInput("debt", (value) => {
    state.debt = value;
  });
  bindMoneyInput("co-income", (value) => {
    state.coIncome = value;
  });
  bindMoneyInput("co-debt", (value) => {
    state.coDebt = value;
  });
  bindMoneyInput("house-price", (value) => {
    state.housePrice = value;
  });

  document.querySelector("#income-slider")?.addEventListener("input", (event) => {
    state.income = Number((event.target as HTMLInputElement).value);
    const incomeInput = document.querySelector<HTMLInputElement>("#income");
    if (incomeInput) incomeInput.value = formatMoneyInput(state.income);
    refresh();
  });

  document.querySelector("#age")?.addEventListener("input", (event) => {
    state.age = Number((event.target as HTMLInputElement).value);
    refresh();
  });

  document.querySelector("#co-age")?.addEventListener("input", (event) => {
    state.coAge = Number((event.target as HTMLInputElement).value);
    refresh();
  });

  document.querySelector("#term")?.addEventListener("input", (event) => {
    state.termTouched = true;
    state.term = Number((event.target as HTMLInputElement).value);
    refresh();
  });

  document.querySelector("#income-chips")?.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-income-preset]");
    if (!button) return;
    state.income = Number(button.dataset.incomePreset);
    const incomeInput = document.querySelector<HTMLInputElement>("#income");
    if (incomeInput) incomeInput.value = formatMoneyInput(state.income);
    refresh();
  });

  document.querySelector("#primary-occupations")?.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-occupation]");
    if (!button?.dataset.occupation) return;
    state.occupation = button.dataset.occupation as Occupation;
    refresh();
  });

  document.querySelector("#co-occupations")?.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-occupation]");
    if (!button?.dataset.occupation) return;
    state.coOccupation = button.dataset.occupation as Occupation;
    refresh();
  });

  document.querySelector("#home-order-choices")?.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-home-order]");
    if (!button?.dataset.homeOrder) return;
    state.homeOrder = button.dataset.homeOrder as HomeOrder;
    refresh();
  });

  document.querySelector("#coborrower-toggle")?.addEventListener("click", () => {
    state.hasCoBorrower = !state.hasCoBorrower;
    refresh();
  });
}

renderShell();
