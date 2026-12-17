/* ============================================================
   app.js — 共用佈局殼（sidebar / topbar）＋ 前端資料層
   設計重點：三頁 HTML 完全不需要重複寫 nav，
             由本檔依 <body data-page="..."> 自動注入。
   ============================================================ */
(function () {
  "use strict";

  const KEY = "anhe_ink_v1";  // 與組員版本不同的 key，兩份作業互不干擾

  /* ---------- 種子資料（比組員版本多了繳費與往生者兩張表） ---------- */
  const SEED = {
    session: null,
    niches: [
      { id: 1,  code: "安-01-A-001", building: "安和樓", floor: 1, area: "A", status: "occupied",  price: 88000, occupant: "陳天來" },
      { id: 2,  code: "安-01-A-002", building: "安和樓", floor: 1, area: "A", status: "available", price: 88000, occupant: null },
      { id: 3,  code: "安-01-A-003", building: "安和樓", floor: 1, area: "A", status: "reserved",  price: 88000, occupant: null },
      { id: 4,  code: "安-01-B-001", building: "安和樓", floor: 1, area: "B", status: "available", price: 76000, occupant: null },
      { id: 5,  code: "安-02-A-001", building: "安和樓", floor: 2, area: "A", status: "occupied",  price: 96000, occupant: "林阿好" },
      { id: 6,  code: "安-02-A-002", building: "安和樓", floor: 2, area: "A", status: "available", price: 96000, occupant: null },
      { id: 7,  code: "慈-01-A-001", building: "慈恩樓", floor: 1, area: "A", status: "occupied",  price: 82000, occupant: "王清泉" },
      { id: 8,  code: "慈-01-B-001", building: "慈恩樓", floor: 1, area: "B", status: "available", price: 70000, occupant: null },
      { id: 9,  code: "慈-02-A-001", building: "慈恩樓", floor: 2, area: "A", status: "reserved",  price: 90000, occupant: null },
      { id: 10, code: "慈-02-B-001", building: "慈恩樓", floor: 2, area: "B", status: "available", price: 74000, occupant: null }
    ],
    members: [
      { id: 1, name: "陳美玲", id: "A123456781", phone: "0912345678", email: "m01@anhe.tw", status: "active",   since: "2025-03-12" },
      { id: 2, name: "林大山", id: "B123456784", phone: "0922334455", email: "m02@anhe.tw", status: "active",   since: "2025-05-02" },
      { id: 3, name: "王秋月", id: "C123456782", phone: "0933445566", email: "m03@anhe.tw", status: "disabled", since: "2024-11-20" },
      { id: 4, name: "張國華", id: "D123456780", phone: "0944556677", email: "m04@anhe.tw", status: "locked",   since: "2025-01-08" },
      { id: 5, name: "李淑芳", id: "F123456780", phone: "0955667788", email: "m05@anhe.tw", status: "active",   since: "2025-06-17" }
    ],
    deceased: [
      { id: 1, name: "陳天來", gender: "男", birth: "1938-07-02", death: "2025-02-11", memberId: 1, rel: "父親" },
      { id: 2, name: "王清泉", gender: "男", birth: "1944-03-25", death: "2024-09-30", memberId: 2, rel: "配偶" }
    ],
    regs: [
      { id: 1, memberId: 1, decId: 1, nicheId: 1, date: "2025-02-14", pay: "paid",  fee: 88000, method: "轉帳" },
      { id: 2, memberId: 2, decId: 2, nicheId: 7, date: "2024-10-03", pay: "unpaid", fee: 82000, method: "現場" }
    ],
    logs: []
  };

  /* ---------- 語意常數：全組唯一來源 ---------- */
  const NST = { available: { t: "可使用", tag: "tag-ok" },
                 reserved:  { t: "已保留", tag: "tag-warn" },
                 occupied:  { t: "已使用", tag: "tag-bad" } };
  const AST = { active: { t: "啟用", tag: "tag-ok" },
                disabled:{ t: "停用", tag: "tag-warn" },
                locked:  { t: "鎖定", tag: "tag-bad" } };
  const PAY = { paid: "已繳清", unpaid: "待繳費" };

  /* ---------- 載入（含遷移，舊資料不會炸） ---------- */
  const clone = v => (typeof structuredClone === "function" ? structuredClone(v) : JSON.parse(JSON.stringify(v)));
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)) || clone(SEED); }
  catch (e) { db = clone(SEED); }
  for (const k of Object.keys(SEED)) if (!db[k]) db[k] = clone(SEED[k]);
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));

  /* ---------- 工具 ---------- */
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c =>
    ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;" }[c]));
  const money = n => "NT$ " + Number(n).toLocaleString("zh-TW");
  const nid = (list, k) => list.length ? Math.max(...list.map(x => x[k])) + 1 : 1;
  const today = () => new Date().toISOString().slice(0, 10);

  /** 國民身分證檢核碼驗證（防呆：SRS「多重防呆」的實作依據）
   *  公式（中央標準bbe格式）：字母轉二碼數字後，第 1、3、5…碼 ×1、第 2、4、6…碼 ×2，
   *  各乘積拆成「十位＋個位」後加總，總和需被 5 整除。
   *  注意：正式 ID 共 10 碼（1 字母＋9 數字），加上字母展開後共 11 個數字。*/
  const L = { A:10,B:11,C:12,D:13,E:14,F:15,G:16,H:17,I:34,J:18,K:19,L:20,
              M:21,N:22,O:35,P:23,Q:24,R:25,S:26,T:27,U:28,V:29,W:32,X:30,Y:31,Z:33 };
  function checkID(raw) {
    const v = String(raw || "").trim().toUpperCase();
    if (!/^[A-Z][1-2]\d{8}$/.test(v)) return { ok: false, msg: "格式須為 1 字母＋9 數字" };
    const h = L[v[0]];
    const digits = [Math.floor(h / 10), h % 10, ...v.slice(1).split("").map(Number)];
    const sum = digits.reduce((a, d, i) => {
      const w = (i + 1) % 2 === 1 ? 1 : 2;   // 奇數碼 ×1、偶數碼 ×2
      const x = d * w;
      return a + Math.floor(x / 10) + (x % 10);
    }, 0);
    const ok = sum % 5 === 0;
    let fixMsg = "";
    if (!ok) {
      for (let last = 0; last <= 9; last++) {
        const cand = v.slice(0, 9) + last;
        const dd = [Math.floor(h/10), h%10, ...cand.slice(1).split("").map(Number)];
        const s2 = dd.reduce((a, x, i) => {
          const w = (i + 1) % 2 === 1 ? 1 : 2;
          const y = x * w;
          return a + Math.floor(y/10) + (y%10);
        }, 0);
        if (s2 % 5 === 0) { fixMsg = "，正確末碼應為 " + last; break; }
      }
    }
    return ok ? { ok: true, msg: "" } : { ok: false, msg: "檢查碼不符" + fixMsg };
  }
  const checkPhone = v => /^0?9\d{8}$/.test(String(v).replace(/[-\s]/g, ""));

  function log(details, actor) {
    db.logs.unshift({ details, actor: actor || (db.session && db.session.name) || "系統",
                      time: new Date().toLocaleString("zh-TW", { hour12: false }) });
    if (db.logs.length > 60) db.logs.length = 60;
    save();
  }

  /* ---------- 共用佈局殼：DOM 解析完成後才注入 ---------- */
  const page = document.body.dataset.page || "";

  const NAV = [
    { p: "index",    t: "首頁總覽",   href: "index.html",    i: "00" },
    { p: "register", t: "塔位登記",   href: "register.html",  i: "01" },
    { p: "plan",     t: "樓層平面圖", href: "plan.html",      i: "02" },
    { p: "members",  t: "會員治理",   href: "members.html",   i: "03" }
  ];

  const TITLES = {
    index:    ["個人介面設計", "系統分析與設計・資管 3A 第 06 組"],
    register: ["塔位登記",     "家屬辦理安奉登記，含三重防呆檢核"],
    plan:     ["樓層塔位平面圖", "以空間位置呈現狀態，可直接維護"],
    members:  ["會員治理",     "帳號狀態（啟用／停用／鎖定）與登記紀錄"]
  };

  document.addEventListener("DOMContentLoaded", () => {
    // ① sidebar：插入 body 最前 → 成為 grid 的第一欄
    const side = document.createElement("aside");
    side.className = "side";
    side.innerHTML = `
      <div class="logo"><b>安和慈恩</b><span>MEMORIAL REGISTRY</span></div>
      ${NAV.map(n => `<a href="${n.href}" class="${n.p === page ? "on" : ""}">
        <span class="idx">${n.i}</span><span>${n.t}</span></a>`).join("")}
      <div class="side-foot">
        <b>目前身分</b><br>
        ${db.session ? esc(db.session.name) + "（管理員）" : "訪客"}<br>
        <button class="btn btn-sm btn-copper" style="margin-top:8px;width:100%;"
          onclick="App.toggleSession()">${db.session ? "登出" : "切換為管理員"}</button>
      </div>`;
    document.body.prepend(side);

    // ② topbar：必須插進 main「內部」最前面。
    //    若放在 body 層會變成第三個 grid 欄位，版面會垮。
    const main = document.querySelector("main");
    const bar = document.createElement("div");
    bar.className = "topbar";
    const t = TITLES[page] || ["", ""];
    bar.innerHTML = `
      <div><h1>${t[0]}</h1><div class="crumb">${t[1]}</div></div>
      <div class="stamp">${new Date().toLocaleString("zh-TW", { hour12: false })}</div>`;
    main.insertBefore(bar, main.firstChild);
  });

  /* ---------- 全域 toast（取代各頁自己寫 flash） ---------- */
  function toast(msg, kind) {
    let box = document.getElementById("toastbox");
    if (!box) { box = document.createElement("div"); box.id = "toastbox";
      box.style.cssText = "position:fixed;right:20px;bottom:20px;z-index:99;display:flex;flex-direction:column;gap:8px;";
      document.body.appendChild(box); }
    const el = document.createElement("div");
    el.className = kind === "bad" ? "note bad" : (kind === "ok" ? "note ok" : "note");
    el.textContent = msg;
    el.style.maxWidth = "320px";
    box.appendChild(el);
    setTimeout(() => el.remove(), 3600);
  }

  window.App = {
    get db() { return db; }, save, esc, money, nid, today,
    checkID, checkPhone, log, toast, NST, AST, PAY,
    reset() { db = clone(SEED); save(); location.reload(); },
    toggleSession() {
      db.session = db.session ? null : { name: "園區管理員", role: "admin" };
      save(); location.reload();
    }
  };
})();