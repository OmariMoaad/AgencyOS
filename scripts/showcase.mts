/** Makes the README screenshots or the client video from the running app with fresh demo data. Needs ffmpeg for the video.
 *  npm run db:seed && npm run showcase -- shots   |   npm run showcase -- video */
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { chromium, type Locator, type Page } from "playwright";
import { DEMO_PASSWORD, DEMO_USERS } from "../src/lib/demo";

const base = "http://localhost:3000", mode = process.argv[2] ?? "shots";
const browser = await chromium.launch({ executablePath: process.env.PW_CHROME || undefined });
const wait = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const settle = async (p: Page) => { await wait(350); await p.waitForLoadState("networkidle"); await p.locator('[data-slot="skeleton"]').first().waitFor({ state: "detached" }); await wait(300); };
const signIn = async (p: Page, role: string) => { await p.goto(`${base}/login`); await p.getByLabel("Email").fill(DEMO_USERS.find((u) => u.role === role)!.email); await p.getByLabel("Password").fill(DEMO_PASSWORD); await p.getByRole("button", { name: "Sign in", exact: true }).click(); await p.waitForURL(`${base}/`); await settle(p); };

async function shots() {
  const dir = "docs/screenshots"; mkdirSync(dir, { recursive: true });
  const open = async (width: number, height: number) => (await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1.5 })).newPage();
  const p = await open(1440, 900), take = (name: string, page = p) => page.screenshot({ path: `${dir}/${name}.png` });
  await p.goto(`${base}/login`); await settle(p); await take("login"); await signIn(p, "admin"); await take("overview");
  for (const [name, path] of [["marketing", "/marketing"], ["attribution", "/marketing/leads"], ["pipeline", "/sales"], ["sales-performance", "/sales/performance"], ["alerts", "/intelligence"], ["integrations", "/integrations"], ["team", "/team"]] as const) { await p.goto(base + path); await settle(p); await take(name); }
  await p.goto(`${base}/coaching`); await p.getByRole("link", { name: /Discovery call with Daniel/ }).click(); await p.getByText("Measured facts").waitFor(); await settle(p); await take("call-report");
  await p.goto(`${base}/knowledge`); await p.getByRole("button", { name: /campaign modification/ }).click(); await p.getByText("Sources").waitFor(); await settle(p); await take("knowledge");
  await p.goto(`${base}/intelligence/analyst`); await p.getByRole("button", { name: /highest drop-off/ }).click(); await p.locator("figure").first().waitFor(); await settle(p); await take("analyst");
  const m = await open(390, 844); await signIn(m, "admin"); await take("mobile", m);
}

