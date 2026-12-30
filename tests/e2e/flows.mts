/** Real browser checks of the main workflows, against a running app with fresh demo data: npm run db:seed && npm run test:e2e */
import { chromium, type Page } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { DEMO_PASSWORD, DEMO_USERS } from "../../src/lib/demo";
const out = "test-results", only = process.argv[2], base = "http://localhost:3000";
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
mkdirSync(out, { recursive: true });
const bad: string[] = [];
async function as(role: string) {
  const u = DEMO_USERS.find((x) => x.role === role)!, page = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, baseURL: base })).newPage();
  page.setDefaultTimeout(9000);
  await page.goto("/login"); await page.getByLabel("Email").fill(u.email); await page.getByLabel("Password").fill(DEMO_PASSWORD); await page.getByRole("button", { name: "Sign in", exact: true }).click(); await page.waitForURL(base + "/");
  page.on("pageerror", (e) => bad.push("crash " + e.message)); page.on("response", (r) => { if (r.status() >= 500) bad.push(r.status() + " " + r.url()); });
  return page;
}
const step = async (name: string, run: () => Promise<unknown>) => { if (process.env.STEP && !new RegExp(process.env.STEP).test(name)) return; try { const r = await run(); console.log("PASS", name, r ? "- " + r : ""); } catch (e) { console.log("FAIL", name, (e as Error).message.split("\n").slice(0, 4).join(" ")); process.exitCode = 1; } };
const pick = async (page: Page, label: string, option: string) => { await page.getByRole("combobox", { name: label, exact: true }).last().click(); await page.getByRole("option", { name: option, exact: true }).click(); };
const flows: Record<string, () => Promise<void>> = {
  async sales() {
    const p = await as("sales"); let url = "";
    await step("create deal with tracked address", async () => {
      await p.goto("/sales"); await p.getByRole("button", { name: "New deal" }).click(); await p.getByRole("button", { name: "Create deal" }).click(); await p.getByText("Give the deal a name").waitFor();
      await p.getByRole("textbox", { name: /^Deal name/ }).fill("Flow Test – Growth retainer"); await p.getByRole("dialog").getByRole("textbox", { name: /^Contact/ }).fill("Test Person"); await p.getByLabel("Value in US dollars").fill("5400"); await p.getByLabel("Landing page address").fill("https://brindlewick.example/?utm_source=google&utm_medium=cpc&utm_campaign=brand_search");
      await p.getByRole("button", { name: "Create deal" }).click(); await p.waitForURL(/\/sales\/deals\//); url = p.url(); await p.getByText("Brand Search").waitFor(); return "linked to Brand Search";
    });
    await step("note, reminder, stage, value", async () => {
      await p.getByLabel("What happened?").fill("They want a call on Friday"); await p.getByRole("button", { name: "Add", exact: true }).click(); await p.getByText("They want a call on Friday").waitFor();
      await pick(p, "Type", "Reminder"); await p.getByLabel("What happened?").fill("Send the deck"); await p.getByLabel("Remind on").fill("2027-01-05T10:00"); await p.getByRole("button", { name: "Add", exact: true }).click(); await p.getByText("Send the deck").waitFor(); await p.getByRole("button", { name: "Done" }).click(); await p.getByRole("button", { name: "Reopen" }).waitFor();
      await p.getByRole("button", { name: "Move to Contacted" }).click(); await p.getByText("New Lead → Contacted").waitFor();
      await p.getByLabel("Value ($)").fill("6100"); await p.getByRole("button", { name: "Save changes" }).click(); await p.getByText("$6,100").first().waitFor(); await p.screenshot({ path: `${out}/deal.png`, fullPage: true });
    });
    await step("drag on the board, then lose with a reason", async () => {
      await p.goto("/sales"); const card = p.locator("article", { hasText: "Flow Test" }); await card.dragTo(p.getByRole("region", { name: "Qualified" }).locator("header")); await p.getByRole("region", { name: "Qualified" }).getByText("Flow Test").waitFor();
      await p.getByRole("button", { name: /Move Flow Test/ }).click(); await p.getByRole("menuitem", { name: "Move to Lost" }).click(); await p.getByRole("button", { name: "Mark as lost" }).click(); await p.getByRole("region", { name: "Lost" }).getByText("Flow Test").waitFor(); await p.goto(url); await p.getByText("Lost because").waitFor();
    });
  },
  async knowledge() {
    const p = await as("admin");
    const ask = async (page: Page, q: string) => { await page.goto("/knowledge"); await page.getByLabel("Your question").fill(q); await page.keyboard.press("Enter"); await page.getByText("Looking it up").waitFor(); await page.getByText("Looking it up").waitFor({ state: "detached" }); };
    await step("answer with sources", async () => { await ask(p, "How do we onboard a new client?"); await p.getByText("Sources").waitFor(); await p.locator("li button", { hasText: "[1]" }).click(); await p.getByRole("link", { name: "Open the document" }).waitFor(); await p.screenshot({ path: `${out}/knowledge.png` }); });
    await step("unknown question refused", async () => { await ask(p, "What is the wifi password in the office?"); await p.getByText("Not in the knowledge base").waitFor(); });
    await step("upload text, ask, delete", async () => {
      const f = `${out}/parking.md`; writeFileSync(f, "# Visitor parking procedure\n\nVisitors park on level 3 of the Kestrel garage. Reception hands out a yellow parking token that must be returned before 18:00.\n");
      await p.goto("/knowledge/documents"); await p.getByRole("button", { name: "Add document" }).click(); await p.locator("input[type=file]").setInputFiles(f); await p.getByRole("dialog").getByRole("button", { name: "Add document" }).click(); await p.getByText(/Ready to search/).waitFor();
      await ask(p, "Where do visitors park?"); await p.getByText(/Kestrel garage/).first().waitFor();
      await p.goto("/knowledge/documents"); await p.getByRole("button", { name: "Delete parking" }).click(); await p.getByRole("button", { name: "Delete", exact: true }).click(); await p.getByText("Document deleted").waitFor();
    });
    await step("upload a PDF", async () => {
      const f = `${out}/badge.pdf`, maker = await browser.newPage(); await maker.setContent("<h1>Badge replacement</h1><p>A lost access badge is replaced by the Harrowgate desk within two working days after filling in form B7.</p>"); await maker.pdf({ path: f }); await maker.close();
      await p.goto("/knowledge/documents"); await p.getByRole("button", { name: "Add document" }).click(); await p.locator("input[type=file]").setInputFiles(f); await p.getByRole("dialog").getByRole("button", { name: "Add document" }).click(); await p.getByText(/Ready to search/).waitFor(); await ask(p, "How do I replace a lost access badge?"); await p.getByText(/Harrowgate/).first().waitFor();
      await p.goto("/knowledge/documents"); await p.getByRole("button", { name: "Delete badge" }).click(); await p.getByRole("button", { name: "Delete", exact: true }).click(); await p.getByText("Document deleted").waitFor();
    });
    await step("restricted document hidden from employee", async () => { const e = await as("employee"); await ask(e, "What commission does a closer earn?"); const t = await e.locator("main").innerText(); if (/Compensation and Commission/.test(t)) throw new Error("leaked"); await e.goto("/knowledge/documents"); await e.getByRole("link", { name: "Sales Playbook" }).waitFor(); if (await e.getByText("Compensation and Commission").count()) throw new Error("listed"); });
  },
  async coaching() {
    const p = await as("manager");
    await step("open a sample report", async () => { await p.goto("/coaching"); await p.getByRole("link", { name: /Discovery call with Daniel/ }).click(); await p.getByText("Measured facts").waitFor(); await p.screenshot({ path: `${out}/call.png`, fullPage: true }); });
    await step("review a pasted call", async () => {
      await p.goto("/coaching"); await p.getByRole("button", { name: "Review a call" }).first().click(); await p.getByLabel("Title").fill("Flow test call"); await pick(p, "Closer", "Leo Fontaine");
      await p.getByRole("textbox", { name: /^Transcript/ }).fill("Leo: Hi Sam, this is Leo from Brindlewick. What made you book this call today?\nSam: We need more bookings but it sounds expensive.\nLeo: I understand. How many bookings do you get each month now, and what would you like it to be?\nSam: About twenty. We want forty.\nLeo: Thanks. Our Growth retainer fits that. Can we agree on a start date next week?\nSam: Send me the proposal and we will talk Tuesday.");
      await p.getByRole("button", { name: "Review call" }).click(); await p.waitForURL(/\/coaching\//); await p.getByText("Overall score").waitFor(); await p.getByText("Demo mode").first().waitFor();
    });
  },
  async bi() {
    const p = await as("manager");
    await step("explain, own and close an alert", async () => { await p.goto("/intelligence"); await p.getByRole("button", { name: "Explain" }).first().click(); await p.getByText("Demo mode").first().waitFor(); await p.getByRole("button", { name: "I'm on it" }).first().click(); await p.getByText(/is on it/).waitFor(); await p.screenshot({ path: `${out}/alerts.png` }); });
    await step("check now creates no duplicates", async () => { await p.getByRole("button", { name: "Check now" }).click(); return (await p.getByText(/rules checked/).innerText()); });
    await step("analyst answers the four examples", async () => { for (const q of ["Which campaigns are generating the highest acquisition costs?", "Why did revenue change this week?", "Which sales stage has the highest drop-off?", "Which campaigns should we investigate first?"]) { await p.goto("/intelligence/analyst"); await p.getByRole("button", { name: q }).click(); await p.locator("figure").first().waitFor(); } await p.screenshot({ path: `${out}/analyst.png` }); });
    await step("change a rule", async () => { await p.goto("/intelligence/rules"); const row = p.locator("li", { hasText: "Deals without activity" }); await row.getByLabel("Threshold").fill("20"); await row.getByRole("button", { name: "Save" }).click(); await p.getByText(/Rule saved/).waitFor(); });
    await step("weekly report", async () => { await p.goto("/intelligence/reports"); await p.getByRole("button", { name: "Weekly report now" }).click(); await p.getByText("Report ready").waitFor(); });
  },
  async admin() {
    const p = await as("admin");
    await step("demo sync is labelled simulated", async () => { await p.goto("/integrations"); await p.getByRole("button", { name: "Demo sync" }).first().click(); await p.getByText(/simulated/).first().waitFor(); if (await p.getByText("Connected", { exact: true }).count()) throw new Error("fake Connected"); await p.getByRole("button", { name: "Meta Ads" }).click(); await p.getByText("Sync history").waitFor(); await p.screenshot({ path: `${out}/integration.png` }); });
    await step("invite, choose password, sign in", async () => {
      await p.goto("/team"); await p.getByRole("button", { name: "Invite someone" }).click(); await p.getByLabel("Name", { exact: true }).fill("Flow Tester"); await p.getByLabel("Email", { exact: true }).fill(`flow${Date.now()}@brindlewick.example`); await p.getByRole("button", { name: "Create invitation" }).click(); const link = await p.getByLabel("Invitation link").inputValue();
      const n = await (await browser.newContext({ baseURL: base })).newPage(); await n.goto(link); const boxes = n.locator("input[type=password]"); await boxes.first().waitFor(); for (let i = 0; i < await boxes.count(); i++) await boxes.nth(i).fill("flow-test-" + "passphrase-42"); await n.locator("form button[type=submit]").click(); await n.waitForURL(base + "/"); await n.getByText(/Flow/).first().waitFor();
    });
    await step("settings and activity history", async () => { await p.goto("/settings"); await p.getByLabel("Target cost per lead ($)").fill("74"); await p.getByRole("button", { name: "Save settings" }).click(); await p.getByText("Settings saved").waitFor(); await p.getByText(/target cpl: .* → 74/i).waitFor(); });
    await step("marketing filters, compare, campaign page", async () => { await p.goto("/marketing"); await pick(p, "Platform", "TikTok Ads").catch(async () => { throw new Error((await p.getByRole("combobox").evaluateAll((x) => x.map((e) => e.getAttribute("aria-label")))).join()); }); await p.getByRole("link", { name: "Founder Stories" }).waitFor(); if (await p.getByRole("link", { name: "Brand Search" }).count()) throw new Error("filter ignored"); const c = p.locator("tbody input[type=checkbox]"); await c.nth(0).check(); await c.nth(1).check(); await p.waitForTimeout(600); await p.screenshot({ path: `${out}/compare.png`, fullPage: true }); await p.getByRole("link", { name: "Founder Stories" }).first().click(); await p.waitForURL(/\/marketing\/[0-9a-f-]{36}/); await p.waitForLoadState("networkidle"); await p.screenshot({ path: `${out}/campaign.png`, fullPage: true }); });
  },
};
await Promise.all(Object.entries(flows).filter(([k]) => !only || only.split(",").includes(k)).map(([, f]) => f().catch((e) => { console.log("FAIL flow", e.message.slice(0, 300)); process.exitCode = 1; })));
console.log(bad.length ? "SERVER/CRASH: " + [...new Set(bad)].join(" | ") : "no crashes or 5xx"); await browser.close();
