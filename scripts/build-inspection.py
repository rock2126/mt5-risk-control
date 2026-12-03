# -*- coding: utf-8 -*-
import pathlib,json,re,html,datetime
from html.parser import HTMLParser
R=pathlib.Path('/Users/un/trade/finctra')
class Node:
 def __init__(self,t='',a=None,parent=None):self.tag=t;self.a=a or {};self.parent=parent;self.children=[];self.parts=[]
 def text(self):return re.sub(r'\s+',' ',' '.join(x if isinstance(x,str) else x.text() for x in self.parts)).strip()
 def walk(self):
  yield self
  for c in self.children:yield from c.walk()
class Parser(HTMLParser):
 def __init__(self):super().__init__();self.root=Node();self.current=self.root
 def handle_starttag(self,t,a):
  n=Node(t,dict(a),self.current);self.current.children.append(n);self.current.parts.append(n)
  if t not in {'input','img','meta','link','br','hr','source','area','wbr'}:self.current=n
 def handle_endtag(self,t):
  n=self.current
  while n.parent:
   if n.tag==t:self.current=n.parent;return
   n=n.parent
 def handle_data(self,d):self.current.parts.append(d)
p=Parser();p.feed((R/'public/index.html').read_text());nodes=list(p.root.walk());api=json.loads((R/'reference/browser-api.json').read_text());rules=api['/api/rule/schemas'];old=json.loads((R/'docs/full-inspection-inventory.json').read_text())
visible={'dashboard','rules','products','symcat','alerts','account','support','profile'}|{x.a.get('id','')[5:] for x in nodes if x.a.get('id','').startswith('view-hub-')}
labels={n.a.get('for'):n.text() for n in nodes if n.tag=='label' and n.a.get('for')}
pages=[]
for n in nodes:
 id=n.a.get('id','')
 if not id.startswith('view-'):continue
 controls=[]
 for c in n.walk():
  if c.tag not in {'input','select','textarea','button'}:continue
  parent=c.parent
  label=labels.get(c.a.get('id'))
  if not label:
   while parent and parent is not n:
    if parent.tag=='label':label=parent.text();break
    parent=parent.parent
  controls.append({'tag':c.tag,'label':label or c.text() or c.a.get('aria-label') or c.a.get('title') or c.a.get('placeholder') or c.a.get('id'),'attributes':c.a,'options':[{'label':x.text(),'value':x.a.get('value'),'selected':'selected' in x.a} for x in c.walk() if x.tag=='option'],'status':'source-inspected; interactive outcome unverified'})
 route=id[5:];pages.append({'route':route,'scope':'dealer-visible' if route in visible else 'permission-restricted','controls':controls,'tableHeaders':[x.text() for x in n.walk() if x.tag=='th'],'pageCopy':n.text(),'screenshot':str(pathlib.Path('../reference/screenshots')/(route+'.png')) if (R/'reference/screenshots'/(route+'.png')).exists() else None,'interactionVerified':False})
api_shapes=[]
def shape(v,depth=0):
 if depth>3:return type(v).__name__
 if isinstance(v,dict):return {k:shape(w,depth+1) for k,w in v.items()}
 if isinstance(v,list):return [shape(v[0],depth+1)] if v else []
 return type(v).__name__
for k,v in api.items():api_shapes.append({'request':k,'responseShape':shape(v),'error':v.get('error') if isinstance(v,dict) else None,'status':'captured sample only'})
live_dir=R/'reference/live-audit'
live=json.loads((live_dir/'checks.json').read_text()) if (live_dir/'checks.json').exists() else []
valid_live=[x for x in live if not x.get('verification','').startswith('superseded')]
csv_checks=json.loads((live_dir/'csv-validation.json').read_text()) if (live_dir/'csv-validation.json').exists() else []
stack_path=R/'docs/react-stack-reference.json'
stack_reference=json.loads(stack_path.read_text()) if stack_path.exists() else None
semantic_path=live_dir/'csv-semantic-checks.json'
csv_semantic=json.loads(semantic_path.read_text()) if semantic_path.exists() else {}
for page in pages:
 aliases={'account':'trade-account','symcat':'symbol-category'}.get(page['route'])
 page['liveEvidence']=[x['name'] for x in valid_live if x['name'].startswith(page['route']+'/') or (aliases and x['name'].startswith(aliases+'/'))]
 page['interactionStatus']='部分分支已现场检查，详见证据' if page['liveEvidence'] else '静态检查或前次记录；本轮无独立现场记录'
