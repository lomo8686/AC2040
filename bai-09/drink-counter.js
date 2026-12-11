"use strict";

const counterControls = document.querySelector("#counter-controls");
const orderInput = document.querySelector("#counter-order");
const drinkInput = document.querySelector("#counter-drink");
const counterStatus = document.querySelector("#counter-status");
const orderRows = [...document.querySelectorAll("#counter-orders tbody tr")];

function describePickup(order, drink, matches) {
  if (!order && !drink) {
    return "Cả ba dòng đều có thể khớp. Thử nói “Trà đào” trước.";
  }
  if (!order) {
    return `Có ${matches.length} dòng khớp với món này trong sổ. Nhân viên hỏi “Đơn số mấy em?” vì món có thể xuất hiện ở nhiều đơn.`;
  }
  if (!drink) {
    return `Đơn #${order} có ${matches.length} dòng trong sổ. Nhân viên hỏi “Em lấy món nào?” vì một đơn có thể có nhiều món.`;
  }
  if (matches.length === 0) {
    return `Đơn #${order} không có món này. Kiểm tra lại mã đơn hoặc tên món.`;
  }

  const [match] = matches;
  const name = match.cells[2].textContent;
  const quantity = match.cells[3].textContent;
  return `Đúng một dòng. Giao ${quantity} ly ${name.toLocaleLowerCase("vi")} của đơn #${order}.`;
}

function updatePickup() {
  const order = orderInput.value;
  const drink = drinkInput.value;
  const matches = orderRows.filter(row =>
    (!order || row.dataset.order === order) && (!drink || row.dataset.drink === drink)
  );
  for (const row of orderRows) {
    row.classList.toggle("counter-match", Boolean(order || drink) && matches.includes(row));
  }
  counterStatus.textContent = describePickup(order, drink, matches);
}

counterControls.addEventListener("change", updatePickup);
counterControls.hidden = false;
updatePickup();
