-- No outgoing request without a queued order or an outstanding delivery check.
select cron.schedule('wow-order-mail','* * * * *','select wow_mail.wake_order()');
