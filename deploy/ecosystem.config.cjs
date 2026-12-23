module.exports = {
  apps: [
    {
      name: 'laracell-api',
      script: 'npm',
      args: 'run start',
      cwd: '/var/www/laracell',
      instances: 1, // Increase to 'max' with Redis enabled for multi-core clustering
      exec_mode: 'fork',
      autorestart: true,
      watch: false,
      max_memory_restart: '768M',
      env_production: {
        NODE_ENV: 'production',
        PORT: 3000,
      },
      out_file: '/var/log/laracell/out.log',
      error_file: '/var/log/laracell/error.log',
      merge_logs: true,
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      kill_timeout: 5000,
    },
  ],
};
