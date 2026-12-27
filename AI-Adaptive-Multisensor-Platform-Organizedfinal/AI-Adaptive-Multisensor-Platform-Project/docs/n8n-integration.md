# n8n sensor integration

## Files

- `n8n/workflows/reservoir-sensor-reading.json` is the workflow to import.
- `n8n/code/validate-request.js` validates the requested sensor name.
- `n8n/code/normalize-reading.js` converts the source reading to the dashboard format.
- `n8n/examples/` contains illustrative requests and responses.
- `n8n/sensor-reading.schema.json` describes the response fields.

## Configure the workflow

1. Import the workflow JSON into n8n.
2. Open **Read sensor source** and replace the placeholder URL with your data source. The included HTTP Request node sends the sensor name as a query parameter. Change this node or replace it with your own source as needed.
3. Return one object containing the matching `sensor` name and its `value`. Include `unit`, `type` and an ISO timestamp when available. Adjust **Format reading** if your source uses different field names.
4. Test the workflow in n8n, then make the workflow available for ongoing requests. Copy its production webhook URL.
5. In the dashboard, open **Adaptive sensors → Open n8n workspace**. Add a sensor name, save the webhook URL and select **Start sync**.

The dashboard sends a JSON POST with the sensor name every 10 seconds while sync is running. The browser must be able to reach the webhook and receive its response from the dashboard's origin.

## Request and response

Example request

```json
{"sensor":"Reservoir temperature"}
```

Example response

```json
{
  "sensor": "Reservoir temperature",
  "value": 24.6,
  "unit": "°C",
  "type": "temperature",
  "timestamp": "2026-12-21T10:00:00Z"
}
```

The value can be a number, boolean or short text. Unit, type and timestamp are optional. If the timestamp is omitted, the dashboard uses the time the response was received.

The examples are fixtures. Live cards appear after the configured workflow returns a reading. Custom cards appear in Overview and Live monitoring. They remain separate from the built-in water-level fusion calculation.

## Maintain the workflow

Edit the source files in `n8n/code/` and the workflow generator in `tools/build-n8n-workflow.mjs`. Run `npm run build:n8n` to regenerate the import file. Changes made directly in n8n must be exported and incorporated into the source files if they should become part of the project.

The workflow starts inactive and uses a placeholder source URL. Its structure and Code-node transformations are checked by `npm test`. A live n8n instance and data source are required for end-to-end verification.

## Node references

- [Webhook](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.webhook/)
- [HTTP Request](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.httprequest/)
- [Code](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.code/)
- [Respond to Webhook](https://docs.n8n.io/integrations/builtin/core-nodes/n8n-nodes-base.respondtowebhook/)