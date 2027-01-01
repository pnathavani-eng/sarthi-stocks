"use strict";
/* સારથિ સ્ટોક્સ: ઓટો-જનરેટેડ નહીં, સરળ ફાઈલ. ચાવીઓ ફક્ત config.js માં (anon). */
var sb = null, user = null, tab = "rank", cur = null;
var $ = function (id) { return document.getElementById(id); };
var main = $("main"), titleEl = $("title"), navEl = $("nav");
var GRADE = { A: "મજબૂત, ભાવ ન વધેલો", B: "મજબૂત, મધ્યમ વધેલો", C: "મજબૂત, પહેલેથી વધેલો", D: "ખોટમાંથી નફો", E: "પરિણામ બગડતા", F: "સામાન્ય" };
var STOP = 0.6; // -40%

function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function n0(x) { return x == null || isNaN(x) ? "—" : Math.round(x).toLocaleString("en-IN"); }
function n1(x) { return x == null || isNaN(x) ? "—" : (Math.round(x * 10) / 10).toLocaleString("en-IN"); }
function pc(x) { return x == null || isNaN(x) ? "—" : (x >= 0 ? "+" : "") + Math.round(x * 100) + "%"; }
function inr(x) { return x == null || isNaN(x) ? "—" : "₹" + Math.round(x).toLocaleString("en-IN"); }
function cls(x) { return x == null ? "" : x >= 0 ? "good" : "bad"; }
function qlabel(q) { var m = 5 + (q - 102) * 3; var y = 2019 + Math.floor(m / 12), mo = ((m % 12) + 12) % 12; return ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][mo] + "-" + String(y).slice(2); }
function cap() { return Number(localStorage.getItem("capital") || 20000); }
function setTitle(t) { titleEl.textContent = t; }
function disc() { return '<div class="note">આ માહિતી શિક્ષણ માટે છે, ખરીદ-વેચાણની સલાહ નથી. સિગ્નલ "WATCH" છે, "BUY" નથી. સ્કોર ક્રમ આપવા માટે છે, ભવિષ્યવાણી નથી.</div>'; }
function loading() { main.innerHTML = '<div class="card mut">લોડ થાય છે…</div>'; }
function fail(e) { main.innerHTML = '<div class="alert r">ભૂલ: ' + esc((e && e.message) || e) + '</div>'; }

function start() {
  if (!window.SARTHI || !SARTHI.url || !SARTHI.anon) { setTitle("સેટઅપ બાકી"); main.innerHTML = '<div class="card">config.js ફાઈલમાં Supabase URL અને anon ચાવી ભરો (GitHub માં ફાઈલ ખોલી Edit કરો).</div>'; return; }
  sb = window.supabase.createClient(SARTHI.url, SARTHI.anon);
  sb.auth.onAuthStateChange(function (ev) { if (ev === "PASSWORD_RECOVERY") setTimeout(recoveryForm, 0); });
  sb.auth.getSession().then(function (r) { user = r.data.session && r.data.session.user; user ? go("rank") : login(); });
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(function () {});
}

function login(msg) {
  navEl.style.display = "none"; setTitle("લોગિન");
  main.innerHTML = '<div class="card"><label>ઇમેઇલ</label><input id="em" type="email" autocomplete="username"><label>પાસવર્ડ</label><input id="pw" type="password" autocomplete="current-password"><div id="lm" class="bad">' + esc(msg || "") + '</div><button class="btn" id="lb">લોગિન</button></div>' + disc();
  $("lb").onclick = function () {
    sb.auth.signInWithPassword({ email: $("em").value.trim(), password: $("pw").value }).then(function (r) {
      if (r.error) { $("lm").textContent = "લોગિન ન થયું: " + r.error.message + " (ઇમેઇલ/પાસવર્ડ તપાસો)"; return; }
      user = r.data.user; go("rank");
    });
  };
}

function recoveryForm() {
  navEl.style.display = "none"; setTitle("નવો પાસવર્ડ");
  main.innerHTML = '<div class="card"><label>નવો પાસવર્ડ (8+ અક્ષર)</label><input id="np" type="text" autocomplete="new-password"><div id="nm" class="bad"></div><button class="btn" id="nb">સાચવો</button></div>';
  $("nb").onclick = function () {
    var v = $("np").value; if (v.length < 8) { $("nm").textContent = "ઓછામાં ઓછા 8 અક્ષર."; return; }
    sb.auth.updateUser({ password: v }).then(function (r) { if (r.error) { $("nm").textContent = r.error.message; return; } history.replaceState(null, "", location.pathname); user = r.data.user; go("rank"); });
  };
}
function nav() {
  var items = [["rank", "રેન્ક"], ["search", "કંપની"], ["pf", "પોર્ટફોલિયો"], ["jr", "જર્નલ"], ["set", "સેટિંગ"]];
  navEl.style.display = "flex";
  navEl.innerHTML = items.map(function (i) { return '<button data-t="' + i[0] + '" class="' + (tab === i[0] ? "on" : "") + '">' + i[1] + "</button>"; }).join("");
  Array.prototype.forEach.call(navEl.querySelectorAll("button"), function (b) { b.onclick = function () { go(b.dataset.t); }; });
}
function go(t) { tab = t; nav(); window.scrollTo(0, 0); ({ rank: rankView, search: searchView, pf: portfolioView, jr: journalView, set: settingsView })[t](); }

