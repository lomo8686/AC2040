'use strict';
const names=['Chuyển tiền','Lịch T1 / T2','Cách ly & khóa','Chỉ mục'];
const lab=document.querySelector('#lab'),practice=document.querySelector('#practice');
let tab=0,step=0,variant=0;
const nav=document.querySelector('nav');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const sql=s=>'<pre><code>'+esc(s)+'</code></pre>';
const hint=s=>'<div class="hint">'+s+'</div>';
const card=(label,v)=>'<div class="card">'+label+'<b class="metric">'+v+'</b></div>';
const table=(heads,rows,active=-1)=>'<div class="scroll"><table><thead><tr>'+heads.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+rows.map((r,i)=>'<tr class="'+(i===active?'now':'')+'">'+r.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const select=(title,opts)=>'<label>'+title+' <select id="scenario">'+opts.map((s,i)=>'<option value="'+i+'" '+(i===variant?'selected':'')+'>'+s+'</option>').join('')+'</select></label>';
const control=n=>'<div class="row controls"><button data-move="0">Đặt lại</button><button data-move="-1" '+(!step?'disabled':'')+'>← Lùi</button><button class="go" data-move="1" '+(step>=n?'disabled':'')+'>Chạy bước tiếp →</button><strong>Bước '+step+' / '+n+'</strong></div>';
const title=(slides,t,p)=>'<div class="meta">SLIDE '+slides+'</div><h2>'+t+'</h2><p>'+p+'</p>';
const more=(q,a)=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>';
function transfer(){
 const commands=['-- Sẵn sàng','START TRANSACTION;', "UPDATE account SET balance = balance - 50 WHERE id = 'A';"];
 const fail=variant===1, cancel=variant===2;
 if(!fail)commands.push("UPDATE account SET balance = balance + 50 WHERE id = 'B';");
 if(fail)commands.push('-- Lỗi trước khi ghi B');
 commands.push(fail||cancel?'ROLLBACK;':'COMMIT;', '-- Đóng giao dịch');
 const committed=!fail&&!cancel&&step>=4, pending=step>=2&&step<4;
 const a=committed||pending?950:1000,b=committed||(!fail&&step===3)?2050:2000;
 const states=['Sẵn sàng','Active','Active',fail?'Failed':'Partially committed',committed?'Committed':'Aborted','Terminated'];
 return title('3–9, 29, 32','Chuyển 50 từ A sang B','Giả sử A có 1.000 và B có 2.000. T1 chuyển tiền. T2 đọc số dư đã xác nhận bằng một truy vấn mới ở mỗi bước.')+select('Kết thúc giao dịch',['Chuyển thành công','Sự cố sau khi trừ A','Chủ động hoàn tác'])+control(5)+sql(commands[step])+transferFlow(a,b,committed,fail)+ '<div class="grid">'+card('T1 · số dư nhìn thấy','A '+a+' · B '+b)+card('T2 · đã xác nhận','A '+(committed?950:1000)+' · B '+(committed?2050:2000))+card('Trạng thái',states[step])+'</div>'+hint(['Tổng ban đầu là 3.000. Theo dõi tổng ở từng phiên.','Hai lệnh cập nhật sắp tới thuộc cùng một giao dịch.','T1 thấy tổng 2.950. T2 vẫn thấy 3.000 vì khoản trừ chưa commit.',fail?'T1 đã trừ A nhưng chưa cộng B. Bước phục hồi kế tiếp sẽ hủy phần đã làm.':'Hai số dư đã cân bằng trong T1. T2 vẫn đọc cặp số dư cũ.',committed?'COMMIT công bố cả hai thay đổi. Lần đọc tiếp theo của T2 thấy 950 và 2.050.':'ROLLBACK đưa cả hai số dư về mốc đầu.', 'Giao dịch đã kết thúc. Chọn kịch bản khác để so sánh.'][step])+more('Bốn chữ ACID ứng với điều gì?', 'Atomicity gộp hai lần ghi thành một đơn vị. Consistency ở ví dụ này đòi tổng cuối bằng 3.000. Isolation chi phối điều T2 nhìn thấy. Durability bảo đảm dữ liệu đã commit tồn tại qua sự cố. Nếu lập trình viên cộng nhầm 5 thay vì 50, COMMIT vẫn có thể thành công khi thiếu ràng buộc nghiệp vụ.')+more('Vì sao cần START TRANSACTION?', 'Trong chế độ autocommit, mỗi UPDATE độc lập có thể đã được xác nhận trước khi câu sau chạy. START TRANSACTION nhóm chúng lại. Mô hình giả sử cả hai tài khoản tồn tại và bảng hỗ trợ giao dịch.');
}
const orders=['1111122222','2222211111','1122111222','1222111122'];
const ops=['read(A)','write(A)','read(B)','write(B)','commit'];
function schedule(){
 const order=orders[variant],db={A:1000,B:2000},buf=[{},{}],counts=[0,0],history=[],edges=new Set(),rows=[];
 let nodes=[flowNode('Dữ liệu chung','A 1000 · B 2000','Số dư trước thao tác đầu tiên.'),flowNode('Bản riêng','Chưa đọc','Mỗi giao dịch giữ riêng các giá trị đã đọc.')],action='chờ đọc';
 let note='Dữ liệu chung ban đầu có tổng 3.000. Mỗi lần read sao chép một giá trị sang bộ nhớ riêng.';
 for(let i=0;i<order.length;i++){
  const t=Number(order[i])-1,k=counts[t]++,q=k<2?'A':'B',op=ops[k],v=buf[t];
  rows.push([i+1,t===0?op:'—',t===1?op:'—']);
  if(i>=step)continue;
  const session='T'+(t+1), old=db[q], local=v[q];
  if(k===4){
   nodes=[flowNode(session,'Các lần ghi','Giao dịch đã thực hiện các bước ghi trong lịch.'),flowNode('Trạng thái','Đã commit','Số dư không được cộng thêm ở bước commit.')];
   action='COMMIT';
   note='T'+(t+1)+' xác nhận các lần ghi của mình.';continue;}
  if(k%2===0){v[q]=db[q];if(k===0)v.delta=t===0?50:v.A/10;note='T'+(t+1)+' lấy '+q+' = '+v[q]+' từ dữ liệu chung vào bộ nhớ riêng.';}
  else {const old=db[q],base=v[q];db[q]=v[q]=base+(q==='A'?-1:1)*v.delta;note='T'+(t+1)+' dùng bản sao '+base+(q==='A'?' − ':' + ')+v.delta+' = '+db[q]+', ghi thay giá trị '+old+' của '+q+'.';}
  if(k%2===0){
   nodes=[flowNode('Dữ liệu chung',q+' = '+old,'Giá trị tại thời điểm đọc.'),flowNode('Bản riêng '+session,q+' = '+v[q],'Bản sao giữ nguyên cho tới khi giao dịch tính hoặc đọc lại.')];
   action='read('+q+')';
  } else {
   nodes=[flowNode('Bản riêng '+session,q+' = '+local,'Giao dịch tính từ giá trị nó đã đọc trước đó.'),flowNode('Dữ liệu chung',old+' → '+db[q],local!==old?'Bản riêng đã cũ. Lần ghi này đè lên thay đổi của giao dịch kia.':'Giá trị trước và sau lần ghi.')];
   action='write('+q+')';
  }
  for(const prev of history)if(prev.t!==t&&prev.q===q&&(prev.write||k%2===1))edges.add('T'+(prev.t+1)+' → T'+(t+1));
  history.push({t,q,write:k%2===1});
 }
 return title('10–25','Ai ghi sau cùng?', 'T1 chuyển 50. T2 chuyển 10% số dư A mà nó đọc được. Các phép tính cục bộ trong slide được gộp vào bước ghi. Đây là lịch đọc/ghi lý thuyết, cho phép xem cả dữ liệu chưa commit.')+select('Lịch chạy',['1 · T1 rồi T2','2 · T2 rồi T1','3 · Xen kẽ tương đương lịch 1','4 · Xen kẽ gây ghi đè'])+control(10)+flowDiagram(10,nodes,[action],note)+'<div class="grid">'+card('Dữ liệu chung','A '+db.A+' · B '+db.B)+buf.map((b,i)=>card('Bản riêng T'+(i+1),'A '+(b.A??'—')+' · B '+(b.B??'—'))).join('')+'</div><div class="grid"><div>'+table(['Bước','T1','T2'],rows,step-1)+'</div><div>'+card('Tổng hiện tại',db.A+db.B)+card('Cạnh xung đột đã xuất hiện',[...edges].join(' / ')||'Chưa có')+'<p>Hai thao tác ở hai giao dịch xung đột khi cùng chạm một mục và có ít nhất một lần ghi. Mũi tên đi từ thao tác trước đến thao tác sau. Chu trình khiến lịch không khả tuần tự theo xung đột.</p></div></div>'+more('Đọc kết quả của bốn lịch','Lịch 1 và 3 kết thúc ở (855, 2145). Lịch 2 kết thúc ở (850, 2150) vì 10% được tính trước. Lịch 4 kết thúc ở (950, 2100), tổng 3050. T1 ghi A dựa trên 1000 cũ và T2 ghi B dựa trên 2000 cũ.')+more('Bài slide 23 · Vì sao view serializable rộng hơn?', 'r27(Q), w28(Q), w27(Q), w29(Q). T27 đọc giá trị đầu, T29 ghi cuối, nên thứ tự tuần tự T27 → T28 → T29 giữ nguyên nguồn đọc và người ghi cuối. Nhưng các xung đột tạo cả cạnh 27 → 28 và 28 → 27. T28 ghi mà chưa đọc Q (blind write). Chỉ so kết quả cuối không đủ để kết luận hai lịch tương đương theo view.')+more('Lịch 3 có an toàn khi T1 thất bại?', 'T2 đọc A sau khi T1 ghi nhưng trước khi T1 commit. T2 commit sau T1 nên lịch này recoverable. Nếu T1 hủy trước lúc commit thì T2 cũng phải hủy. Lịch cascadeless chỉ đọc giá trị giao dịch khác đã commit.');
}
function isolation(){
 const levels=['READ UNCOMMITTED','READ COMMITTED','REPEATABLE READ','SERIALIZABLE','LOCK TABLES'];
 if(variant===4){
  const cmds=['-- Hai kết nối MySQL','LOCK TABLES t1 READ, t2 WRITE;','UPDATE t1 SET n = n + 1;','UNLOCK TABLES;','-- UPDATE của phiên 2 hoàn tất'];
  return title('30–33','Hai phiên cùng cần một bảng','Phiên 1 giữ khóa đọc trên t1. Phiên 2 muốn ghi vào t1.')+select('Chế độ',levels)+control(4)+sql(cmds[step])+lockFlow()+'<div class="grid">'+card('Phiên 1',step===1||step===2?'Giữ khóa':'Tự do')+card('Phiên 2',['Sẵn sàng','Sẵn sàng','Đợi ghi','Được cấp khóa','Đã ghi'][step])+'</div>'+hint(['Chọn chạy để cấp khóa cho phiên 1.','READ cho phép phiên khác đọc t1. WRITE cho phiên 1 quyền ghi t2 và chặn truy cập xung đột.','Câu UPDATE của phiên 2 tạm dừng tại đây.','Phiên 1 thả khóa, phiên 2 có thể tiếp tục.','Hai phiên kết thúc thí nghiệm.'][step]);
 }
 const query='SELECT ID, name FROM instructor WHERE salary > 90000;';
 const cmds=['-- Hai kết nối độc lập','SET TRANSACTION ISOLATION LEVEL '+levels[variant]+';\nSTART TRANSACTION;\n'+query,"START TRANSACTION;\nINSERT INTO instructor VALUES ('11111','James','Marketing',100000);\nUPDATE instructor SET salary=salary*1.1 WHERE name='Wu';",query,'COMMIT;',query,'COMMIT;'];
 const serial=variant===3,visible=step>=3&&(variant===0||(variant===1&&step>=5));
 const writer=step===0||step===1?'Chưa chạy':serial?(step<6?'Đợi khóa phạm vi':'Được chạy và commit'):(step<4?'Chưa commit':'Đã commit');
 return title('26–32','Ai lọt vào danh sách lương?', 'T1 tìm giảng viên lương trên 90.000. T2 thêm James và tăng lương Wu từ 90.000 lên 99.000. Linh (95.000) là dòng mẫu bổ sung để đối chiếu.')+select('Mức cách ly của T1',levels)+control(6)+sql((step?'-- Phiên '+([2,4].includes(step)?'T2':'T1')+'\n':'')+(serial&&step===4?'-- COMMIT của T2 phải chờ lần ghi hoàn tất':cmds[step]))+isolationFlow(writer,visible,serial)+'<div class="grid">'+card('T1 · kết quả SELECT gần nhất',step===0?'—':visible?'Linh, James, Wu':'Linh')+card('T2 · trạng thái',writer)+'</div>'+hint(['Dự đoán số dòng T1 sẽ thấy khi đọc lần hai.','Điều kiện dùng dấu > nên Wu chưa xuất hiện.',serial?'Trong mô hình khóa phạm vi này, lần ghi của T2 phải đợi.':'Khóa riêng các dòng đã khớp sẽ bỏ sót James mới chèn và Wu vừa vượt ngưỡng.',variant===0?'Kịch bản cho phép đọc bẩn. Hai dòng mới có thể biến mất nếu T2 rollback.':'T1 vẫn thấy Linh ở lần đọc này.',serial?'T2 chưa thể hoàn tất giao dịch đang chờ.':'T2 đã công bố hai thay đổi. Kết quả SELECT cũ của T1 vẫn hiển thị đến lần chạy lại.',visible?'Cùng điều kiện, tập kết quả đã đổi. Những dòng mới thỏa điều kiện là phantom.':'Tập kết quả T1 vẫn giữ một dòng.',serial?'T1 kết thúc và giải phóng phạm vi, T2 tiếp tục rồi commit.':'T1 kết thúc.'][step])+more('Cách đọc mô hình cách ly','READ UNCOMMITTED minh họa một lần đọc bẩn có thể xảy ra. READ COMMITTED dùng dữ liệu đã commit ở thời điểm mỗi SELECT. REPEATABLE READ ở đây dùng một snapshot cố định cho các lần đọc thường. Chuẩn SQL-92 vẫn cho phép phantom ở mức này. SERIALIZABLE minh họa khóa phạm vi. Hệ quản trị có thể dùng phiên bản dữ liệu và hủy giao dịch khi phát hiện xung đột. Mức mặc định phụ thuộc hệ quản trị.')+more('Khóa, timestamp và nhiều phiên bản khác nhau thế nào?', 'Khóa chia sẻ cho phép nhiều người đọc, khóa độc quyền điều phối người ghi. Timestamp đặt thứ tự để phát hiện truy cập trái thứ tự. Với nhiều phiên bản, mỗi lần đọc có thể chọn phiên bản phù hợp với snapshot của nó.');
}
const songs=Array.from({length:40349},(_,i)=>({id:i+1,author:i%256}));
function indexing(){
 if(variant===2){
 const dates=['1999-12-31 23:59:59','2000-01-01 00:00:00','2000-01-01 12:30:00','2000-01-01 23:59:59','2000-01-02 00:00:00'];
 const queries=["SELECT * FROM song WHERE DATE(release_date) = '2000-01-01';","SELECT * FROM song WHERE release_date >= '2000-01-01'\n  AND release_date < '2000-01-02';"];
 return title('39','Tìm đủ một ngày','Giả sử đã có chỉ mục thông thường trên release_date. Chú ý hai mốc nửa đêm.')+select('Thí nghiệm',indexOpts)+control(2)+sql(queries[step===2?1:0])+dateFlow()+table(['release_date','Kiểm tra điều kiện'],dates.map((d,i)=>[d,!step?'—':i>0&&i<4?'✓ Chọn':step===2?'Ngoài khoảng':'Loại']))+hint(['Dự đoán dòng đúng lúc 00:00 ngày hôm sau có thuộc kết quả không.','DATE() lấy phần ngày cho từng giá trị. Chỉ mục thường trên cột gốc khó hỗ trợ phép tìm trực tiếp này.','Khoảng nửa mở giữ mọi thời điểm ngày 01 và loại đúng đầu ngày 02. Bộ tối ưu có thể chọn range scan.'][step]);
 }
 const drop=variant===1,has=drop?step<2:step>=2,ran=step===1||step===4;
 const indexedRun=step===1?drop:!drop;
 const bucket=new Map();
 if(has)for(const song of songs){if(!bucket.has(song.author))bucket.set(song.author,[]);bucket.get(song.author).push(song.id);}
 const matches=ran?(indexedRun?bucket.get(20):songs.filter(s=>s.author===20).map(s=>s.id)):null;
 const query='SELECT COUNT(*) FROM song WHERE author = 20;';
 return title('34–38','Tìm 158 bài hát của tác giả 20','Slide 37 dùng 40.349 dòng. Lab tạo lại cùng số dòng và số kết quả bằng dữ liệu giả lập: ID tăng dần, author lặp từ 0 đến 255.')+select('Thí nghiệm',indexOpts)+control(4)+sql(['-- Bảng song đã sẵn sàng',query,drop?'DROP INDEX song_author ON song;':'CREATE INDEX song_author ON song(author);','SHOW INDEXES FROM song;',query][step])+indexFlow(has,matches)+'<div class="grid">'+card('Bảng song','40.349 dòng')+card('Chỉ mục song_author',has?'Đã có':'Chưa có')+card('COUNT(*)',matches?matches.length:'—')+'</div>'+hint(!ran?(step===3?'SHOW INDEXES: '+(has?'song_author → author.':'không có chỉ mục trên author.'):step===2?(has?'Gom ID theo author để tạo đường tra cứu. Thao tác này cần đọc dữ liệu và chiếm thêm bộ nhớ.':'Đã bỏ đường tra cứu phụ. Các dòng trong song vẫn còn nguyên.'):'Chạy cùng một SELECT trước và sau khi thay đổi chỉ mục.'):indexedRun?'author = 20 → nhóm khóa 20 → '+matches.length+' ID phù hợp → COUNT.':'Đọc lần lượt 40.349 dòng → kiểm tra author → giữ '+matches.length+' dòng → COUNT.')+(matches?sql('Các ID khớp đầu tiên: '+matches.slice(0,6).join(', ')+' …'):'')+more('Đọc số liệu thực nghiệm trên slide','Slide ghi 1,74 giây trước khi tạo index, 0,00 giây sau khi tạo và 1 phút 14 giây để xây index. 0,00 là thời gian hiển thị đã làm tròn. Lab minh họa bằng bảng tra trong bộ nhớ. Trên MySQL, dùng EXPLAIN để xem kế hoạch thực tế. Chỉ mục tốn dung lượng và phải được cập nhật khi dữ liệu đổi.');
}
const indexOpts=['Tạo chỉ mục author','Xóa chỉ mục author','Viết lại điều kiện ngày'];
const questions=[
 ['Nếu T1 gặp lỗi ngay sau khi trừ A, T2 ở READ COMMITTED thấy bao nhiêu?', ['A = 950, B = 2000','A = 1000, B = 2000','A = 950, B = 2050'],1,'Khoản trừ vẫn thuộc giao dịch chưa commit. ROLLBACK sẽ hủy nó.'],
 ['Trong lịch 4, vì sao B cuối cùng bằng 2100?', ['T2 cộng 10% vào bản B = 2000 đã đọc trước đó','T2 cộng 10% vào B = 2050','COMMIT tự cộng thêm 50'],0,'T2 giữ bản B cũ. Khi ghi 2100, nó ghi đè 2050 của T1.'],
 ['Tại sao khóa các dòng đã thỏa salary > 90000 có thể bỏ sót Wu?', ['Wu chưa có ID','Wu đang ở bảng khác','Lương ban đầu đúng bằng 90000'],2,'Wu chưa thuộc kết quả cũ, nhưng UPDATE có thể đưa Wu vào tập kết quả mới.'],
 ['Điều kiện nào bao trọn ngày 01/01 kể cả giây lẻ?', ['release_date <= đầu ngày 01','release_date >= đầu ngày 01 AND release_date < đầu ngày 02','release_date = đầu ngày 01'],1,'Cận đầu đóng, cận cuối mở nên không bỏ sót các thời điểm sát nửa đêm.']
];
function render(){
 nav.innerHTML=names.map((s,i)=>'<button aria-pressed="'+(tab===i)+'" data-tab="'+i+'">'+s+'</button>').join('');
 lab.innerHTML=[transfer,schedule,isolation,indexing][tab]();
 const [q,answers]=questions[tab];
 practice.innerHTML='<h3>Tự kiểm tra</h3><p>'+q+'</p><div class="row">'+answers.map((a,i)=>'<button data-answer="'+i+'">'+esc(a)+'</button>').join('')+'</div><p class="hint" id="feedback" aria-live="polite" hidden></p>';
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;
 if(b.hasAttribute('data-answer')){
 const f=document.querySelector('#feedback'),ok=Number(b.dataset.answer)===questions[tab][2];f.hidden=false;f.textContent=ok?'Đúng. '+questions[tab][3]:'Chưa đúng. '+questions[tab][3];return;
 }
 if(b.hasAttribute('data-step')){step=Number(b.dataset.step);render();lab.querySelector('[data-step="'+step+'"]').focus({preventScroll:true});return;}
 if(b.hasAttribute('data-tab')){tab=Number(b.dataset.tab);variant=step=0;}
 else if(b.hasAttribute('data-move')){const d=Number(b.dataset.move);step=d?step+d:0;}
 else return;
 render();
 const next=document.querySelector(b.hasAttribute('data-tab')?'[data-tab="'+tab+'"]':'[data-move="'+b.dataset.move+'"]:not(:disabled)');if(next)next.focus({preventScroll:true});
});
lab.addEventListener('change',e=>{if(e.target.id==='scenario'){variant=Number(e.target.value);step=0;render();document.querySelector('#scenario').focus();}});
render();
