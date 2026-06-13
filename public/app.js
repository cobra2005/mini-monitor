const STATUS = { 0: "DOWN", 1: "UP", 2: "PENDING" };
const TYPE_LABELS = { web: "Web", app: "App", postgres: "PostgreSQL" };

let monitors = [];
let selectedMonitorId = null;

const socket = io();

const els = {
    list: document.getElementById("monitor-list"),
    detailPanel: document.getElementById("detail-panel"),
    detailTitle: document.getElementById("detail-title"),
    heartbeatList: document.getElementById("heartbeat-list"),
    dialog: document.getElementById("monitor-dialog"),
    form: document.getElementById("monitor-form"),
    formTitle: document.getElementById("form-title"),
    formId: document.getElementById("form-id"),
    formName: document.getElementById("form-name"),
    formType: document.getElementById("form-type"),
    formUrl: document.getElementById("form-url"),
    formMethod: document.getElementById("form-method"),
    formConn: document.getElementById("form-conn"),
    formQuery: document.getElementById("form-query"),
    formInterval: document.getElementById("form-interval"),
    formTimeout: document.getElementById("form-timeout"),
    fieldsHttp: document.getElementById("fields-http"),
    fieldsPostgres: document.getElementById("fields-postgres"),
};

function statusBadge(status) {
    if (status === 1) return '<span class="badge badge-up">UP</span>';
    if (status === 0) return '<span class="badge badge-down">DOWN</span>';
    if (status === 2) return '<span class="badge badge-pending">PENDING</span>';
    return '<span class="badge badge-unknown">—</span>';
}

function formatTime(iso) {
    if (!iso) return "—";
    return new Date(iso).toLocaleString("vi-VN");
}

function updateFormFields() {
    const type = els.formType.value;
    const isPostgres = type === "postgres";
    els.fieldsHttp.classList.toggle("hidden", isPostgres);
    els.fieldsPostgres.classList.toggle("hidden", !isPostgres);
    els.formUrl.required = !isPostgres;
    els.formConn.required = isPostgres;

    if (type === "app") {
        els.formUrl.placeholder = "https://api.example.com/health";
    } else if (type === "web") {
        els.formUrl.placeholder = "https://example.com";
    }
}

function renderMonitors() {
    if (monitors.length === 0) {
        els.list.innerHTML = '<div class="empty-state">Chưa có monitor. Nhấn "Thêm monitor" để bắt đầu.</div>';
        return;
    }

    els.list.innerHTML = monitors
        .map((m) => {
            const hb = m.latest_heartbeat;
            const status = hb?.status;
            const ping = hb?.ping != null ? `${Math.round(hb.ping)} ms` : "—";
            const uptime = m.uptime_percent != null ? `${m.uptime_percent}%` : "—";
            const target =
                m.type === "postgres"
                    ? (m.database_connection_string || "").replace(/:[^:@]+@/, ":****@")
                    : m.url;

            return `
            <div class="monitor-card ${m.active ? "" : "inactive"}" data-id="${m.id}">
                <div class="card-top">
                    <p class="card-name">${escapeHtml(m.name)}</p>
                    ${statusBadge(status)}
                </div>
                <div class="card-meta">
                    <div><strong>Loại:</strong> ${TYPE_LABELS[m.type] || m.type}</div>
                    <div><strong>Target:</strong> ${escapeHtml(target || "—")}</div>
                    <div><strong>Ping:</strong> ${ping}</div>
                    <div><strong>Availability:</strong> ${uptime}</div>
                    <div><strong>Check cuối:</strong> ${formatTime(hb?.time)}</div>
                    ${hb?.msg ? `<div><strong>Msg:</strong> ${escapeHtml(hb.msg)}</div>` : ""}
                </div>
                <div class="card-actions" onclick="event.stopPropagation()">
                    <button class="btn btn-ghost" data-action="edit" data-id="${m.id}">Sửa</button>
                    ${
                        m.active
                            ? `<button class="btn btn-ghost" data-action="pause" data-id="${m.id}">Tạm dừng</button>`
                            : `<button class="btn btn-ghost" data-action="resume" data-id="${m.id}">Tiếp tục</button>`
                    }
                    <button class="btn btn-danger" data-action="delete" data-id="${m.id}">Xóa</button>
                </div>
            </div>`;
        })
        .join("");

    els.list.querySelectorAll(".monitor-card").forEach((card) => {
        card.addEventListener("click", () => showDetail(Number(card.dataset.id)));
    });

    els.list.querySelectorAll("[data-action]").forEach((btn) => {
        btn.addEventListener("click", () => handleAction(btn.dataset.action, Number(btn.dataset.id)));
    });
}