/* ---------- રેન્ક ---------- */
var RF = { grades: { C: 1, D: 1, B: 1, A: 1 }, liq: true, clean: true, cand: true, hot: true, big: false, lim: 60 };
function flagChips(x) {
  var c = "";
  if (x.low_base) c += '<span class="chip y">નાનો આધાર</span>';
  if (x.a_sast) c += '<span class="chip t">Reg 29 જાહેરાત (60 દિવસ)</span>';
  if (x.a_pit) c += '<span class="chip t">ઇનસાઇડર જાહેરાત (60 દિવસ)</span>';
  if (x.a_pledge) c += '<span class="chip r">પ્લેજ જાહેરાત (60 દિવસ)</span>';
  if (x.a_pref) c += '<span class="chip y">નવા શેર/વોરંટ/OFS જાહેરાત</span>';
  if (x.f_opm) c += '<span class="chip y">વેચાણ વધ્યું પણ માર્જિન ઘટ્યું</span>';
  if (x.f_np) c += '<span class="chip y">નફો પાછલા ક્વાર્ટરથી ' + Math.round(-(x.qoq_np || 0) * 100) + '% ઘટ્યો</span>';
  if (x.big) c += '<span class="chip">મોટી કંપની</span>';
  return c;
}
function rankView() {
  setTitle("રેન્ક યાદી"); loading();
  sb.from("v_app_rank").select("bse_code,name,grp,score_capped,s_yoy,p_yoy,rs6,pe,pe_ttm,pp,pp_ly,dval,price_suspect,yoy_known,price,ret6,stable,pp_dec,pp_up,low_base,big,tracked,cand,cand_rank,dd52,a_sast,a_pit,a_pledge,a_pref,f_opm,f_np,qoq_np").order("score_capped", { ascending: false }).limit(600).then(function (r) {
    if (r.error) return fail(r.error);
    var all = r.data || [];
    function draw() {
      var rows = all.filter(function (x) { return RF.grades[x.grp] && (!RF.liq || (x.dval || 0) >= 2000000) && (!RF.clean || !x.price_suspect) && (RF.big ? x.big : (!x.big || x.tracked)) && (!RF.cand || RF.big || (x.cand && !(RF.hot && x.ret6 != null && x.ret6 >= 1))); });
      if (RF.cand && !RF.big) rows.sort(function (p, q) { return (p.cand_rank || 9999) - (q.cand_rank || 9999); });
      var fh = '<div class="filters">' + ["C", "D", "B", "A", "F", "E"].map(function (g) { return '<button class="f ' + (RF.grades[g] ? "on" : "") + '" data-g="' + g + '">' + g + "</button>"; }).join("") +
        '<button class="f ' + (RF.liq ? "on" : "") + '" data-o="liq">₹20 લાખ+ ટર્નઓવર</button><button class="f ' + (RF.clean ? "on" : "") + '" data-o="clean">ભાવ ડેટા સાફ</button><button class="f ' + (RF.cand ? "on" : "") + '" data-o="cand">ઉમેદવાર (ગેટ પાસ)</button><button class="f ' + (RF.hot ? "on" : "") + '" data-o="hot">6 મહિને 100%+ ચઢેલા બાકાત</button><button class="f ' + (RF.big ? "on" : "") + '" data-o="big">મોટા થયેલા (₹5000 કરોડ+)</button></div>';
      var h = fh + '<div class="mut" style="margin:0 4px 8px">' + rows.length + (RF.big ? " મોટી કંપની (₹5000 કરોડથી વધુ), ફક્ત ટ્રેક માટે" : RF.cand ? " ઉમેદવાર: ગેટ પાસ કરેલા, ટોપ 8 સોનેરી" : " કંપની, સ્કોર પ્રમાણે ક્રમમાં") + "</div>";
      rows.slice(0, RF.lim).forEach(function (x, i) {
        var chips = '<span class="chip ' + (x.grp === "C" || x.grp === "D" ? "g" : x.grp === "E" ? "r" : "t") + '">' + x.grp + " · " + esc(GRADE[x.grp]) + "</span>";
        if (!x.yoy_known) chips += '<span class="chip y">YoY ચકાસેલ નથી</span>';
        if (x.price_suspect) chips += '<span class="chip y">ભાવ ડેટા શંકાસ્પદ</span>';
        if (x.pp_dec) chips += '<span class="chip r">પ્રમોટર ઘટાડે છે</span>'; else if (x.pp_up) chips += '<span class="chip g">પ્રમોટર વધારે છે ↑</span>';
      if (x.stable === false) chips += '<span class="chip y">અસ્થિર કમાણી</span>';
        chips += flagChips(x);
        var gold = RF.cand && !RF.big && i < 8; h += '<div class="card" style="' + (gold ? "border:2px solid var(--gold)" : "") + '" data-c="' + esc(x.bse_code) + '"><div class="row"><div><b>' + (i + 1) + ". " + esc(x.name) + '</b><div>' + chips + '</div></div><div class="score"><b>' + n0(x.score_capped) + "</b><small>સ્કોર</small></div></div>" +
          '<div class="mut">નફો YoY <b class="' + cls(x.p_yoy) + '">' + pc(x.p_yoy) + "</b> · વેચાણ YoY <b class=\"" + cls(x.s_yoy) + '">' + pc(x.s_yoy) + "</b> · 6મ RS <b class=\"" + cls(x.rs6) + '">' + pc(x.rs6) + "</b> · P/E(TTM) <b>" + n1(x.pe_ttm) + "</b>" + (x.dd52 != null ? " · શિખરથી <b class=\"" + cls(x.dd52 + 0.2) + "\">" + pc(x.dd52) + "</b>" : "") + "</div></div>";
      });
      if (rows.length > RF.lim) h += '<button class="btn sec" id="more">વધુ બતાવો</button>';
      main.innerHTML = h + disc();
      Array.prototype.forEach.call(main.querySelectorAll("[data-g]"), function (b) { b.onclick = function () { RF.grades[b.dataset.g] = !RF.grades[b.dataset.g]; draw(); }; });
      Array.prototype.forEach.call(main.querySelectorAll("[data-o]"), function (b) { b.onclick = function () { RF[b.dataset.o] = !RF[b.dataset.o]; draw(); }; });
      Array.prototype.forEach.call(main.querySelectorAll("[data-c]"), function (b) { b.onclick = function () { detail(b.dataset.c); }; });
      if ($("more")) $("more").onclick = function () { RF.lim += 60; draw(); };
    }
    draw();
  });
}

