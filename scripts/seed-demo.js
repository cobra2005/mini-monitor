const BASE_URL = process.env.MINI_MONITOR_URL || "http://localhost:3001";

const demoMonitors = [
    {
        name: "Demo - Web (httpbin)",
        type: "web",
        url: "https://httpbin.org/status/200",
        method: "GET",
        interval: 60,
    },
    {
        name: "Demo - App Health (httpbin)",
        type: "app",
        url: "https://httpbin.org/status/200",
        method: "GET",
        interval: 60,
    },
    {
        name: "Demo - PostgreSQL (local)",
        type: "postgres",
        database_connection_string: "postgres://postgres:postgres@127.0.0.1:5432/postgres",
        database_query: "",
        interval: 60,
    },
];

async function main() {
    const existingRes = await fetch(`${BASE_URL}/api/monitors`);
    if (!existingRes.ok) {
        console.error(`Không kết nối được ${BASE_URL}. Hãy chạy npm run dev trước.`);
        process.exit(1);
    }

    const existing = await existingRes.json();
    const existingNames = new Set(existing.map((m) => m.name));

    for (const monitor of demoMonitors) {
        if (existingNames.has(monitor.name)) {
            console.log(`Bỏ qua (đã tồn tại): ${monitor.name}`);
            continue;
        }

        const res = await fetch(`${BASE_URL}/api/monitors`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(monitor),
        });

        if (!res.ok) {
            const err = await res.json();
            console.error(`Lỗi tạo ${monitor.name}:`, err.error || res.statusText);
            continue;
        }

        const created = await res.json();
        console.log(`Đã tạo monitor #${created.id}: ${created.name}`);
    }

    console.log(`\nHoàn tất. Mở ${BASE_URL} để xem dashboard.`);
}

main().catch((e) => {
    console.error("Lỗi:", e.message);
    process.exit(1);
});
