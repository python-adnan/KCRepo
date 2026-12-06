# Configure the Make.com notification scenario

1. In Make, create **CarbonFlow — Revenue Blocker Resolution**. Add Webhooks → **Custom webhook** and enable API-key authentication. Keep Make's hook URL and key server-side as MAKE_WEBHOOK_URL and MAKE_WEBHOOK_API_KEY. CarbonFlow sends the key in x-make-apikey.
2. Connect an explicitly authorized email sender. Before sending, validate event_type and use Make Data Store / a similar deduplication step keyed by event_id. Filter assigned_email against the team allowlist in Make as a second check. Map the recipient to assigned_email and include task_title, project_name, due_date, affected_forecast_units, associated_projected_sales_value, currency, task_url. Do not add raw documents.
3. Add HTTP → Make a request to the app's fixed HTTPS /api/integrations/make/callback endpoint. Method POST; headers Content-Type: application/json and Authorization: Bearer YOUR_CALLBACK_SECRET. Body:
   ```json
   {"event_id":"MAP_EVENT_ID","status":"completed","external_execution_id":"MAP_EXECUTION_ID_IF_AVAILABLE","message":"Notification sent by the configured sender"}
   ```
   Add an error route for a confirmed send failure and use status failed. Use acknowledged only when an execution is acknowledged, not as proof of delivery.
4. Set APP_ORIGIN to the HTTPS app origin, MAKE_CALLBACK_SECRET to a distinct random secret of at least 32 characters, and AUTOMATION_ALLOWED_EMAILS to approved recipient emails, comma-separated. Activate the scenario.
5. From a signed-in private workspace, create a corrective task for an allowlisted address. Explicitly authorize the notification. Check Make's actual execution history and recipient inbox. CarbonFlow should show Completed only after the authenticated callback. Do not retry an ambiguous timeout until execution history confirms no notification was sent.

No account was configured by the developer when credentials were absent. The included verification is a callback fixture, not a sent email.