/* ---------- શોધ ---------- */
function searchView() {
  setTitle("કંપની શોધો");
  main.innerHTML = '<div class="card"><input id="q" placeholder="કંપનીનું નામ લખો"></div><div id="res"></div>' + disc();
  $("q").oninput = function () {
    var v = $("q").value.trim(); if (v.length < 2) { $("res").innerHTML = ""; return; }
    sb.from("universe").select("bse_code,name").ilike("name", "%" + v.replace(/[%,]/g, "") + "%").limit(25).then(function (r) {
      $("res").innerHTML = (r.data || []).map(function (x) { return '<div class="card" data-c="' + esc(x.bse_code) + '"><b>' + esc(x.name) + "</b></div>"; }).join("") || '<div class="mut">કંઈ મળ્યું નહીં</div>';
      Array.prototype.forEach.call($("res").querySelectorAll("[data-c]"), function (b) { b.onclick = function () { detail(b.dataset.c); }; });
    });
  };
}

/* ---------- કંપની વિગત ---------- */
function spark(pts) {
  if (!pts.length) return ""; var w = 330, h = 90, mn = Math.min.apply(null, pts), mx = Math.max.apply(null, pts), rg = mx - mn || 1;
  var d = pts.map(function (p, i) { return (i * w / Math.max(pts.length - 1, 1)).toFixed(1) + "," + (h - 6 - (p - mn) / rg * (h - 12)).toFixed(1); }).join(" ");
  return '<svg viewBox="0 0 ' + w + " " + h + '" width="100%" height="90"><polyline fill="none" stroke="#0B6E78" stroke-width="2" points="' + d + '"/></svg>';
}
function detail(code) {
  tab = "rank"; setTitle("કંપની"); loading(); window.scrollTo(0, 0);
  Promise.all([
    sb.from("v_app_rank").select("*").eq("bse_code", code).maybeSingle(),
    sb.from("universe").select("name,industry,mcap_raw").eq("bse_code", code).maybeSingle(),
    sb.from("fund_q").select("qtrid,sales,profit").eq("bse_code", code).order("qtrid", { ascending: false }).limit(9),
    sb.from("res_snap").select("*").eq("bse_code", code).order("snap_date", { ascending: false }).limit(1),
    sb.from("shareholding").select("qtrid,promoter_pct").eq("bse_code", code).order("qtrid", { ascending: false }).limit(6),
    sb.from("price_weekly_adj").select("d,p").eq("bse_code", code).order("d", { ascending: false }).limit(104),
    sb.from("announcements").select("headline,announced_at,summary_gu,importance").eq("bse_code", code).order("announced_at", { ascending: false }).limit(40)
  ]).then(function (a) {
    var rk = a[0].data, u = a[1].data, fq = (a[2].data || []), rs = (a[3].data || [])[0], sh = (a[4].data || []), px = (a[5].data || []).reverse(), anAll = (a[6].data || []), an = anAll.slice(0, 5);
    cur = { code: code, name: (rk && rk.name) || (u && u.name) || code, rk: rk };
    setTitle(cur.name);
    var h = "";
    if (rk) {
      h += '<div class="card"><div class="row"><div><span class="chip ' + (rk.grp === "C" || rk.grp === "D" ? "g" : rk.grp === "E" ? "r" : "t") + '">' + rk.grp + " · " + esc(GRADE[rk.grp]) + "</span>" +
        (!rk.yoy_known ? '<span class="chip y">YoY ચકાસેલ નથી</span>' : "") + (rk.price_suspect ? '<span class="chip y">ભાવ ડેટા શંકાસ્પદ</span>' : "") +
        '<div class="mut">' + esc((u && u.industry && u.industry !== "null") ? u.industry : "") + '</div></div><div class="score"><b>' + n0(rk.score_capped) + "</b><small>સ્કોર / 100</small></div></div>" + spark(px.map(function (x) { return x.p; })) + '<div class="mut">છેલ્લા 2 વર્ષનો સાપ્તાહિક ભાવ (સ્પ્લિટ ગોઠવેલ)</div></div>';
      var br = [["પરિણામનો પ્રકાર", rk.pt_grp, 30], ["વૃદ્ધિ", rk.pt_growth, 20], ["પ્રમોટર", rk.pt_promo, 15], ["લિક્વિડિટી", rk.pt_liq, 10], ["6 મહિનાનો RS", rk.pt_rs, 25]];
      h += '<div class="card"><b>સ્કોર કેવી રીતે બન્યો</b>' + br.map(function (b) { return '<div class="kv"><span>' + b[0] + "</span><b>" + n1(b[1]) + " / " + b[2] + '</b></div><div class="bar"><i style="width:' + Math.max(0, Math.min(100, (b[1] || 0) / b[2] * 100)) + '%"></i></div>'; }).join("") + "</div>";
      h += '<div class="card"><b>મુખ્ય આંકડા</b><div class="kv"><span>છેલ્લો ભાવ</span><b>' + inr(rk.price) + '</b></div><div class="kv"><span>P/E' + " (છેલ્લા 4 ક્વાર્ટર, TTM)</span><b>" + (rk.pe_ttm ? n1(rk.pe_ttm) : "લાગુ નથી") + '</b></div><div class="kv"><span>P/E' + (rk.fy_label ? " (" + esc(rk.fy_label) + " EPS)" : " (વાર્ષિક)") + "</span><b>" + (rk.pe ? n1(rk.pe) : "લાગુ નથી") + '</b></div>' +
        '<div class="kv"><span>છેલ્લા 4 ક્વાર્ટરનો નફો (₹ કરોડ)</span><b>' + n1(rk.ttm_p) + (rk.ttm_prev != null ? ' <span class="mut">(પહેલાંના 4: ' + n1(rk.ttm_prev) + (rk.ttm_yoy != null ? ", " + pc(rk.ttm_yoy) : "") + ")</span>" : "") + '</b></div>' +
        '<div class="kv"><span>52 અઠવાડિયાના શિખરથી</span><b class="' + cls((rk.dd52 || 0) + 0.2) + '">' + pc(rk.dd52) + '</b></div>' +
        '<div class="kv"><span>બજાર મૂલ્ય (₹ કરોડ, અંદાજ)</span><b>' + n0(u && u.mcap_raw) + '</b></div><div class="kv"><span>6 મહિનાનું વળતર</span><b class="' + cls(rk.ret6) + '">' + pc(rk.ret6) + '</b></div><div class="kv"><span>6 મહિનાનો RS (નિફ્ટી સ્મોલકેપ 250 સામે)</span><b class="' + cls(rk.rs6) + '">' + pc(rk.rs6) + '</b></div>' +
        '<div class="kv"><span>રોજનું ટર્નઓવર (સરેરાશ)</span><b>' + inr(rk.dval) + '</b></div><div class="kv"><span>પ્રમોટર હિસ્સો</span><b>' + (rk.pp != null ? n1(rk.pp) + "%" + ((rk.pp_prev != null || rk.pp_ly != null ? " (" + (rk.pp_prev != null ? "પાછલા ક્વાર્ટરમાં " + n1(rk.pp_prev) + "%" : "") + (rk.pp_prev != null && rk.pp_ly != null ? ", " : "") + (rk.pp_ly != null ? "વર્ષ પહેલાં " + n1(rk.pp_ly) + "%" : "") + ")" : "")) : "—") + "</b></div></div>";
      var al = "";
      if (rk.low_base) al += '<div class="alert">ગયા વર્ષનો નફો લગભગ શૂન્ય (માર્જિન 2% થી ઓછું) હતો, એટલે YoY ટકા મોટા દેખાય છે. રકમ જુઓ.</div>';
      if (rk.pp_dec) al += '<div class="alert r">પ્રમોટર હિસ્સો ઘટ્યો છે. કારણ તપાસો: શેર વેચ્યા કે નવા શેર બહાર પડ્યા (ડાયલ્યુશન)?</div>';
      if (rk.f_opm) al += '<div class="alert">વેચાણ પાછલા ક્વાર્ટરથી વધ્યું પણ OPM 2 પોઇન્ટથી વધુ ઘટ્યું (' + n1(rk.opm_q2) + '% → ' + n1(rk.opm_q1) + '%). ડિસ્કાઉન્ટ કે કાચા માલનો ખર્ચ? તપાસો.</div>';
      if (rk.f_np) al += '<div class="alert">નફો પાછલા ક્વાર્ટર કરતાં ' + Math.round(-(rk.qoq_np || 0) * 100) + '% ઘટ્યો છે (ઋતુની અસર પણ હોઈ શકે).</div>';
      if (rk.big) al += '<div class="alert">માર્કેટ કેપ ₹5000 કરોડથી વધુ છે (સ્કેનરના દાયરા બહાર, ફક્ત ટ્રેક).</div>';
      h += al;
    }
    if (rs) h += '<div class="card"><b>નફાકારકતા (' + esc(rs.q1_label || "") + ')</b><div class="kv"><span>OPM</span><b>' + n1(rs.opm_q1) + '%</b></div><div class="kv"><span>ચોખ્ખો નફો માર્જિન</span><b>' + n1(rs.npm_q1) + '%</b></div><div class="kv"><span>EPS (ક્વાર્ટર)</span><b>' + n1(rs.eps_q1) + '</b></div><div class="kv"><span>EPS (વાર્ષિક ' + esc(rs.fy_label || "") + ')</span><b>' + n1(rs.eps_fy) + "</b></div></div>";
    h += '<div class="card"><b>દેવું, ROE, ROCE, રોકડ-પ્રવાહ</b><div class="mut">ડેટા આવી રહ્યો છે. હજી ડેટાબેઝમાં નથી, એટલે સ્કોરમાં ગણાયો નથી.</div></div>';
    if (fq.length) {
      var rows = fq.slice(0, 5).map(function (q) { var ly = fq.filter(function (z) { return z.qtrid === q.qtrid - 4; })[0]; return "<tr><td>" + qlabel(q.qtrid) + "</td><td>" + n0(q.sales) + (ly ? '<div class="mut" style="font-size:11px">ગ.વ. ' + n0(ly.sales) + "</div>" : "") + "</td><td>" + n1(q.profit) + (ly ? '<div class="mut" style="font-size:11px">ગ.વ. ' + n1(ly.profit) + "</div>" : "") + "</td><td class=\"" + (ly && ly.sales ? cls(q.sales / ly.sales - 1) : "") + '">' + (ly && ly.sales ? pc(q.sales / ly.sales - 1) : "—") + "</td><td class=\"" + (ly && ly.profit > 0 ? cls(q.profit / ly.profit - 1) : "") + '">' + (ly && ly.profit > 0 ? pc(q.profit / ly.profit - 1) : "—") + "</td></tr>"; }).join("");
      h += '<div class="card"><b>છેલ્લા ક્વાર્ટર (₹ કરોડ)</b><table><tr><th>ક્વાર્ટર</th><th>વેચાણ</th><th>નફો</th><th>વેચાણ YoY</th><th>નફો YoY</th></tr>' + rows + "</table></div>";
    }
    if (sh.length) h += '<div class="card"><b>પ્રમોટર હિસ્સો</b><table>' + sh.map(function (s, i) { var nx = sh[i + 1], d = nx && nx.promoter_pct != null && s.promoter_pct != null ? s.promoter_pct - nx.promoter_pct : null; return "<tr><td>" + qlabel(s.qtrid) + "</td><td>" + n1(s.promoter_pct) + "%</td><td class=\"" + (d == null ? "" : d >= 0.05 ? "good" : d <= -0.05 ? "bad" : "") + "\">" + (d == null ? "" : (d > 0 ? "+" : "") + n1(d)) + "</td></tr>"; }).join("") + "</table></div>";
    if (an.length) h += '<div class="card"><b>તાજી જાહેરાતો</b>' + an.map(function (x) { return '<div class="kv" style="display:block"><b>' + esc(x.headline) + '</b><div class="mut">' + esc((x.announced_at || "").slice(0, 10)) + (x.summary_gu ? " · " + esc(x.summary_gu) : "") + "</div></div>"; }).join("") + "</div>";
    var KW = /regulation 29|sast|takeover|substantial acquisition|regulation 7|7\(2\)|insider|pledge|encumbr|regulation 31|preferential|warrant|qip|rights issue|offer for sale/i, cut = Date.now() - 60 * 86400000;
    var fl = anAll.filter(function (x) { return KW.test(x.headline || "") && !/trading window/i.test(x.headline || "") && Date.parse(x.announced_at) >= cut; });
    h += '<div class="card"><b>પ્રમોટર/ઇનસાઇડર સંબંધિત જાહેરાતો (છેલ્લા 60 દિવસ)</b>' + (fl.length ? fl.map(function (x) { return '<div class="kv" style="display:block"><b>' + esc(x.headline) + '</b><div class="mut">' + esc((x.announced_at || "").slice(0, 10)) + "</div></div>"; }).join("") : '<div class="mut">કોઈ મળી નથી (જાહેરાતોનો ડેટા ફક્ત જેટલો લીધો હોય તેટલો જ છે).</div>') + "</div>";
    var wl = localStorage.getItem("wl_" + code);
    h += '<div class="card"><b>ખરીદ પહેલાં</b><div class="mut">48 કલાકનો વિચાર-સમય નિયમ: ' + (wl ? (Date.now() - Number(wl) >= 172800000 ? '<b class="good">પૂરો થયો</b>' : '<b class="bad">હજી ' + Math.ceil((172800000 - (Date.now() - Number(wl))) / 3600000) + " કલાક બાકી</b>") : "શરૂ નથી થયો") + "</div>" +
      (wl ? "" : '<button class="btn sec" id="wlb">વિચારમાં ઉમેરો (48 કલાક શરૂ)</button>') + '<button class="btn" id="buyb">ખરીદ નોંધ બનાવો</button></div>' + disc();
    main.innerHTML = '<button class="btn sec" style="margin:0 0 10px" id="back">← પાછા</button>' + h;
    $("back").onclick = function () { go("rank"); };
    if ($("wlb")) $("wlb").onclick = function () { localStorage.setItem("wl_" + code, String(Date.now())); detail(code); };
    $("buyb").onclick = function () { tradeForm("BUY"); };
  }).catch(fail);
}

