"use strict";

const DAY_MS = 24 * 60 * 60 * 1000;
const TIME_ZONE = "Asia/Ho_Chi_Minh";
const STATUSES = ["pending", "assigned", "setting_up", "completed", "cancelled"];

function formatDate(date) {
  return date.toISOString().slice(0, 10);
}

function getVietnamDate(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(now);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date;
}

function previousCalendarRange(period, startDate) {
  const start = parseDate(startDate);
  if (period === "month") {
    const previous = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 1, 1));
    const last = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 0));
    return { startDate: formatDate(previous), endDate: formatDate(last) };
  }
  const priorStart = new Date(Date.UTC(start.getUTCFullYear() - 1, 0, 1));
  return { startDate: formatDate(priorStart), endDate: `${start.getUTCFullYear() - 1}-12-31` };
}

function normalizePeriod(query = {}, now = new Date()) {
  const period = query.period == null ? "month" : query.period;
  if (!["month", "quarter", "year", "range"].includes(period)) {
    throw new Error("Chu kỳ thống kê không hợp lệ.");
  }
  const today = getVietnamDate(now);
  const todayDate = parseDate(today);
  let startDate;
  let endDate;

  if (query.start_date || query.end_date) {
    if (!query.start_date || !query.end_date || !parseDate(query.start_date) || !parseDate(query.end_date)) {
      throw new Error("Khoảng ngày không hợp lệ. Hãy dùng định dạng YYYY-MM-DD.");
    }
    startDate = query.start_date;
    endDate = query.end_date;
  } else if (period === "range") {
    throw new Error("Vui lòng chọn ngày bắt đầu và ngày kết thúc.");
  } else if (period === "month") {
    startDate = `${today.slice(0, 7)}-01`;
    endDate = formatDate(new Date(Date.UTC(todayDate.getUTCFullYear(), todayDate.getUTCMonth() + 1, 0)));
  } else if (period === "quarter") {
    const quarterMonth = Math.floor(todayDate.getUTCMonth() / 3) * 3;
    startDate = formatDate(new Date(Date.UTC(todayDate.getUTCFullYear(), quarterMonth, 1)));
    endDate = formatDate(new Date(Date.UTC(todayDate.getUTCFullYear(), quarterMonth + 3, 0)));
  } else {
    startDate = `${today.slice(0, 4)}-01-01`;
    endDate = `${today.slice(0, 4)}-12-31`;
  }

  const start = parseDate(startDate);
  const end = parseDate(endDate);
  if (start > end) throw new Error("Ngày bắt đầu phải trước hoặc bằng ngày kết thúc.");
  const duration = Math.floor((end.getTime() - start.getTime()) / DAY_MS) + 1;
  if (duration > 3660) throw new Error("Khoảng thống kê không được vượt quá 10 năm.");

  let previous;
  if (period === "month" && startDate.endsWith("-01")) {
    previous = previousCalendarRange("month", startDate);
  } else if (period === "quarter" && [1, 4, 7, 10].includes(start.getUTCMonth() + 1) && startDate.endsWith("-01")) {
    const priorStart = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - 3, 1));
    const priorEnd = new Date(Date.UTC(priorStart.getUTCFullYear(), priorStart.getUTCMonth() + 3, 0));
    previous = { startDate: formatDate(priorStart), endDate: formatDate(priorEnd) };
  } else if (period === "year" && startDate.endsWith("-01-01") && endDate.endsWith("-12-31")) {
    previous = previousCalendarRange("year", startDate);
  } else {
    const priorEnd = new Date(start.getTime() - DAY_MS);
    const priorStart = new Date(priorEnd.getTime() - (duration - 1) * DAY_MS);
    previous = { startDate: formatDate(priorStart), endDate: formatDate(priorEnd) };
  }

  return {
    period,
    startDate,
    endDate,
    previousStartDate: previous.startDate,
    previousEndDate: previous.endDate,
    bucket: period === "year" || period === "quarter" ? "month" : duration > 31 ? "week" : "day"
  };
}

function addDays(dateString, days) {
  return formatDate(new Date(parseDate(dateString).getTime() + days * DAY_MS));
}

function dateKeyInVietnam(value) {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(value));
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function getBucketKey(value, bucket) {
  const dateKey = dateKeyInVietnam(value);
  if (bucket === "month") return dateKey.slice(0, 7);
  if (bucket === "week") {
    const date = parseDate(dateKey);
    const mondayOffset = (date.getUTCDay() + 6) % 7;
    return formatDate(new Date(date.getTime() - mondayOffset * DAY_MS));
  }
  return dateKey;
}

function buildBucketKeys(startDate, endDate, bucket) {
  const keys = [];
  let cursor = startDate;
  let previousKey = null;
  while (cursor <= endDate) {
    const key = getBucketKey(cursor, bucket);
    if (key !== previousKey) keys.push(key);
    previousKey = key;
    cursor = addDays(cursor, 1);
  }
  return keys;
}

function percentageChange(current, previous) {
  if (previous === 0) return current === 0 ? 0 : null;
  return ((current - previous) / Math.abs(previous)) * 100;
}

function sum(rows, field) {
  return rows.reduce((total, row) => total + Number(row[field] || 0), 0);
}

