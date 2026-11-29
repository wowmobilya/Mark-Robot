# Release 283 TURN and incoming-call push review

## Observations on November 29, 2026

Production Edge version 37 reported TURN configured, and the founder-managed Cloudflare relay switch was enabled. The release coordinator found no provisioned coturn hostname or server access in the available project records. The earlier health response identified neither the provider nor a successful media allocation.

During the coordinator’s read-only check, Web Push was enabled, the retry schedule ran each minute, and two of three active subscription rows qualified for delivery. The preceding 48 hours included four HTTP 201 acceptances for owner-approval notifications and two HTTP 410 results for expired endpoints. There were zero call notification jobs in that interval. These observations establish provider activity for owner approvals. A phone displaying an incoming call while locked remains unverified.

## Reproductions and changes

| Baseline result | Release 283 change |
| --- | --- |
| A joined caller could receive public STUN, self-hosted TURN and managed TURN together. | With coturn credentials configured, the Edge response contains only the configured TURN URLs, a two-hour derived credential, `relayProvider: "coturn"` and `iceTransportPolicy: "relay"`. It skips the managed service. |
| The Edge worker sent a call with TTL 8 seconds after a 3-second pre-send recheck had consumed part of the invitation window. | The worker recalculates TTL immediately before the provider POST. The same fixture sends TTL 5 with high urgency. When the recheck uses the entire window, the worker cancels the job before contacting the provider. |
| An incoming call forwarded its account, room and call IDs to both another workspace’s chat window and the founder administration window. | After OS notification posting, the worker verifies the persisted binding and requests each eligible app window’s current account scope over a private port. Only matching company and chat windows receive call identifiers. |
| A suspended window enumeration blocked the incoming OS notification. | The worker posts the notification immediately after validating the device binding and building its options. Window probes and badge updates run afterwards within the push event lifetime. |

Where the founder has enabled managed TURN and coturn is absent, successful Cloudflare credential issuance returns `relayProvider: "cloudflare"` with `iceTransportPolicy: "all"`. Browsers can select a direct connection and use managed TURN when necessary. With no usable credentials the existing STUN path returns `relayProvider: null`, `relayReady: false` and policy `"all"`. The active-call and joined-participant check runs before generating either provider’s credentials. The Cloudflare API issues short-lived browser credentials from a private server-side token. [Cloudflare credential generation](https://developers.cloudflare.com/realtime/turn/generate-credentials/)

## Coturn deployment inputs

1. An Internet-reachable host, a DNS name pointing at its public IP, and a TLS certificate and private key for that name. The supplied Ubuntu installer takes `TURN_FQDN`, `TURN_CERT` and `TURN_KEY`. A host behind 1:1 NAT additionally needs `TURN_EXTERNAL_IP=PUBLIC_IP/PRIVATE_IP` and the corresponding port forwarding.
2. Allow client access to UDP 3478 and TCP 3478 and 5349, plus the configured UDP allocation range 49160–49259, in provider and host firewalls. Preserve outbound relay connectivity, the configured quotas and working TLS renewal.
3. On the credential service, configure `WOW_TURN_URLS=turn:turn.example.com:3478?transport=udp,turns:turn.example.com:5349?transport=tcp` using the actual host. Set `WOW_TURN_SHARED_SECRET` to match the private coturn `static-auth-secret` set by the installer. Keep that value on the host and credential service. The existing Cloudflare configuration uses independent Edge secrets `WOW_CF_TURN_KEY_ID` and `WOW_CF_TURN_API_TOKEN`, plus the founder-managed switch.
4. An authenticated two-device call across different networks must select a relay candidate for the configured server and show increasing inbound/outbound media bytes. A configuration flag by itself supplies no media measurement. [Repository deployment guide](../releases/220-chat-audio-video.md) · [Coturn sample configuration](https://github.com/coturn/coturn/blob/master/examples/etc/turnserver.conf)

## Push delivery and verification

The company and standalone chat use the company service worker. The founder administration has a separate worker and a database filter restricting its subscription to owner approvals. A real call queues an event for opted-in eligible devices. The worker checks the recipient, active invitation, binding, account/session epoch and authoritative deadline. It encrypts each request and handles provider acceptance, backoff, and retired endpoints. The database deactivates a 404/410 endpoint and cancels its outstanding jobs. An opted-in device can remain reachable after interactive idle expiry. Opening an invitation still requires current account authorization.

A device owner can enroll from company **Settings → Cloud → Notifications on this device** or the chat notification settings. Company Settings includes **Send a test notification** for the enrolled device. The confirmation records a queue request. A complete call check requires two authorized test accounts, a closed recipient app, a locked physical phone, a visible incoming notification, opening the correct invitation and a call that carries audio. On iOS and iPadOS 16.4+, enroll from the installed Home Screen web app and enable its Lock Screen notifications. Focus and OS preferences govern actual presentation. [WebKit Home Screen push and lock-screen support](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/) · [Web Push TTL, urgency and provider acceptance](https://www.rfc-editor.org/rfc/rfc8030.html)

| Local check | Result |
| --- | --- |
| New focused reproductions against the previous behavior | 4 failed as expected before the changes. |
| Call SQL, authenticated TURN, closed-app push, founder scope, VAPID transport, worker/queue transaction and device suites | 52 of 52 passed across eight test files. SQL fixtures rolled back. Transport used real encryption and test keys with a local provider stub. |
| Notification click after worker restart, using real browser windows | Chromium 1 of 1 and WebKit 1 of 1 passed. |
| Native notification fixture assets, UTF-8 and five-locale controls | Passed. |
| Full native Chromium closed-window push fixture | Local headless Chromium 158 denied the Notifications API even after a browser permission grant. The system Chromium launcher had no installed binary. Run the existing full-Chromium CI gate for this revision. |
| Physical phone, live coturn allocation and production test call | Unverified. No production push or call was initiated during this review. |