/* ---------- ટ્રેડ ફોર્મ ---------- */
function tradeForm(side, pos) {
  var rk = cur && cur.rk, code = cur.code; setTitle(side === "BUY" ? "ખરીદ નોંધ" : "વેચાણ નોંધ");
  var wl = Number(localStorage.getItem("wl_" + code) || 0), cool = wl && Date.now() - wl >= 172800000;
  var h = '<div class="card"><b>' + esc(cur.name) + "</b>";
  if (side === "BUY") {
    if (rk && rk.grp === "E") h += '<div class="alert">પરિણામ બગડતા (E) ગ્રુપ છે.</div>';
    if (rk && rk.stable === false) h += '<div class="alert r">કમાણી સ્થિર નથી (છેલ્લા 4 ક્વાર્ટરમાં ખોટ, વાર્ષિક EPS ખોટમાં, કે ડેટા અધૂરો). સ્કોર 69.9 થી વધુ નહીં બતાવાય.</div>';
    if (rk && (!rk.yoy_known || rk.price_suspect)) h += '<div class="alert">ડેટા અધૂરો કે શંકાસ્પદ છે, સાવચેત રહો.</div>';
    if (rk && rk.pp_dec) h += '<div class="alert r">પ્રમોટરે હિસ્સો ઘટાડ્યો છે.</div>';
    if (rk && (rk.dval || 0) < 2000000) h += '<div class="alert r">લિક્વિડિટી ₹20 લાખથી ઓછી છે.</div>';
    h += '<div class="alert">₹' + n0(cap()) + ' મૂડી માટે એક શેર લગભગ ₹' + n0(cap() * 0.10) + "-" + n0(cap() * 0.125) + " સુધી (10-12%, 8 શેરનું આયોજન).</div>";
  }
  h += '<label>તારીખ</label><input id="td" type="date" value="' + new Date().toISOString().slice(0, 10) + '"><label>શેરની સંખ્યા</label><input id="qty" type="number" inputmode="decimal" value="' + (pos ? pos.qty : "") + '"><label>ભાવ (₹)</label><input id="pr" type="number" inputmode="decimal" value="' + (rk && rk.price ? Math.round(rk.price * 100) / 100 : "") + '"><label>ખર્ચ (બ્રોકરેજ, STT, DP, બધું ₹)</label><input id="fe" type="number" inputmode="decimal" value="0">';
  if (side === "BUY") {
    h += '<label>થીસિસ: આ કંપની કેમ સારી છે (ફરજિયાત)</label><textarea id="th" rows="3"></textarea><label>"ખોટું પડ્યું" ક્યારે ગણાય (ફરજિયાત)</label><textarea id="brk" rows="2" placeholder="દા.ત. નફો અને વેચાણ બંને ઘટે, પ્રમોટર હિસ્સો ઘટાડે"></textarea>' +
      '<div class="kv" style="display:block">' + (cool ? '<b class="good">☑ 48 કલાકનો વિચાર-સમય પૂરો</b>' : '<label><input type="checkbox" id="rush" style="width:auto;margin:0 6px 0 0"> 48 કલાક પૂરા નથી, છતાં ખરીદું છું (ઉતાવળની ભૂલ તરીકે નોંધાશે)</label>') + "</div>";
  } else {
    h += '<label>ભૂલનો પ્રકાર (હોય તો)</label><select id="mt"><option value="">કોઈ ભૂલ નથી</option><option>સ્ટોપ −40% લાગ્યો (નિયમ)</option><option>થીસિસ તૂટી (નિયમ)</option><option>ફક્ત ભાવ જોઈ વેચ્યું</option><option>ડર/ઉતાવળ</option><option>નફો બુક કર્યો</option></select><label>નોંધ</label><textarea id="nt" rows="2"></textarea>';
  }
  h += '<div id="fm" class="bad"></div><button class="btn" id="sv">સાચવો</button><button class="btn sec" id="cx">રદ</button></div>';
  main.innerHTML = h;
  $("cx").onclick = function () { detail(code); };
  $("sv").onclick = function () {
    var qty = Number($("qty").value), pr = Number($("pr").value), fe = Number($("fe").value) || 0;
    if (!(qty > 0) || !(pr > 0)) { $("fm").textContent = "સંખ્યા અને ભાવ ભરો."; return; }
    var row = { bse_code: code, side: side, trade_date: $("td").value, qty: qty, price: pr, fees: fe, score: rk ? rk.score_capped : null, grade: rk ? rk.grp : null };
    if (side === "BUY") {
      var th = $("th").value.trim(), br = $("brk").value.trim();
      if (!th || !br) { $("fm").textContent = "થીસિસ અને 'ખોટું પડ્યું' ની શરત બંને લખવી ફરજિયાત છે."; return; }
      row.thesis = th; row.break_rule = br; if (!cool) { row.mistake_tag = "ઉતાવળ: 48 કલાક પહેલાં ખરીદી"; if (!$("rush").checked) { $("fm").textContent = "48 કલાક પૂરા નથી. રાહ જુઓ, અથવા ટિક કરીને આગળ વધો."; return; } }
    } else { row.mistake_tag = $("mt").value || null; row.note = $("nt").value.trim() || null; }
    sb.from("trades").insert(row).then(function (r) { if (r.error) { $("fm").textContent = "સાચવાયું નહીં: " + r.error.message; return; } go("pf"); });
  };
}