function createAdminDashboardService(supabase) {
  async function fetchRows(queryFactory) {
    const rows = [];
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await queryFactory().range(offset, offset + 999);
      if (error) throw error;
      rows.push(...(data || []));
      if (!data || data.length < 1000) return rows;
    }
  }

  async function fetchDatedRows(table, columns, dateColumn, startDate, endDate) {
    const startIso = `${startDate}T00:00:00+07:00`;
    const endExclusiveIso = `${addDays(endDate, 1)}T00:00:00+07:00`;
    return fetchRows(() => supabase.from(table)
      .select(columns)
      .gte(dateColumn, startIso)
      .lt(dateColumn, endExclusiveIso)
      .order(dateColumn, { ascending: true })
      .order("id", { ascending: true }));
  }

  async function countByField(table, field, values) {
    const counts = await Promise.all(values.map(async (value) => {
      const { count, error } = await supabase.from(table)
        .select("id", { count: "exact", head: true })
        .eq(field, value);
      if (error) throw error;
      return [value, count || 0];
    }));
    return Object.fromEntries(counts);
  }

  async function getRecentOrders() {
    const { data: orders, error } = await supabase.from("orders")
      .select("id, order_code, account_id, event_date, event_address, district, guest_count, total_amount, order_status, created_at")
      .order("created_at", { ascending: false })
      .limit(8);
    if (error) throw error;
    const recent = orders || [];
    const accountIds = [...new Set(recent.map((order) => order.account_id))];
    if (!accountIds.length) return [];
    const [accountsResult, profilesResult] = await Promise.all([
      supabase.from("accounts").select("id, username, email").in("id", accountIds),
      supabase.from("profiles").select("account_id, full_name").in("account_id", accountIds)
    ]);
    if (accountsResult.error || profilesResult.error) throw accountsResult.error || profilesResult.error;
    const accounts = new Map((accountsResult.data || []).map((account) => [String(account.id), account]));
    const profiles = new Map((profilesResult.data || []).map((profile) => [String(profile.account_id), profile]));
    return recent.map((order) => ({
      ...order,
      customer_name: profiles.get(String(order.account_id))?.full_name
        || accounts.get(String(order.account_id))?.username
        || accounts.get(String(order.account_id))?.email
        || ""
    }));
  }

  async function getDashboard(query) {
    const range = normalizePeriod(query);
    const [currentOrders, previousOrders, currentStatusCounts, recentOrders] = await Promise.all([
      fetchDatedRows("orders", "id, total_amount, order_status, created_at", "created_at", range.startDate, range.endDate),
      fetchDatedRows("orders", "id, total_amount, order_status, created_at", "created_at", range.previousStartDate, range.previousEndDate),
      countByField("orders", "order_status", STATUSES),
      getRecentOrders()
    ]);

    const currentCompletedOrders = currentOrders.filter((order) => order.order_status === "completed");
    const previousCompletedOrders = previousOrders.filter((order) => order.order_status === "completed");
    const currentRevenue = sum(currentCompletedOrders, "total_amount");
    const previousRevenue = sum(previousCompletedOrders, "total_amount");
    const currentAverageOrder = currentCompletedOrders.length ? currentRevenue / currentCompletedOrders.length : 0;
    const previousAverageOrder = previousCompletedOrders.length ? previousRevenue / previousCompletedOrders.length : 0;
    const bucketKeys = buildBucketKeys(range.startDate, range.endDate, range.bucket);
    const bucketValues = new Map(bucketKeys.map((key) => [key, { revenue: 0, orders: 0 }]));

    currentOrders.forEach((order) => {
      const key = getBucketKey(order.created_at, range.bucket);
      if (!bucketValues.has(key)) return;
      bucketValues.get(key).orders += 1;
      if (order.order_status === "completed") bucketValues.get(key).revenue += Number(order.total_amount || 0);
    });

    return {
      period: range,
      kpis: {
        revenue: { value: currentRevenue, changePercent: percentageChange(currentRevenue, previousRevenue) },
        orders: {
          total: currentOrders.length,
          pending: currentOrders.filter((order) => order.order_status === "pending").length,
          setting_up: currentOrders.filter((order) => order.order_status === "setting_up").length,
          completed: currentOrders.filter((order) => order.order_status === "completed").length
        },
        completedOrders: {
          value: currentCompletedOrders.length,
          changePercent: percentageChange(currentCompletedOrders.length, previousCompletedOrders.length)
        },
        averageCompletedOrder: {
          value: currentAverageOrder,
          changePercent: percentageChange(currentAverageOrder, previousAverageOrder)
        }
      },
      chart: {
        labels: bucketKeys,
        revenue: bucketKeys.map((key) => bucketValues.get(key).revenue),
        orders: bucketKeys.map((key) => bucketValues.get(key).orders)
      },
      orderStatuses: {
        counts: currentStatusCounts,
        total: Object.values(currentStatusCounts).reduce((total, count) => total + count, 0)
      },
      recentOrders,
      revenueBasis: "created_at"
    };
  }

  return { getDashboard };
}

module.exports = { createAdminDashboardService, normalizePeriod };
