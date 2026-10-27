// pm2 process for the fleet dashboard.
//
// Bound to loopback on purpose: nginx terminates TLS and puts basic auth in front of it, the
// same way the sites themselves are exposed. A dashboard that aggregates every site's traffic
// is more sensitive than any single site, so it must not answer on a public port even by
// accident.
//
// The webhook is not here. It is a credential and lives in /opt/fleet/.env, root-owned, read at
// startup — the same rule /opt/stratat/scripts/notify.mjs follows.
module.exports = {
  apps: [
    {
      name: "fleet-dashboard",
      cwd: "/opt/fleet",
      script: "start.mjs",
      // Names must match what server.mjs reads. The first version exported PORT/HOSTNAME and
      // the process ignored both, binding the default port with no way to tell from pm2 why.
      // FLEET_BIND is the listen address; FLEET_HOST is the public name used in alert links,
      // so the two cannot be the same variable.
      env: {
        NODE_ENV: "production",
        FLEET_PORT: "8099",
        FLEET_BIND: "127.0.0.1",
      },
      max_memory_restart: "256M",
      instances: 1,
      exec_mode: "fork",
    },
  ],
};