/* ---------- પોર્ટફોલિયો ---------- */
function positions(trades) {
  var m = {};
  trades.slice().sort(function (a, b) { return a.trade_date < b.trade_date ? -1 : a.trade_date > b.trade_date ? 1 : a.id - b.id; }).forEach(function (t) {
    var p = m[t.bse_code] || (m[t.bse_code] = { code: t.bse_code, qty: 0, cost: 0, real: 0, fees: 0, thesis: null, brk: null, first: t.trade_date });
    p.fees += Number(t.fees || 0);
    if (t.side === "BUY") { p.qty += Number(t.qty); p.cost += Number(t.qty) * Number(t.price); p.thesis = t.thesis || p.thesis; p.brk = t.break_rule || p.brk; }
    else { var avg = p.qty > 0 ? p.cost / p.qty : 0; p.real += Number(t.qty) * (Number(t.price) - avg); p.qty -= Number(t.qty); p.cost -= Number(t.qty) * avg; }
  });
  return Object.keys(m).map(function (k) { return m[k]; });
}
function portfolioView() {
  setTitle("પોર્ટફોલિયો"); loading();
  sb.from("trades").select("*").order("trade_date").then(function (r) {
    if (r.error) return fail(r.error);
    var ps = positions(r.data || []), open = ps.filter(function (p) { return p.qty > 0.0001; });
    var codes = open.map(function (p) { return p.code; });
    var q1 = codes.length ? sb.from("v_app_rank").select("bse_code,name,price,score_capped,grp").in("bse_code", codes) : Promise.resolve({ data: [] });
    var q2 = codes.length ? sb.from("universe").select("bse_code,name").in("bse_code", codes) : Promise.resolve({ data: [] });
    var q3 = codes.length ? sb.from("price_weekly_adj").select("bse_code,d,p").in("bse_code", codes).order("d", { ascending: false }).limit(codes.length * 3) : Promise.resolve({ data: [] });
    Promise.all([q1, q2, q3]).then(function (z) {
      var rk = {}, nm = {}, lastp = {};
      (z[0].data || []).forEach(function (x) { rk[x.bse_code] = x; }); (z[1].data || []).forEach(function (x) { nm[x.bse_code] = x.name; });
      (z[2].data || []).forEach(function (x) { if (!lastp[x.bse_code]) lastp[x.bse_code] = x.p; });
      var C = cap(), inv = 0, val = 0, h = "", alerts = "";
      open.forEach(function (p) { var pr = (rk[p.code] && rk[p.code].price) || lastp[p.code] || p.cost / p.qty; p.cur = pr; p.val = p.qty * pr; inv += p.cost; val += p.val; });
      var cash = C - inv, big = open.reduce(function (a, p) { return Math.max(a, p.val); }, 0);
      h += '<div class="card"><div class="kv"><span>મૂડી</span><b>' + inr(C) + '</b></div><div class="kv"><span>રોકાણ (ખરીદ કિંમતે)</span><b>' + inr(inv) + '</b></div><div class="kv"><span>હાલનું મૂલ્ય</span><b>' + inr(val) + '</b></div><div class="kv"><span>રોકડ (અંદાજ)</span><b>' + inr(cash) + '</b></div><div class="kv"><span>શેર</span><b>' + open.length + ' / 6-8 લક્ષ્ય</b></div><div class="kv"><span>સૌથી મોટો હિસ્સો</span><b>' + (val ? Math.round(big / val * 100) + "%" : "—") + "</b></div></div>";
      if (open.length > 10) alerts += '<div class="alert">10 થી વધુ શેર: ₹' + n0(C) + " માટે વધારે ફેલાવો, ખર્ચ ભારે પડે.</div>";
      if (C && cash / C < 0.08) alerts += '<div class="alert">રોકડ 8% થી ઓછી છે (લક્ષ્ય 10-15%).</div>';
      open.forEach(function (p) {
        var avg = p.cost / p.qty, chg = p.cur / avg - 1, a = "";
        if (p.cur <= avg * STOP) a = '<div class="alert r">સ્ટોપ −40% લાગી ગયો: સાપ્તાહિક બંધ ભાવ ખરીદભાવથી 40% નીચે છે. નિયમ પ્રમાણે વેચવાનો સમય.</div>';
        else if (chg <= -0.3) a = '<div class="alert">−30% થી નીચે: સ્ટોપ (−40%) નજીક છે. થીસિસ ફરી તપાસો.</div>';
        else if (p.cur >= avg * 2) a = '<div class="alert">ભાવ બમણો થયો: થીસિસ ફરી તપાસો, થોડો નફો બુક કરવો હોય તો તમારો નિર્ણય. ઓટોમેટિક વેચાણ નહીં.</div>';
        h += '<div class="card" data-c="' + esc(p.code) + '"><div class="row"><b>' + esc(nm[p.code] || p.code) + '</b><b class="' + cls(chg) + '">' + pc(chg) + '</b></div>' + a +
          '<div class="kv"><span>સંખ્યા × સરેરાશ</span><b>' + n0(p.qty) + " × " + n1(avg) + '</b></div><div class="kv"><span>હાલનો ભાવ</span><b>' + n1(p.cur) + '</b></div><div class="kv"><span>સ્ટોપ ભાવ (−40%)</span><b>' + n1(avg * STOP) + '</b></div>' +
          (p.thesis ? '<div class="mut"><b>થીસિસ:</b> ' + esc(p.thesis) + '</div><div class="mut"><b>ખોટું પડ્યું ગણાય:</b> ' + esc(p.brk) + "</div>" : "") +
          '<button class="btn sec sellb" data-s="' + esc(p.code) + '" data-q="' + p.qty + '" data-n="' + esc(nm[p.code] || p.code) + '">વેચાણ નોંધ</button></div>';
      });
      if (!open.length) h += '<div class="card mut">હજી કોઈ ખુલ્લું હોલ્ડિંગ નથી. રેન્ક યાદીમાંથી કંપની ખોલી "ખરીદ નોંધ બનાવો" દબાવો.</div>';
      var realized = ps.reduce(function (a, p) { return a + p.real; }, 0), fees = ps.reduce(function (a, p) { return a + p.fees; }, 0);
      h += '<div class="card"><div class="kv"><span>બુક થયેલો નફો/નુકસાન (ખર્ચ પહેલાં)</span><b class="' + cls(realized) + '">' + inr(realized) + '</b></div><div class="kv"><span>કુલ ખર્ચ</span><b>' + inr(fees) + "</b></div></div>";
      main.innerHTML = alerts + h + disc();
      Array.prototype.forEach.call(main.querySelectorAll(".sellb"), function (b) { b.onclick = function (e) { e.stopPropagation(); cur = { code: b.dataset.s, name: b.dataset.n, rk: rk[b.dataset.s] || null }; tradeForm("SELL", { qty: Number(b.dataset.q) }); }; });
      Array.prototype.forEach.call(main.querySelectorAll("[data-c]"), function (b) { b.onclick = function () { detail(b.dataset.c); }; });
    }).catch(fail);
  });
}

