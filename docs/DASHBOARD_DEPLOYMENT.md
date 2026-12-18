# Dashboard deployment

Host the dashboard on a dedicated HTTPS origin such as https://dashboard.example.com. Configure that exact origin in the backend and register the dashboard hostname with the Cloudflare Turnstile widget. The storefront should use a separate origin.

The root layout sets noindex and nofollow metadata. Next also emits X-Robots-Tag noindex, nofollow. The response policy sets a content security policy with a per-request script nonce, denies framing, disables MIME sniffing and sets a referrer policy. Keep these headers when configuring the hosting proxy.

Use the environment values in [LAUNCH_ENV.md](../LAUNCH_ENV.md). Build and start with live routing. Keep the proxy secret in server-only configuration. Run the smoke command after deployment using HTTPS.
