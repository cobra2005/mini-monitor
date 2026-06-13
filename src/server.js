const path = require("path");
const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const { getDb } = require("./db");
const { MonitorRunner } = require("./engine/monitor-runner");
const { createRoutes } = require("./api/routes");

const PORT = process.env.PORT || 3001;

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
    cors: { origin: "*" },
});

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

getDb();

const runner = new MonitorRunner(io);
app.use("/api", createRoutes(runner));

io.on("connection", (socket) => {
    runner.emitMonitorList();
    socket.on("disconnect", () => {});
});

server.listen(PORT, async () => {
    console.log(`Mini Monitor running at http://localhost:${PORT}`);
    await runner.startAll();
    runner.emitMonitorList();
});
