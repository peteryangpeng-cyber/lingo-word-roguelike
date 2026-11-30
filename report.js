/* ==========================================================================
 * Lingo 词灵远征 · 学习报告 PDF 生成器（零依赖 / 离线可用）
 * 原理：Canvas 绘制报告页（中文走系统字体）→ JPEG → 手写 PDF 封装（DCTDecode 内嵌图像）
 * 不依赖任何 CDN / 外部库；生成的是真正的 .pdf 文件，可预览、下载、保存。
 * 全局 API：window.LingoReport
 * ========================================================================== */
(function () {
  'use strict';

  var STORE_KEY = 'lingo.reports';
  var PAGE_W = 1240, PAGE_H = 1754;          // A4 @150dpi
  var PAD = 96, BOTTOM = PAGE_H - 96;
  var FONT = '"PingFang SC","Microsoft YaHei","Hiragino Sans GB",sans-serif';
  var C = {
    ink: '#1c2b30', sub: '#5c6b72', line: '#d8e0e4', soft: '#f4f7f8',
    primary: '#2f7d8c', primarySoft: '#e7f3f4', green: '#2e8b57',
    red: '#c0392b', redSoft: '#fdeceb', amber: '#b8860b', amberSoft: '#fff6e0'
  };

  /* ---------- 工具 ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtTime(ts) {
    var d = new Date(ts || Date.now());
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) + ' ' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function safeName(s) { return String(s).replace(/[\\/:*?"<>|\s]+/g, '-').replace(/-+/g, '-').slice(0, 40); }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }

  /* ---------- 文本换行 ---------- */
  function wrapText(ctx, text, maxW) {
    var out = [], line = '';
    var chars = String(text == null ? '' : text).split('');
    for (var i = 0; i < chars.length; i++) {
      var test = line + chars[i];
      if (ctx.measureText(test).width > maxW && line) { out.push(line); line = chars[i]; }
      else line = test;
    }
    if (line) out.push(line);
    return out;
  }

  /* ---------- 多页 Canvas 排版器 ---------- */
  function Reporter(report) {
    this.report = report;
    this.pages = [];
    this.canvas = null;
    this.ctx = null;
    this.y = 0;
    this.newPage();
  }
  Reporter.prototype.newPage = function () {
    var cv = document.createElement('canvas');
    cv.width = PAGE_W; cv.height = PAGE_H;
    var ctx = cv.getContext('2d');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    // 顶部色条
    ctx.fillStyle = C.primary; ctx.fillRect(0, 0, PAGE_W, 16);
    // 页脚
    ctx.fillStyle = C.sub; ctx.font = '20px ' + FONT; ctx.textAlign = 'center';
    ctx.fillText('词灵远征 · Lingo Word Roguelite    ·    第 ' + (this.pages.length + 1) + ' 页', PAGE_W / 2, PAGE_H - 46);
    this.canvas = cv; this.ctx = ctx; this.y = PAD;
    this.pages.push(cv);
  };
  Reporter.prototype.ensure = function (need) { if (this.y + need > BOTTOM) this.newPage(); };
  Reporter.prototype.line = function (text, opt) {
    opt = opt || {};
    var ctx = this.ctx, size = opt.size || 26, weight = opt.weight || '400';
    ctx.font = weight + ' ' + size + 'px ' + FONT;
    ctx.fillStyle = opt.color || C.ink;
    var align = opt.align || 'left';
    ctx.textAlign = align;
    var x = opt.x != null ? opt.x : (align === 'center' ? PAGE_W / 2 : (align === 'right' ? PAGE_W - PAD : PAD));
    var lines = wrapText(ctx, text, opt.maxW || (PAGE_W - PAD * 2));
    var lh = opt.lh || Math.round(size * 1.55);
    this.ensure(lines.length * lh + (opt.gap || 0));
    ctx = this.ctx; // ensure 可能换页，刷新 ctx（否则内容会画到上一页导致重叠）
    ctx.font = weight + ' ' + size + 'px ' + FONT;
    ctx.fillStyle = opt.color || C.ink;
    ctx.textAlign = align;
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], x, this.y + size);
      this.y += lh;
    }
    this.y += opt.gap || 0;
  };
  Reporter.prototype.section = function (title) {
    this.ensure(96);
    var ctx = this.ctx;
    ctx.fillStyle = C.primarySoft;
    ctx.fillRect(PAD - 12, this.y - 4, PAGE_W - (PAD - 12) * 2, 54);
    ctx.fillStyle = C.primary;
    ctx.fillRect(PAD - 12, this.y - 4, 8, 54);
    ctx.font = '700 30px ' + FONT; ctx.textAlign = 'left';
    ctx.fillText(title, PAD + 8, this.y + 32);
    this.y += 78;
  };
  Reporter.prototype.kv = function (label, value, color) {
    var ctx = this.ctx;
    ctx.font = '400 25px ' + FONT; ctx.textAlign = 'left';
    var lw = ctx.measureText(label).width;
    var maxW = PAGE_W - PAD * 2 - lw - 24;
    ctx.font = '600 25px ' + FONT;
    var lines = wrapText(ctx, String(value == null ? '—' : value), maxW);
    var lh = 38;
    this.ensure(lines.length * lh + 6);
    ctx = this.ctx; // ensure 可能换页，刷新 ctx
    ctx.font = '400 25px ' + FONT; ctx.fillStyle = C.sub;
    ctx.fillText(label, PAD + 8, this.y + 25);
    ctx.font = '600 25px ' + FONT; ctx.fillStyle = color || C.ink;
    for (var i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], PAD + 8 + lw + 24, this.y + 25 + i * lh);
    }
    this.y += Math.max(lh, lines.length * lh) + 6;
  };
  Reporter.prototype.chips = function (items, color) {
    if (!items || !items.length) { this.line('（无）', { size: 24, color: C.sub, gap: 8 }); return; }
    var ctx = this.ctx, x = PAD + 8, y = this.y;
    ctx.font = '600 23px ' + FONT; ctx.textAlign = 'left';
    for (var i = 0; i < items.length; i++) {
      var t = String(items[i]);
      var w = ctx.measureText(t).width + 34;
      if (x + w > PAGE_W - PAD) { x = PAD + 8; y += 50; }
      if (y + 44 > BOTTOM) { this.y = y; this.newPage(); ctx = this.ctx; x = PAD + 8; y = this.y; ctx.font = '600 23px ' + FONT; ctx.textAlign = 'left'; }
      ctx.fillStyle = color || C.primarySoft;
      roundRect(ctx, x, y, w, 40, 10); ctx.fill();
      ctx.fillStyle = color === C.redSoft ? C.red : (color === C.amberSoft ? C.amber : C.primary);
      ctx.fillText(t, x + 17, y + 27);
      x += w + 12;
    }
    this.y = y + 56;
  };
  Reporter.prototype.table = function (rows) {
    // 注意：ensure() 可能触发 newPage() 换页，换页后 this.ctx 会变。
    // 因此每次绘制前都要重新取 this.ctx，绝不能缓存，否则内容会画到上一页。
    this.ensure(56);
    var ctx = this.ctx;
    ctx.fillStyle = C.soft; ctx.fillRect(PAD - 4, this.y, PAGE_W - (PAD - 4) * 2, 48);
    ctx.font = '700 23px ' + FONT; ctx.fillStyle = C.sub; ctx.textAlign = 'left';
    ctx.fillText('单词 / 内容', PAD + 8, this.y + 31);
    ctx.fillText('题型', PAD + 500, this.y + 31);
    ctx.fillText('作答', PAD + 700, this.y + 31);
    ctx.fillText('结果', PAD + 980, this.y + 31);
    this.y += 48;
    rows.forEach(function (r) {
      this.ensure(46);
      ctx = this.ctx; // 换页后刷新 ctx
      ctx.font = '500 23px ' + FONT; ctx.textAlign = 'left';
      ctx.fillStyle = r.ok ? C.ink : C.red;
      ctx.fillText(clip(ctx, r.word, 460), PAD + 8, this.y + 30);
      ctx.fillStyle = C.sub; ctx.font = '400 22px ' + FONT;
      ctx.fillText(clip(ctx, r.type, 180), PAD + 500, this.y + 30);
      ctx.fillText(clip(ctx, r.given, 250), PAD + 700, this.y + 30);
      ctx.fillStyle = r.ok ? C.green : C.red; ctx.font = '700 23px ' + FONT;
      ctx.fillText(r.ok ? '正确' : '错误', PAD + 980, this.y + 30);
      this.y += 46;
    }, this);
    this.y += 14;
  };
  function clip(ctx, s, maxW) {
    s = String(s == null ? '' : s);
    if (ctx.measureText(s).width <= maxW) return s;
    var out = '';
    for (var i = 0; i < s.length; i++) { if (ctx.measureText(out + s[i] + '…').width > maxW) break; out += s[i]; }
    return out + '…';
  }
  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
  }

  /* ---------- 绘制报告 ---------- */
  function drawReport(report) {
    var R = new Reporter(report), ctx = R.ctx;
    // 标题区
    ctx.textAlign = 'left';
    ctx.font = '800 52px ' + FONT; ctx.fillStyle = C.ink;
    ctx.fillText(report.title || '学习报告', PAD, PAD + 44);
    R.y += 74;
    R.line(report.subtitle || '', { size: 27, color: C.sub, gap: 10 });
    R.line('生成时间：' + fmtTime(report.ts) + '    ·    报告编号：' + report.id, { size: 22, color: C.sub, gap: 26 });

    // 1 主题与摘要
    R.section('一、本次主题与内容摘要');
    R.kv('活动主题', report.theme);
    R.line(report.summary || '本次练习已完成。', { size: 25, color: C.ink, gap: 22 });

    // 2 学习目标
    R.section('二、学习目标');
    (report.goals || []).forEach(function (g, i) { R.line((i + 1) + '. ' + g, { size: 25, gap: 6 }); });
    R.y += 12;

    // 3 过程记录
    R.section('三、过程记录');
    var proc = report.process || [];
    var half = Math.ceil(proc.length / 2);
    var ctx2 = R.ctx, startY = R.y;
    for (var i = 0; i < proc.length; i++) {
      var col = i < half ? 0 : 1, row = i < half ? i : i - half;
      var px = PAD + 8 + col * 560, py = startY + row * 46;
      ctx2.font = '400 24px ' + FONT; ctx2.fillStyle = C.sub; ctx2.textAlign = 'left';
      ctx2.fillText(proc[i].label, px, py + 25);
      ctx2.font = '700 25px ' + FONT; ctx2.fillStyle = C.ink;
      ctx2.fillText(String(proc[i].value), px + 250, py + 25);
    }
    R.y = startY + half * 46 + 20;

    // 4 答题结果
    R.section('四、答题 / 互动结果');
    R.line('答对 ' + report.score.correct + ' / ' + report.score.total + ' 题    正确率 ' + pct(report.score.correct, report.score.total) + '%' + (report.score.stars ? '    评价 ' + '★'.repeat(report.score.stars) : ''),
      { size: 27, weight: '700', color: C.primary, gap: 18 });

    // 5 得分与进度
    R.section('五、得分与进度');
    var sc = report.score;
    var items = [];
    if (sc.xp != null) items.push('经验 +' + sc.xp);
    if (sc.coins != null) items.push('金币 +' + sc.coins);
    if (sc.dust != null) items.push('星尘 +' + sc.dust);
    if (sc.level != null) items.push('当前等级 Lv.' + sc.level);
    if (sc.mastery != null) items.push('真实掌握率 ' + sc.mastery + '%');
    if (sc.streak != null) items.push('连胜 ' + sc.streak + ' 天');
    R.chips(items, C.primarySoft);

    // 6 错题 / 难点
    R.section('六、错题与难点');
    R.line('本次答错 ' + (report.wrong || []).length + ' 题，建议重点复习以下内容：', { size: 24, color: C.sub, gap: 12 });
    if (report.wrong && report.wrong.length) {
      R.chips(report.wrong.slice(0, 24).map(function (w) { return w.en ? (w.en + ' ' + (w.zh || '')) : String(w); }), C.redSoft);
    } else {
      R.line('太棒了！本次没有错题，保持节奏。', { size: 25, color: C.green, gap: 12 });
    }

    // 7 重点知识点
    R.section('七、重点知识点');
    if (report.points && report.points.length) {
      report.points.slice(0, 20).forEach(function (p) {
        R.line('• ' + (p.en || p) + (p.zh ? '  —  ' + p.zh : '') + (p.note ? '（' + p.note + '）' : ''), { size: 24, gap: 6 });
      });
    } else {
      R.line('本次未产生新的重点词，继续积累。', { size: 24, color: C.sub });
    }
    R.y += 12;

    // 8 复习建议
    R.section('八、后续复习建议');
    (report.advice || []).forEach(function (a, i) { R.line((i + 1) + '. ' + a, { size: 25, gap: 8 }); });
    R.y += 18;

    // 9 逐题明细
    if (report.answers && report.answers.length) {
      R.section('九、逐题明细');
      R.table(report.answers.slice(0, 30));
    }

    // 结尾说明
    R.line('—— 本报告由词灵远征自动生成，数据保存在本机，仅供线下回顾使用。——', { size: 20, color: C.sub, align: 'center', gap: 0 });
    return R.pages;
  }

  /* ---------- 手写 PDF 封装（内嵌 JPEG 图像页） ---------- */
  function b64ToBytes(b64) {
    var bin = atob(b64), len = bin.length, out = new Uint8Array(len);
    for (var i = 0; i < len; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function buildPDF(canvases) {
    var enc = new TextEncoder();
    var chunks = [];
    function put(str) { chunks.push(typeof str === 'string' ? enc.encode(str) : str); }
    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    var n = canvases.length;
    var pageObjIds = [], contentObjIds = [], imgObjIds = [];
    // 对象编号：1=Catalog 2=Pages, 页面从3开始，每页占3个对象(page/content/image)
    var nextId = 3;
    for (var i = 0; i < n; i++) { pageObjIds.push(nextId++); contentObjIds.push(nextId++); imgObjIds.push(nextId++); }
    var totalObjs = nextId - 1;
    var offsets = new Array(totalObjs + 1);

    function obj(id, body) { offsets[id] = chunks.reduce(function (s, c) { return s + c.length; }, 0); put(id + ' 0 obj\n' + body + '\nendobj\n'); }

    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    var kids = pageObjIds.map(function (id) { return id + ' 0 R'; }).join(' ');
    obj(2, '<< /Type /Pages /Kids [' + kids + '] /Count ' + n + ' >>');

    for (var p = 0; p < n; p++) {
      var pid = pageObjIds[p], cid = contentObjIds[p], iid = imgObjIds[p];
      obj(pid, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + PAGE_W + ' ' + PAGE_H + '] /Resources << /XObject << /Im0 ' + iid + ' 0 R >> >> /Contents ' + cid + ' 0 R >>');
      var jpeg = b64ToBytes(canvases[p].toDataURL('image/jpeg', 0.92).split(',')[1]);
      // DCTDecode：JPEG 可直接内嵌
      var imgHead = '<< /Type /XObject /Subtype /Image /Width ' + PAGE_W + ' /Height ' + PAGE_H + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpeg.length + ' >>\nstream\n';
      offsets[iid] = chunks.reduce(function (s, c) { return s + c.length; }, 0);
      chunks.push(enc.encode(imgHead));
      chunks.push(jpeg);
      chunks.push(enc.encode('\nendstream'));
      put('');
      var content = 'q\n' + PAGE_W + ' 0 0 ' + PAGE_H + ' 0 0 cm\n/Im0 Do\nQ\n';
      obj(cid, '<< /Length ' + enc.encode(content).length + ' >>\nstream\n' + content + 'endstream');
    }

    var xrefPos = chunks.reduce(function (s, c) { return s + c.length; }, 0);
    put('xref\n0 ' + (totalObjs + 1) + '\n');
    put('0000000000 65535 f \n');
    for (var k = 1; k <= totalObjs; k++) {
      var off = offsets[k] == null ? 0 : offsets[k];
      put(String(off).padStart(10, '0') + ' 00000 n \n');
    }
    put('trailer\n<< /Size ' + (totalObjs + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n');

    var total = chunks.reduce(function (s, c) { return s + c.length; }, 0);
    var bytes = new Uint8Array(total), pos = 0;
    chunks.forEach(function (c) { bytes.set(c, pos); pos += c.length; });
    return new Blob([bytes], { type: 'application/pdf' });
  }

  /* ---------- 预览 / 下载 / 保存 ---------- */
  function preview(report) {
    var pages = drawReport(report);
    var host = document.getElementById('reportPreview') || (function () {
      var d = document.createElement('div'); d.id = 'reportPreview';
      d.style.cssText = 'position:fixed;inset:0;z-index:100010;background:rgba(10,20,24,.86);display:flex;flex-direction:column';
      document.body.appendChild(d); return d;
    })();
    host.innerHTML = '<div style="display:flex;align-items:center;gap:10px;padding:10px 14px;background:#fff">' +
      '<b style="font-size:15px;flex:1">📄 报告预览 · ' + esc(report.title) + '</b>' +
      '<button id="rpDl" style="padding:9px 14px;border:none;border-radius:9px;background:#2f7d8c;color:#fff;font-weight:700;cursor:pointer">下载 PDF</button>' +
      '<button id="rpSave" style="padding:9px 14px;border:1px solid #d8e0e4;border-radius:9px;background:#fff;cursor:pointer">保存</button>' +
      '<button id="rpClose" style="padding:9px 14px;border:1px solid #d8e0e4;border-radius:9px;background:#fff;cursor:pointer">关闭</button></div>' +
      '<div id="rpBody" style="flex:1;overflow:auto;padding:18px;display:flex;flex-direction:column;align-items:center;gap:18px"></div>';
    var body = host.querySelector('#rpBody');
    pages.forEach(function (cv, i) {
      var img = document.createElement('img');
      img.src = cv.toDataURL('image/jpeg', 0.92);
      img.alt = '报告第 ' + (i + 1) + ' 页';
      img.style.cssText = 'width:100%;max-width:840px;background:#fff;box-shadow:0 6px 24px rgba(0,0,0,.3);border-radius:6px';
      body.appendChild(img);
    });
    host.querySelector('#rpClose').onclick = function () { host.style.display = 'none'; };
    host.querySelector('#rpDl').onclick = function () { download(report); };
    host.querySelector('#rpSave').onclick = function () { var r = save(report); alert(r ? '报告已保存到本机，可在「我的 → 学习报告」回看。' : '保存失败（本机存储空间不足）。'); };
    host.style.display = 'flex';
    return host;
  }
  function download(report) {
    var pages = drawReport(report);
    var blob = buildPDF(pages);
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    var d = new Date(report.ts || Date.now());
    var stamp = d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '-' + pad2(d.getHours()) + pad2(d.getMinutes());
    a.href = url;
    a.download = '词灵远征-' + (report.kind === 'battle' ? '远征报告' : '学习报告') + '-' + safeName(report.shortTitle || report.theme || '记录') + '-' + stamp + '-' + pct(report.score.correct, report.score.total) + '分.pdf';
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
    return a.download;
  }
  function list() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '[]'); } catch (e) { return []; }
  }
  function save(report) {
    try {
      var arr = list();
      var idx = -1;
      for (var i = 0; i < arr.length; i++) { if (arr[i] && arr[i].id === report.id) { idx = i; break; } }
      var entry = Object.assign({}, report, { savedAt: Date.now() });
      if (idx >= 0) {
        // 同一份报告重复保存：更新原有那份并置顶，不再新增副本
        arr.splice(idx, 1);
        arr.unshift(entry);
      } else {
        arr.unshift(entry);
        arr = arr.slice(0, 30);
      }
      localStorage.setItem(STORE_KEY, JSON.stringify(arr));
      return true;
    } catch (e) { return false; }
  }
  function get(id) { return list().find(function (r) { return r.id === id; }) || null; }
  function remove(id) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list().filter(function (r) { return r.id !== id; }))); return true; } catch (e) { return false; }
  }
  function newId() { return 'rpt-' + Date.now() + '-' + Math.floor(Math.random() * 1000); }

  /* ---------- 数据采集：学习答题 ---------- */
  function captureStudy(p) {
    p = p || {};
    var answers = (p.answers || []).map(function (a) {
      return {
        word: a.word ? (a.word.en + ' ' + (a.word.zh || '')) : (a.label || '—'),
        type: TYPE_CN[a.type] || a.type || '练习',
        given: a.given == null ? '—' : String(a.given),
        ok: !!a.ok
      };
    });
    var wrong = answers.filter(function (a) { return !a.ok; }).map(function (a) { return { en: a.word.split(' ')[0], zh: a.word.split(' ').slice(1).join(' ') }; });
    var points = (p.points || []).slice(0, 20);
    if (!points.length) points = answers.filter(function (a) { return a.ok; }).slice(0, 10).map(function (a) { var s = a.word.split(' '); return { en: s[0], zh: s.slice(1).join(' ') }; });
    var ratio = pct(p.correct || 0, p.total || answers.length);
    var advice = [];
    if (wrong.length) {
      advice.push('优先复习错词：' + wrong.slice(0, 8).map(function (w) { return w.en; }).join('、') + '。');
      advice.push('在「复习」里选「错词复习」，把答错的词再过 1 遍；连续答对 2 次即可移出错词本。');
    } else advice.push('本次全部答对，建议按间隔复习节奏，2～3 天后再回顾本单元。');
    if (ratio >= 80) advice.push('正确率不错，可以解锁下一关，保持每天 10 分钟的节奏。');
    else advice.push('正确率低于 80%，建议先重学本单元例句，再重新挑战。');
    advice.push('线下可打印本报告，用笔圈出错词，明天优先攻克。');

    return {
      id: newId(), kind: 'study', ts: Date.now(),
      title: '学习报告 · ' + (p.theme || '词汇练习'),
      shortTitle: p.shortTitle || p.theme || '学习',
      theme: p.theme || '词汇练习',
      subtitle: p.subtitle || '词灵远征 · 线下回顾报告',
      summary: p.summary || ('完成「' + (p.theme || '本次练习') + '」，共 ' + (p.total || answers.length) + ' 题，答对 ' + (p.correct || 0) + ' 题，正确率 ' + ratio + '%。'),
      goals: p.goals || ['巩固本单元核心词汇的拼写与词义。', '通过间隔复习提升长期记忆率。'],
      process: p.process || [
        { label: '活动类型', value: p.category || '课程学习' },
        { label: '词库', value: p.bankName || '基础词库' },
        { label: '题目数量', value: (p.total || answers.length) + ' 题' },
        { label: '答对题数', value: (p.correct || 0) + ' 题' },
        { label: '正确率', value: ratio + '%' }
      ],
      score: {
        correct: p.correct || 0, total: p.total || answers.length, ratio: ratio,
        stars: p.stars || 0, xp: p.xp, coins: p.coins, level: p.level,
        mastery: p.mastery, streak: p.streak
      },
      wrong: wrong, points: points, advice: advice, answers: answers
    };
  }

  /* ---------- 数据采集：游戏远征 ---------- */
  function captureBattle(p) {
    p = p || {};
    var answers = (p.answers || []).map(function (a) {
      return {
        word: a.word ? (a.word.en + ' ' + (a.word.zh || '')) : '战斗答题',
        type: TYPE_CN[a.type] || a.type || '战斗',
        given: a.given == null ? '—' : String(a.given),
        ok: !!a.ok
      };
    });
    var wrong = answers.filter(function (a) { return !a.ok; }).map(function (a) { var s = a.word.split(' '); return { en: s[0], zh: s.slice(1).join(' ') }; });
    var ratio = pct(p.correct || 0, p.total || answers.length);
    var theme = p.theme || '词灵远征';
    var advice = [];
    if (wrong.length) {
      advice.push('本局错词 ' + wrong.length + ' 个：' + wrong.slice(0, 8).map(function (w) { return w.en; }).join('、') + '，已自动进入错词本。');
      advice.push('建议进入「记忆回廊」针对性复习，或在「复习」里选错词复习。');
    } else advice.push('本局零失误，词汇掌握扎实，可挑战更高难度或无尽词塔。');
    if (p.won) advice.push('通关成功！可继续推进章节，或用星尘强化词灵。');
    else advice.push('本局未通关，建议先提升词灵等级与遗物搭配，再挑战。');
    advice.push('打印本报告回顾战斗中的错词与知识点，下次远征更有把握。');

    return {
      id: newId(), kind: 'battle', ts: Date.now(),
      title: '远征报告 · ' + theme,
      shortTitle: p.shortTitle || theme,
      theme: theme,
      subtitle: p.subtitle || '词灵远征 · 游戏回顾报告',
      summary: p.summary || ((p.won ? '成功通关' : '远征结束') + '「' + theme + '」，答对 ' + (p.correct || 0) + '/' + (p.total || answers.length) + ' 题，正确率 ' + ratio + '%。'),
      goals: p.goals || ['在远征中答对词条、击败敌人。', '通过战斗巩固词汇，收集遗物提升战力。'],
      process: p.process || [
        { label: '模式', value: p.modeName || '章节远征' },
        { label: '通过层数', value: (p.layers || 0) + ' 层' },
        { label: '答题数', value: (p.total || answers.length) + ' 题' },
        { label: '造成伤害', value: (p.damage || 0) + '' },
        { label: '承受伤害', value: (p.taken || 0) + '' },
        { label: '最高连击', value: (p.maxCombo || 0) + '' }
      ],
      score: {
        correct: p.correct || 0, total: p.total || answers.length, ratio: ratio,
        stars: p.stars || 0, dust: p.dust, xp: p.xp, coins: p.coins, level: p.level,
        mastery: p.mastery, streak: p.streak
      },
      wrong: wrong, points: p.points || [], advice: advice, answers: answers
    };
  }

  var TYPE_CN = { spell: '拼写', blank: '填空', unscramble: '连词', 'choice-zh': '中译英', choice: '选择题', listen: '听音', image: '看图', match: '配对' };

  window.LingoReport = {
    captureStudy: captureStudy, captureBattle: captureBattle,
    preview: preview, download: download,
    save: save, list: list, get: get, remove: remove,
    fmtTime: fmtTime, newId: newId,
    /* 测试用：直接拿绘制页数 / PDF blob */
    _drawReport: drawReport, _buildPDF: buildPDF
  };
})();
