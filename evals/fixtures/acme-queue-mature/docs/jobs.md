# Jobs

A job is a JSON payload up to 256 KB. Push with `POST /v1/queues/{queue}/jobs`. Jobs run in order per queue.

## Schedules

Pass `run_at` (RFC 3339) or `cron` to schedule a job.