function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
}

async function showDetail(id) {
    selectedMonitorId = id;
    const monitor = monitors.find((m) => m.id === id);
    if (!monitor) return;

    els.detailTitle.textContent = monitor.name;
    els.detailPanel.classList.remove("hidden");

    const res = await fetch(`/api/monitors/${id}/heartbeats?limit=20`);
    const heartbeats = await res.json();

    els.heartbeatList.innerHTML = heartbeats
        .map(
            (hb) => `
        <div class="heartbeat-item">
            ${statusBadge(hb.status)}
            <span>${escapeHtml(hb.msg || "—")}</span>
            <span>${hb.ping != null ? Math.round(hb.ping) + " ms" : ""} · ${formatTime(hb.time)}</span>
        </div>`
        )
        .join("");
}

function openForm(monitor = null) {
    els.formTitle.textContent = monitor ? "Sửa monitor" : "Thêm monitor";
    els.formId.value = monitor?.id || "";
    els.formName.value = monitor?.name || "";
    els.formType.value = monitor?.type || "web";
    els.formUrl.value = monitor?.url || "";
    els.formMethod.value = monitor?.method || "GET";
    els.formConn.value = monitor?.database_connection_string || "";
    els.formQuery.value = monitor?.database_query || "";
    els.formInterval.value = monitor?.interval || 60;
    els.formTimeout.value = monitor?.timeout || 30;
    updateFormFields();
    els.dialog.showModal();
}

async function handleAction(action, id) {
    if (action === "edit") {
        const monitor = monitors.find((m) => m.id === id);
        openForm(monitor);
        return;
    }

    if (action === "delete") {
        if (!confirm("Xóa monitor này?")) return;
        await fetch(`/api/monitors/${id}`, { method: "DELETE" });
        if (selectedMonitorId === id) {
            els.detailPanel.classList.add("hidden");
            selectedMonitorId = null;
        }
        return;
    }

    if (action === "pause") {
        await fetch(`/api/monitors/${id}/pause`, { method: "POST" });
        return;
    }

    if (action === "resume") {
        await fetch(`/api/monitors/${id}/resume`, { method: "POST" });
    }
}

els.formType.addEventListener("change", updateFormFields);

document.getElementById("btn-add").addEventListener("click", () => openForm());
document.getElementById("btn-cancel").addEventListener("click", () => els.dialog.close());
document.getElementById("btn-close-detail").addEventListener("click", () => {
    els.detailPanel.classList.add("hidden");
    selectedMonitorId = null;
});

els.form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const id = els.formId.value;
    const type = els.formType.value;
    const body = {
        name: els.formName.value,
        type,
        interval: Number(els.formInterval.value),
        timeout: Number(els.formTimeout.value),
    };

    if (type === "web" || type === "app") {
        body.url = els.formUrl.value;
        body.method = els.formMethod.value;
    } else {
        body.database_connection_string = els.formConn.value;
        body.database_query = els.formQuery.value;
    }

    const url = id ? `/api/monitors/${id}` : "/api/monitors";
    const method = id ? "PUT" : "POST";

    const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
    });

    if (!res.ok) {
        const err = await res.json();
        alert(err.error || "Lỗi lưu monitor");
        return;
    }

    els.dialog.close();
});

socket.on("monitorList", (list) => {
    monitors = list;
    renderMonitors();
    if (selectedMonitorId) {
        showDetail(selectedMonitorId);
    }
});

socket.on("heartbeat", (hb) => {
    const idx = monitors.findIndex((m) => m.id === hb.monitorID);
    if (idx === -1) return;

    monitors[idx] = {
        ...monitors[idx],
        latest_heartbeat: {
            monitor_id: hb.monitorID,
            status: hb.status,
            time: hb.time,
            msg: hb.msg,
            ping: hb.ping,
            retries: hb.retries,
        },
        uptime_percent: hb.uptime_percent,
    };
    renderMonitors();
    if (selectedMonitorId === hb.monitorID) {
        showDetail(hb.monitorID);
    }
});

fetch("/api/monitors")
    .then((r) => r.json())
    .then((list) => {
        monitors = list;
        renderMonitors();
    });
