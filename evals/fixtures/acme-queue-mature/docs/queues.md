# Queues

A queue holds jobs. Each queue has a retry policy (`max_attempts`, default 5) and an optional dead-letter queue.

## Delete a queue

`acme queue delete <name>` asks for confirmation, then deletes the queue and its pending jobs.
