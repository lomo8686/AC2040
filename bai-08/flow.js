// Trail entries are ordered from the source to the destination of this operation.
function flowNode(name, value, detail) {
  return {name, value, detail};
}

function flowDiagram(last, nodes, actions, caption) {
  const items = nodes.map((node, i) => {
    const connector = i ? '<div class="connector"><span>'+esc(actions[i-1])+'</span><b aria-hidden="true"></b></div>' : '';
    return connector+'<details class="flow-node"><summary><small>'+esc(node.name)+'</small><strong>'+esc(node.value)+'</strong></summary><p>'+esc(node.detail)+'</p></details>';
  }).join('');
  return '<figure class="flow"><figcaption>Luồng dữ liệu · bước '+step+'</figcaption><div class="flow-path">'+items+'</div><p class="flow-note">'+esc(caption)+'</p><div class="flow-steps" role="group" aria-label="Chọn bước">'+Array.from({length:last+1},(_,i)=>'<button type="button" data-step="'+i+'" aria-label="Đến bước '+i+'" aria-pressed="'+(step===i)+'">'+i+'</button>').join('')+'</div></figure>';
}

function transferFlow(a,b,committed,failed) {
  const source=flowNode('Bản đã xác nhận',committed?'950 · 2050':'1000 · 2000','Số dư A và B mà một phiên mới được phép đọc.');
  const local=flowNode('Góc nhìn T1',a+' · '+b,'T1 nhìn thấy các lần ghi của chính mình. Tổng hiện tại trong phiên là '+(a+b)+'.');
  const reader=flowNode('T2 · đọc mới',source.value,'Mỗi bước giả sử T2 chạy một SELECT mới ở READ COMMITTED.');
  if(step===4 && committed) return flowDiagram(5,[local,source,reader],['COMMIT','SELECT'],'Hai số dư được công bố cùng lúc.');
  if(step===4) return flowDiagram(5,[flowNode('Thay đổi của T1',failed?'950 · 2000':'950 · 2050','Các giá trị riêng trước khi hủy.'),local],['ROLLBACK'],'Hủy thay đổi của T1. Bản đã xác nhận vẫn là 1000 · 2000.');
  if(step===2 || step===3 && !failed) {
    const debit=step===2;
    return flowDiagram(5,[flowNode('T1 · trước UPDATE',debit?'A = 1000':'B = 2000','Giá trị của dòng trước lệnh hiện tại.'),local], [debit?'trừ 50':'cộng 50'],'Lệnh UPDATE chỉ sửa dữ liệu trong T1. T2 vẫn thấy A = 1000 và B = 2000.');
  }
  return flowDiagram(5,[source,reader],['SELECT'],step===3?'T1 gặp lỗi sau lần ghi A. T2 vẫn đọc bản đã xác nhận.':'Mũi tên biểu diễn đường đọc của T2.');
}

function isolationFlow(writer,visible,serial) {
  const committed=serial?step===6:step>=4;
  const db=flowNode('instructor · đã commit',committed?'3 dòng đạt ngưỡng':'1 dòng đạt ngưỡng',committed?'Linh, James và Wu có lương trên 90000.':'Linh đạt ngưỡng. Wu ban đầu có lương đúng 90000.');
  const t2=flowNode('Phiên T2',writer,'T2 muốn thêm James và tăng lương Wu.');
  if(step===2 || step===4 || step===6&&serial)
    return flowDiagram(6,[t2,db],[serial && step<6?'chờ khóa':step===2?'chưa công bố':'COMMIT'],serial&&step<6?'Khóa phạm vi của T1 chặn thay đổi thỏa điều kiện.':'Số dòng đã xác nhận chỉ đổi khi T2 hoàn tất commit.');
  const snapshot=variant===2&&step>=1;
  const dirty=variant===0&&step===3;
  const src=dirty?flowNode('Bản đang ghi','3 dòng đạt ngưỡng','Có cả các cập nhật chưa commit của T2.'):snapshot?flowNode('Snapshot T1','1 dòng đạt ngưỡng','Ảnh dữ liệu được giữ từ lần đọc đầu tiên.'):db;
  const result=flowNode('SELECT gần nhất',step===0?'Chưa đọc':visible?'Linh, James, Wu':'Linh','Chỉ nhận dòng có salary > 90000.');
  return flowDiagram(6,[src,result],[step===0?'chờ SELECT':step===6?'lần đọc trước':'lọc theo lương'],step===6?'T1 kết thúc. Kết quả hiển thị thuộc lần SELECT gần nhất.':'Mở từng ô để xem phiên bản dữ liệu mà T1 đang quan sát.');
}