async function video() {
  const frames = "test-results/frames"; rmSync(frames, { recursive: true, force: true }); mkdirSync(frames, { recursive: true });
  const p = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
  // Everything on screen is 1.25 times larger so it stays readable on a phone. Caption and pointer live outside the app's own DOM.
  await p.addInitScript(() => { addEventListener("DOMContentLoaded", () => {
    const css = document.createElement("style"); css.textContent = `body{zoom:1.25} [class*="100dvh-15.5rem"]{height:calc(80dvh - 15.5rem)!important} [class*="100dvh-16rem"]{max-height:calc(80dvh - 16rem)!important} #cap,#card,#ptr{position:fixed;z-index:99999;font-family:Geist,system-ui,sans-serif;pointer-events:none}
      #cap{left:50%;top:7px;transform:translateX(-50%);background:#12241d;color:#fff;font-size:29px;line-height:1.2;font-weight:500;padding:8px 26px;border-radius:10px;opacity:0;transition:opacity .3s;white-space:nowrap}
      #card{inset:0;background:#12241d;color:#fff;display:none;flex-direction:column;justify-content:center;padding:0 200px;gap:26px} #card h1{font-size:92px;font-weight:600;letter-spacing:-.03em;margin:0} #card p{font-size:38px;line-height:1.45;color:#b9cfc5;margin:0;max-width:1300px;white-space:pre-line}
      #ptr{width:30px;height:30px;left:0;top:0;transform:translate(960px,700px);transition:transform .55s cubic-bezier(.3,.1,.2,1)}`;
    document.head.append(css);
    for (const id of ["cap", "card", "ptr"]) { const e = document.createElement("div"); e.id = id; document.documentElement.append(e); }
    document.getElementById("ptr")!.innerHTML = '<svg viewBox="0 0 24 24" width="30" height="30"><path d="M4 2l16 11-7 1.4L9.4 21z" fill="#111" stroke="#fff" stroke-width="1.6"/></svg>';
  }); });
  const say = (text: string) => p.evaluate((t) => { const c = document.getElementById("cap")!; c.textContent = t; c.style.opacity = t ? "1" : "0"; }, text);
  const card = (title: string, text: string) => p.evaluate(([t, x]) => { const c = document.getElementById("card")!; c.style.display = t ? "flex" : "none"; c.innerHTML = "<h1></h1><p></p>"; c.children[0]!.textContent = t!; c.children[1]!.textContent = x!; }, [title, text]);
  const point = async (l: Locator) => { await l.scrollIntoViewIfNeeded(); const b = (await l.boundingBox())!, x = b.x + Math.min(b.width / 2, 160), y = b.y + b.height / 2; await p.evaluate(([x, y]) => { document.getElementById("ptr")!.style.transform = `translate(${x}px,${y}px)`; }, [x, y]); await wait(700); return { x, y }; };
  const click = async (l: Locator) => { await point(l); await l.click(); };
  const go = async (name: string) => { await say(""); await click(p.getByRole("navigation").getByRole("link", { name, exact: true })); await settle(p); };
  const scroll = async (to: number) => { await p.evaluate((y) => scrollTo({ top: y, behavior: "smooth" }), to); await wait(1100); };

  await p.goto(`${base}/login`); await settle(p); await card("AgencyOS", "Campaigns, deals, calls and company procedures in one place.\nA working demo with fictional data.");
  const cdp = await p.context().newCDPSession(p), list: { file: string; at: number }[] = [];
  cdp.on("Page.screencastFrame", ({ data, metadata, sessionId }) => { const file = `${String(list.length).padStart(5, "0")}.jpg`; writeFileSync(`${frames}/${file}`, Buffer.from(data, "base64")); list.push({ file, at: metadata.timestamp! }); void cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); });
  await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: 1920, maxHeight: 1080 });
  await wait(3200); await card("", ""); await say("Everyone signs in with their own role"); await wait(1500);
  await click(p.getByRole("button", { name: /Nadia Brandt/ })); await p.waitForURL(`${base}/`); await settle(p);
  await say("One overview: revenue, leads, spend and what needs attention"); await wait(3800); await scroll(620); await wait(1800); await scroll(0);
  await go("Marketing"); await say("Meta, Google, TikTok and email side by side"); await wait(2800); await point(p.getByText("How sure are we?")); await say("Measured results are kept apart from estimates"); await wait(3200);
  await go("Sales Pipeline"); await say("Drag a deal to its next stage"); await wait(1200);
  const from = await point(p.locator("article").first()), column = p.getByRole("region", { name: "Contacted" }); await p.mouse.move(from.x, from.y); await p.mouse.down(); const to = (await column.boundingBox())!;
  for (let i = 1; i <= 14; i++) { const x = from.x + (to.x + 130 - from.x) * (i / 14), y = from.y + 20 * (i / 14); await p.mouse.move(x, y); await p.evaluate(([x, y]) => { const e = document.getElementById("ptr")!; e.style.transition = "none"; e.style.transform = `translate(${x}px,${y}px)`; }, [x, y]); await wait(45); }
  await p.mouse.up(); await p.evaluate(() => { document.getElementById("ptr")!.style.transition = ""; }); await wait(2000);
  await say(""); await click(p.getByRole("link", { name: "Performance and forecast" })); await settle(p); await say("See exactly where deals get stuck"); await wait(3600);
  await go("AI Knowledge"); await say("Answers come from your own procedures"); const box = p.getByLabel("Your question"); await click(box); await box.pressSequentially("How do we onboard a new client?", { delay: 38 }); await p.keyboard.press("Enter"); await p.getByText("Sources").waitFor(); await wait(1800);
  await say("Every answer shows its source"); await click(p.locator("li button", { hasText: "[2]" })); await wait(2600);
  await click(p.getByRole("button", { name: "New question" })); await say("If it is not written down, it says so"); await click(box); await box.pressSequentially("What is the office wifi password?", { delay: 38 }); await p.keyboard.press("Enter"); await p.getByText("Not in the knowledge base").waitFor(); await wait(3000);
  await go("Call Coaching"); await click(p.getByRole("link", { name: /Discovery call with Daniel/ })); await p.getByText("Measured facts").waitFor(); await settle(p); await say("Sales calls scored against your playbook"); await wait(3400); await scroll(520); await wait(1800);
  await go("Business Intelligence"); await say("Rules watch the numbers and raise alerts"); await wait(3400);
  await say(""); await click(p.getByRole("link", { name: "AI analyst" })); await settle(p); await say("Ask why, and get the figures behind the answer"); await click(p.getByRole("button", { name: /investigate first/ })); await p.locator("figure").first().waitFor(); await wait(3800);
  await go("Integrations"); await say("Simulated connections are always labelled Demo"); await wait(3200);
  await go("Team & Access"); await say("Each role sees only what it should"); await scroll(560); await wait(2600);
  await say(""); await card("AgencyOS", "Demo workspace with fictional data.\nThe integrations shown are simulated, and the AI answers run in demo mode until a Claude key is added."); await wait(4200);
  await cdp.send("Page.stopScreencast"); await wait(200);
  const end = Date.now() / 1000;
  writeFileSync(`${frames}/list.txt`, list.map((f, i) => `file '${f.file}'\nduration ${Math.max(0.001, (list[i + 1]?.at ?? end) - f.at).toFixed(4)}`).join("\n") + `\nfile '${list.at(-1)!.file}'\n`);
  mkdirSync("docs/video", { recursive: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", `${frames}/list.txt`, "-vf", "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-movflags", "+faststart", "docs/video/agencyos-demo.mp4"]);
  // GitHub does not play an mp4 from the repo inside a README, so it shows this double-speed preview.
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", "docs/video/agencyos-demo.mp4", "-vf", "setpts=PTS/2,fps=8,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=96:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", "docs/video/agencyos-demo.gif"]);
  console.log(`${list.length} frames, ${(end - list[0]!.at).toFixed(1)} s`);
}

await (mode === "video" ? video() : shots()); await browser.close();
