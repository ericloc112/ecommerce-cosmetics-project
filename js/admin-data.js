"use strict";

let genericRows = [];
let genericPrimaryKey = [];

function getGenericKey(row) {
  return Object.fromEntries(genericPrimaryKey.map((key) => [key, row[key]]));
}

async function loadGenericTable() {
  const table = document.getElementById("admin-data-table")?.value;
  const status = document.getElementById("admin-data-status");
  const wrap = document.getElementById("admin-data-table-wrap");
  if (!table || !status || !wrap) return;
  status.textContent = "Đang tải...";
  try {
    const result = await adminRequest(`/api/admin/data/${encodeURIComponent(table)}`);
    genericRows = Array.isArray(result.rows) ? result.rows : [];
    genericPrimaryKey = Array.isArray(result.primaryKey) ? result.primaryKey : [];
    renderGenericTable();
    status.textContent = "";
  } catch (error) {
    status.textContent = error.message;
  }
}

function renderGenericTable() {
  const wrap = document.getElementById("admin-data-table-wrap");
  if (!wrap) return;
  wrap.replaceChildren();
  if (!genericRows.length) {
    wrap.textContent = "Bảng chưa có dữ liệu.";
    return;
  }

  const columns = [...new Set(genericRows.flatMap((row) => Object.keys(row)))];
  const table = document.createElement("table");
  table.className = "admin-table";
  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");
  [...columns, "Thao tác"].forEach((column) => {
    const th = document.createElement("th");
    th.textContent = column;
    headerRow.appendChild(th);
  });
  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  genericRows.forEach((row) => {
    const tr = document.createElement("tr");
    columns.forEach((column) => {
      const td = document.createElement("td");
      const value = row[column];
      td.textContent = typeof value === "object" && value !== null ? JSON.stringify(value) : String(value ?? "");
      tr.appendChild(td);
    });
    const td = document.createElement("td");
    const edit = document.createElement("button");
    edit.type = "button";
    edit.className = "btn btn-outline";
    edit.textContent = "Sửa JSON";
    edit.addEventListener("click", async () => {
      const input = window.prompt("Sửa dữ liệu JSON (không đổi khóa chính):", JSON.stringify(row, null, 2));
      if (!input) return;
      try {
        const body = JSON.parse(input);
        await adminRequest(`/api/admin/data/${encodeURIComponent(document.getElementById("admin-data-table").value)}`, {
          method: "PATCH",
          body: JSON.stringify({ row: body, key: getGenericKey(row) })
        });
        await loadGenericTable();
      } catch (error) {
        document.getElementById("admin-data-status").textContent = error.message;
      }
    });
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "btn btn-outline";
    remove.textContent = "Xóa";
    remove.addEventListener("click", async () => {
      if (!window.confirm("Xóa dòng dữ liệu này?")) return;
      await adminRequest(`/api/admin/data/${encodeURIComponent(document.getElementById("admin-data-table").value)}`, {
        method: "DELETE",
        body: JSON.stringify({ key: getGenericKey(row) })
      });
      await loadGenericTable();
    });
    td.append(edit, remove);
    tr.appendChild(td);
    tbody.appendChild(tr);
  });
  table.appendChild(tbody);
  wrap.appendChild(table);
}

document.addEventListener("DOMContentLoaded", () => {
  document.getElementById("admin-data-table")?.addEventListener("change", loadGenericTable);
  document.getElementById("admin-data-reload")?.addEventListener("click", loadGenericTable);
  document.getElementById("admin-data-add")?.addEventListener("click", async () => {
    const table = document.getElementById("admin-data-table")?.value;
    const input = window.prompt(`Thêm dòng mới vào ${table} bằng JSON:`, "{}");
    if (!input) return;
    try {
      await adminRequest(`/api/admin/data/${encodeURIComponent(table)}`, {
        method: "POST",
        body: JSON.stringify({ row: JSON.parse(input) })
      });
      await loadGenericTable();
    } catch (error) {
      document.getElementById("admin-data-status").textContent = error.message;
    }
  });
});