findings=[
'截图、字段盘点及界面操作不等于全部功能验收。已按用户授权，仅对新建的 finctra-audit 测试数据进行真实增删改验证并清理；未修改已有规则、告警、账户或管理设置。',
'已获用户授权改用 Playwright 控制独立 Chrome，登录后恢复核查。34 类规则新增表单及 MT5 数据源切换均有现场记录，包含字段、默认值、输入约束及选项。',
'风险总览/客户总览主要为公司口径；客户查询、在仓与平仓报告为客户口径。同一盈亏可能正负相反。',
'EOD 账户组及 A/B 分类使用日切历史组；其他页面通常使用当前账户组。EOD 原始存款币种金额不统一除以 100。',
'NOP 主表为经纪商整体池；组/A-B 筛选只影响展开的对冲账户明细。',
'已实际查询在仓、平仓、日度、国家、品种盈亏、近期盈亏、余额、客户与 EOD 报表。MT5 在仓 CSV 为 1622 条/20 列，平仓为 663 条/23 列，EOD XAU 筛选为 218 条/18 列且与页面匹配。',
'组筛选 Profiles 为用户级服务端保存，跨页面共享；布局编辑为浏览器本地保存，两者持久化不能混用。',
'原站说明：在仓导出包含全部匹配持仓，不按屏幕分页/排序；平仓及余额导出全量按最新时间在前；隐藏列不影响导出全列。',
'A/B 路由含五个页签，但 Dealer 无管理权限；LP Breakdown 和 LP 告警阈值为只读。',
'HUB 与 RG 告警详情均已打开，已记录规则触发快照、关联交易、UTC 与服务器时区、处理备注和状态按钮；已读/忽略/处理写请求在浏览器本地拦截，未发送至服务器。批量已读确认后取消。',
'规则范围已操作搜索、选择结果、转排除、多个账号输入和组货币联动；已查看未保存修改的 Keep editing / Discard 确认，最后放弃修改。',
'已查看编辑、克隆、批量克隆弹窗；编辑不能直接变更数据源，克隆受同平台限制。没有可用同平台目标时，批量克隆不能继续到预览。',
'A/B 快照详情显示账户资金、持仓、记录/生效/采集时间差；已观察示例中账户浮盈 = 持仓浮盈 + swap。',
'客户风险画像统计区间与评分口径分离：Score Card 使用全部已存历史，路由建议为 advisory，不直接改变路由。',
'已切换中/英/日语言、浅/深主题，查看个人资料及改密表单、侧栏 64/256px 折叠展开和 1024px 窗口。风险总览卡片拖动刷新后保留位置；悬停显示缩放手柄，从 4×8 缩放至 5×10；已重置恢复默认。',
'已重复确认 EOD 表格与 CSV 顺序不同：同为 218 条 XAU 持仓，UI 首行是 JPY 盈亏 133873.23 的持仓 700019008，而 CSV 首行为 USD 盈亏 11021.4 的 700019303。复刻时须单列此差异，不能把原站说明当作已验证行为。',
'滑点不对称仅支持 MT5；其他规则不能仅靠参数表宣称 MT4/MT5 计算一致。',
'所有数据实时性、计算正确性、历史回填及 MT5 实际连接均未在本次界面核查中验证。']
findings += [
'本轮已检查 VTS CRM 源码与锁文件：React 18.3.1、Ant Design 5.29.3、ProComponents 2.8.10、Umi Max 4.7.40。后续按 React + Ant Design 实现，具体复用边界见本报告技术栈部分。',
'34 类规则 MT5 表单的提交体已捕获，并完成各类有效输入的真实保存、引擎应用及删除。33 类默认参数有效；三角套利默认空品种组返回 400 symbolSetsInvalid，填入三个不同测试品种后通过。',
'HTML 输入约束不等同于提交校验：负手数可以发送请求，但服务器返回 400，要求 Min Lots >= 0.01。已测试一类规则的有效编辑、启停、克隆和删除公共流程；不能把这一结果写成 34 类全部编辑参数组合通过。',
'真实保存先返回 Pending，随后引擎状态 Running / appliedVersion=version；编辑及重新启用可先返回 Edit Pending；删除先返回 Delete Pending，随后列表中移除。所有测试规则观测到 triggerCount=0，未验证实际风险触发。',
'规则删除确认说明保留历史告警。已有告警的已读、忽略、处理写请求仍只在浏览器拦截查看，未发往服务器；批量已读确认后取消。',
'国家选择 Thailand 后国家表 1 行、品种表 38 行。客户总览全量导出 910 行，盈利/亏损榜各 200 行，均为全量子集且公司盈亏符号一致。',
'MT5 XAU 排除 copy/test 后在仓 207 条、127.66 手，按账户/品种导出 199 行、美元浮盈合计 3925.51；与屏幕值对应。隐藏 Comment 列刷新后保持，但 CSV 仍含全部 20 列。',
'客户查询已检查不存在账号空态、姓名多匹配结果与按品种汇总。姓名 Wei 返回多个客户，部分客户含多个账户；导出样例含 25 个账户、54 条持仓。',
'已读取 27 个实际下载的 CSV，12 项筛选、合计、榜单包含关系和符号检查通过。风险总览、货币敞口、客户查询等 CSV 含多个分区，不能按单一表头解析。',
'测试组筛选 Profile 已完成创建、跨风险总览/货币敞口应用、改名覆盖、刷新持久化与删除；测试品种映射已完成创建、大小写不敏感匹配、编辑、刷新持久化与删除。最终 Profile 无测试残留，映射保留原有 4 条。',
'规则测试共创建 36 条（公共流程及克隆 2 条，各类型 34 条），全部确认删除。清理后重新查询 34 类规则，均无 finctra-audit 名称残留；详细 ID、响应及应用状态见真实写入验证附件。',
'在仓、平仓、EOD 与余额报表已检查 200/500/1000/2000 分页及首/末/上/下页边界。报表快捷日期按钮已逐项记录字段值；两次点击表头的原始结果单独保存，不把可点击或首行改变当作所有数值排序都正确。',
'中/英/日与浅色/深色/跟随系统组合已检查并截图；跟随系统随模拟系统配色变化。语言切换会重载页面，截图需等待数据重新加载。',
'报表断网时显示 Request failed: Failed to fetch 并保留旧数据，恢复查询后错误消失。单独阻断通知流后显示 Not connected / Reconnect，解除阻断并点击 Reconnect 后恢复 Online。']
pending=['已有告警处理/忽略/批量已读的真实服务端结果：仅获授权操作新建测试数据，隔离测试规则没有产生告警，因此未修改已有告警。','所有参数边界、跨字段组合、筛选组合及逐项换汇计算的完整验收：已完成字段盘点与代表性校验，不能宣称穷尽组合。','A/B 无权限写入页、后台管理页及跨角色行为：Dealer 权限不足，用户已明确先完成当前账号可见内容。','其他页面各卡片布局持久化、全部窗口尺寸与键盘焦点分支：风险总览拖动/缩放/刷新/重置已验证，不能扩大为所有页面通过。','真实 MT5 数据接入、风险触发计算、通知去重节流及历史回填：本轮隔离规则只验证保存和引擎接收，未产生实际风险事件。']
mutation_files=['mutation-audit.json','rule-matrix-mutation-audit.json','profile-mutation-audit.json','mapping-mutation-audit.json','final-cleanup-check.json']
mutations={name:json.loads((live_dir/name).read_text()) for name in mutation_files if (live_dir/name).exists()}
report={'scope':'Dealer-visible; React implementation active; zh/en','complete':False,'updatedAt':datetime.datetime.now(datetime.timezone.utc).isoformat(),'browserBlocker':None,'browserMethod':'User-authorized Playwright + independent Google Chrome','findings':findings,'pages':pages,'rules':rules,'apiSamples':api_shapes,'liveEvidenceCount':len(valid_live),'supersededEvidenceCount':len(live)-len(valid_live),'liveChecks':valid_live,'csvValidation':csv_checks,'pendingInteractiveChecks':pending,'previousBrowserReview':old['browserReview']}
report.update({'frameworkReference':stack_reference,'csvSemanticChecks':csv_semantic,'authorizedMutationAudit':mutations,'scopeNote':'完整验收尚未完成。当前 Dealer 可见菜单与字段已盘点，34 类规则的隔离新建/应用/删除已验证；不要将菜单盘点完成等同于百分百功能通过。'})
(R/'docs/inspection-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2))
def esc(v):return html.escape(str(v if v is not None else '—'))
def table(headers,rows):return '<table><thead><tr>'+''.join('<th>'+esc(h)+'</th>' for h in headers)+'</tr></thead><tbody>'+''.join('<tr>'+''.join('<td>'+esc(c)+'</td>' for c in row)+'</tr>' for row in rows)+'</tbody></table>'
out=['<!doctype html><html lang="zh-CN"><meta charset="utf-8"><title>finctra 全量核查清单</title><style>body{font:15px/1.7 system-ui;margin:40px auto;max-width:1400px;padding:0 24px;color:#172338;background:#f5f7fb}h1,h2,h3{line-height:1.4}article,details{background:white;padding:20px;margin:16px 0;border:1px solid #dce2ed;border-radius:10px}summary{cursor:pointer;font-weight:650}table{border-collapse:collapse;width:100%;font-size:13px;margin-top:15px}td,th{border:1px solid #dce2ed;text-align:left;padding:8px;vertical-align:top;overflow-wrap:anywhere}th{background:#edf2fa}a{color:#165bd1}.notice{padding:20px;background:#fff2cc}code{overflow-wrap:anywhere}nav a{display:inline-block;margin:5px 10px}</style><h1>finctra 全量核查清单</h1><div class="notice">核查尚未完成。此报告包含截图与源码检查、已有 Chrome 现场检查，以及明确的待验证项；不能作为 100% 功能验收证明。已进入 React + Ant Design 实现阶段，仅支持中文和英文；整体尚未通过一比一验收。</div>']
out+=['<article><h2>已确认的差异与口径</h2><ol>'+''.join('<li>'+esc(x)+'</li>' for x in findings)+'</ol></article>','<article><h2>待现场验证</h2><ol>'+''.join('<li>'+esc(x)+'</li>' for x in pending)+'</ol></article>','<article><h2>CSV 文件实查</h2>'+table(['文件','数据条数','列数','备注'],[[x['file'],x['dataRows'],x['columns'],x.get('sortCheck',x['note'])] for x in csv_checks])+'</article>','<nav>'+''.join('<a href="#'+esc(x['route'])+'">'+esc(x['route'])+'</a>' for x in pages)+'</nav>']
if stack_reference:
 out+=['<article><h2>VTS CRM 核查与 React 实现约定</h2><p>'+esc(stack_reference['referenceRoot'])+'</p><p>'+esc(stack_reference['reviewScope'])+'</p><p>'+esc(stack_reference['implementationStatus'])+'</p>',table(['依赖','VTS 锁定版本'],stack_reference['lockedReferenceVersions'].items()),table(['领域','Finctra 实现约定','VTS 源码参考','适配差异'],[[x['area'],x['implementation'],x.get('source',''),x.get('difference','')] for x in stack_reference['decisions']]),'</article>']
for page in pages:
 out+=['<details id="'+esc(page['route'])+'"><summary>'+esc(page['route'])+' · '+esc(page['scope'])+'</summary><p>页面控件来源：原始 HTML。动态内容另见接口定义；按钮实际结果未全部验证。</p>']
 if page['screenshot']:out+=['<a href="'+esc(page['screenshot'])+'">打开原始页面截图</a>']
 out+=['<p>现场状态：'+esc(page['interactionStatus'])+'</p><p>'+esc('；'.join(page['liveEvidence']))+'</p>']
 out+=[table(['控件','标识','文案/标签','默认/约束','选项'],[[c['tag'],c['attributes'].get('id',''),c['label'],json.dumps({k:v for k,v in c['attributes'].items() if k in ['type','value','min','max','step','required','disabled','checked','placeholder','title']},ensure_ascii=False),' / '.join(x['label']+'='+str(x['value']) for x in c['options'])] for c in page['controls']]),'<p>静态表头：'+esc(' | '.join(page['tableHeaders']))+'</p></details>']
out+=['<h2>34 类规则 · 157 个专属参数</h2>']
for i,r in enumerate(rules):
 out+=['<details><summary>'+esc(r['nameZh'])+' · MT5 有效表单保存、引擎应用、删除已验证；触发算法未验证</summary><p>'+esc(r.get('meaningTemplateZh'))+'</p><p>监控维度：'+esc(r.get('scopeDimensions'))+'；节流：'+esc(r.get('throttle'))+'</p>',table(['字段','类型','默认值','必填','最小/最大','选项','说明'],[[f['labelZh']+' ('+f['key']+')',f['type'],f['default'],f['required'],str(f['min'])+' / '+str(f['max']),json.dumps(f['options'],ensure_ascii=False),f['helpZh']] for f in r['fields']]),'</details>']
out+=['<article><h2>授权测试数据与清理记录</h2><p>只操作专用测试数据，测试范围不匹配真实交易；原有数据未修改。以下附件含逐次响应、引擎应用状态和清理复查。</p><ul>'+''.join('<li><a href="../reference/live-audit/'+esc(name)+'">'+esc(name)+'</a></li>' for name in mutations)+'</ul></article>']
out+=['<h2>Chrome 现场证据 · '+str(len(valid_live))+' 条</h2><p>已排除 '+str(len(live)-len(valid_live))+' 条路由尚未稳定时的记录。loaded/baseline 等记录可能保留中间状态，应结合后续 settled/verified 记录阅读，不代表所有操作通过。</p>']
for record in valid_live:
 out+=['<details><summary>'+esc(record['name'])+'</summary><pre style="white-space:pre-wrap;overflow-wrap:anywhere;max-height:600px;overflow:auto">'+esc(record.get('text',''))+'</pre>']
 fields=record.get('fields',record.get('controls',[]))
 if fields:out+=[table(['类型','ID','标签','值','禁用','最小/最大/步长','选项'],[[f.get('tag'),f.get('id'),f.get('text'),f.get('value'),f.get('disabled'),str(f.get('min',''))+' / '+str(f.get('max',''))+' / '+str(f.get('step','')),json.dumps(f.get('options'),ensure_ascii=False)] for f in fields])]
 out+=['</details>']
out+=['</html>'];(R/'docs/inspection-report.html').write_text(''.join(out));print('Written report:',len(pages),'pages',sum(len(p['controls']) for p in pages),'static controls',len(api_shapes),'API samples')