function lockFlow() {
  const status=['Chưa yêu cầu','Chưa yêu cầu','Đợi ghi','Được cấp khóa','Đã ghi'][step];
  const owner=flowNode('Phiên 1',step===1||step===2?'Giữ READ':'Tự do','Phiên 1 dùng LOCK TABLES và UNLOCK TABLES.');
  const tableNode=flowNode('Bảng t1',step===1||step===2?'Có khóa READ':'Cho phép ghi','Khóa đọc trên bảng ngăn phiên khác UPDATE.');
  const other=flowNode('Phiên 2',status,'UPDATE chỉ hoàn tất sau khi hết xung đột khóa.');
  if(step>=2)return flowDiagram(4,[other,tableNode],[step===2?'bị chặn':step===3?'được phép':'UPDATE'],step===2?'T2 đang đợi. Dữ liệu của t1 chưa đổi.':'T1 đã thả khóa trên bảng.');
  return flowDiagram(4,[owner,tableNode],[step?'khóa bảng':'chưa khóa'],'Theo dõi quyền ghi của phiên 2 khi phiên 1 giữ khóa đọc.');
}

function indexFlow(has,matches) {
  const data=flowNode('Bảng song','40.349 dòng','Các dòng bài hát vẫn nằm trong bảng khi thêm hoặc xóa chỉ mục.');
  const index=flowNode('song_author',has?'Có chỉ mục':'Chưa có chỉ mục','Trong mô phỏng, mỗi khóa tác giả dẫn tới nhóm ID bài hát.');
  if(matches) return flowDiagram(4,[has?index:data,flowNode('author = 20',matches.length+' ID','Ví dụ ID '+matches.slice(0,4).join(', ')+'.'),flowNode('COUNT(*)',matches.length,'Mỗi ID khớp đóng góp một đơn vị vào kết quả.')],[has?'tra khóa 20':'quét từng dòng','đếm'],'Cùng điều kiện lọc, đường truy cập phụ thuộc vào chỉ mục.');
  if(step===2&&!has)return flowDiagram(4,[flowNode('song_author','Có chỉ mục','Đường tra cứu tồn tại trước lệnh DROP.'),index],['DROP INDEX'],'Chỉ xóa cấu trúc tra cứu. Bảng song vẫn giữ 40.349 dòng.');
  return flowDiagram(4,[data,index],[step===2?'lập chỉ mục':'kiểm tra'],'Chạy SELECT trước và sau khi thay đổi chỉ mục để so sánh đường đi.');
}

function dateFlow() {
  const method=step===2?'Khoảng nửa mở':'DATE(release_date)';
  return flowDiagram(2,[flowNode('Dữ liệu mẫu','5 thời điểm','Có hai mốc nằm ngoài ngày 01/01/2000.'),flowNode('Điều kiện',method,step===2?'Từ đầu ngày 01 đến trước đầu ngày 02.':'Tách phần ngày của từng thời điểm.'),flowNode('Kết quả',step?'3 thời điểm':'Chưa chạy','Bảng bên dưới hiển thị từng dòng được chọn.')],[step===2?'tìm theo cận':'xét từng dòng',step?'giữ dòng khớp':'chờ chạy'],'Dấu < ở cận trên loại đúng 00:00 ngày 02/01.');
}