/* ---------- જર્નલ ---------- */
function journalView() {
  setTitle("ટ્રેડ જર્નલ"); loading();
  sb.from("trades").select("*").order("trade_date", { ascending: false }).order("id", { ascending: false }).then(function (r) {
    if (r.error) return fail(r.error);
    var ts = r.data || [], codes = Array.from(new Set(ts.map(function (t) { return t.bse_code; })));
    if (!codes.length) { main.innerHTML = '<div class="card mut">હજી કોઈ ટ્રેડ નોંધાયો નથી.</div>' + disc(); return; }
    Promise.all([sb.from("universe").select("bse_code,name").in("bse_code", codes), sb.from("v_app_rank").select("bse_code,price").in("bse_code", codes)]).then(function (z) {
      var nm = {}, pr = {}; (z[0].data || []).forEach(function (x) { nm[x.bse_code] = x.name; }); (z[1].data || []).forEach(function (x) { pr[x.bse_code] = x.price; });
      var tags = ts.filter(function (t) { return t.mistake_tag; }).length;
      var h = '<div class="card"><div class="kv"><span>કુલ નોંધ</span><b>' + ts.length + '</b></div><div class="kv"><span>ભૂલ-ટૅગવાળી</span><b>' + tags + "</b></div></div>";
      ts.forEach(function (t) {
        var after = "";
        if (t.side === "SELL" && pr[t.bse_code]) { var ch = pr[t.bse_code] / Number(t.price) - 1; after = '<div class="mut">વેચ્યા પછી ભાવ: <b class="' + cls(ch) + '">' + pc(ch) + "</b>" + (ch >= 1 ? ' <span class="chip r">વહેલા વેચવાની ભૂલ?</span>' : "") + "</div>"; }
        h += '<div class="card"><div class="row"><b>' + esc(nm[t.bse_code] || t.bse_code) + '</b><span class="chip ' + (t.side === "BUY" ? "g" : "y") + '">' + (t.side === "BUY" ? "ખરીદ" : "વેચાણ") + "</span></div>" +
          '<div class="mut">' + esc(t.trade_date) + " · " + n0(t.qty) + " × " + n1(t.price) + " · ખર્ચ " + inr(t.fees) + (t.grade ? " · ગ્રેડ " + esc(t.grade) + " · સ્કોર " + n0(t.score) : "") + "</div>" +
          (t.thesis ? '<div class="mut"><b>થીસિસ:</b> ' + esc(t.thesis) + "</div>" : "") + (t.break_rule ? '<div class="mut"><b>ખોટું ગણાય:</b> ' + esc(t.break_rule) + "</div>" : "") +
          (t.note ? '<div class="mut">' + esc(t.note) + "</div>" : "") + (t.mistake_tag ? '<span class="chip r">' + esc(t.mistake_tag) + "</span>" : "") + after + "</div>";
      });
      main.innerHTML = h + disc();
    }).catch(fail);
  });
}

/* ---------- સેટિંગ ---------- */
function settingsView() {
  setTitle("સેટિંગ");
  main.innerHTML = '<div class="card"><label>કુલ ટ્રેડિંગ મૂડી (₹)</label><input id="cp" type="number" inputmode="numeric" value="' + cap() + '"><button class="btn" id="cs">સાચવો</button></div>' +
    '<div class="card"><div class="kv"><span>લોગિન</span><b>' + esc(user && user.email) + '</b></div><button class="btn sec" id="lo">લોગ આઉટ</button></div>' + disc();
  $("cs").onclick = function () { localStorage.setItem("capital", String(Number($("cp").value) || 20000)); go("pf"); };
  $("lo").onclick = function () { sb.auth.signOut().then(function () { user = null; login(); }); };
}

start();
