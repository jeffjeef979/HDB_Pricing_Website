// CLI: `npm run data:refresh` (add `-- --force` to re-download regardless).
// Schedule it daily with Windows Task Scheduler or cron if the server
// is not running all the time.
import {refreshData} from './pipeline.js';

refreshData({force: process.argv.includes('--force')})
  .then(r => console.log(`${r.reason}. ${r.rows.toLocaleString()} transactions.`))
  .catch(e => {
    console.error(`Refresh failed: ${e.message}`);
    process.exit(1);
  });
