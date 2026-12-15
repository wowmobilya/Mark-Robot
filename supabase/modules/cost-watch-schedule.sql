-- Run only after deploying mark-cost-watch and binding the verified recipient.
select cron.schedule('mark-cost-watch','8,38 * * * *','select mark_cost.wake()');
