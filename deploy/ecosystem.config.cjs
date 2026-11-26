// PM2 process file:  pm2 start deploy/ecosystem.config.cjs && pm2 save
const common = { cwd: __dirname + "/..", env: { NODE_ENV: "production", TZ: "Asia/Dhaka" }, max_memory_restart: "700M", time: true };
module.exports = {
  apps: [
    { ...common, name: "ysb-web", script: "node_modules/next/dist/bin/next", args: "start apps/web -p 3000", instances: 2, exec_mode: "cluster" },
    { ...common, name: "ysb-admin", script: "node_modules/next/dist/bin/next", args: "start apps/admin -p 3001", instances: 1 },
  ],
};
